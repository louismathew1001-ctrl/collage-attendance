import { eq, and, sql, inArray, gte, lte } from 'drizzle-orm';
import { getDb } from '../connection.ts';
import * as schema from '../schema.ts';
import { AttendanceStatus, AttendanceSession, AttendanceRecord, User } from '../../../src/types.ts';
import { mapAttendanceSessionRow } from './attendance.ts';

export interface SaveAttendanceSessionPgInput {
  facultyUser: User;
  departmentId: string;
  academicYear: number;
  date: string;
  time?: string;
  timeSlot: string;
  studentRecords: {
    studentId: string;
    status: AttendanceStatus;
    remarks?: string;
  }[];
  overwrite?: boolean;
  classId?: string;
  subjectId?: string;
}

export interface SaveAttendanceSessionPgResult {
  session: AttendanceSession;
  recordsCount: number;
  notificationsCount: number;
}

export class AttendanceValidationError extends Error {
  public statusCode: number;
  public details?: any;
  constructor(message: string, statusCode = 400, details?: any) {
    super(message);
    this.name = 'AttendanceValidationError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

/**
 * Saves an entire attendance session and student records within a SINGLE PostgreSQL transaction.
 */
export async function saveAttendanceSessionInPg(
  input: SaveAttendanceSessionPgInput
): Promise<SaveAttendanceSessionPgResult> {
  const pg = getDb();
  const { facultyUser, departmentId, academicYear, date, time, timeSlot, studentRecords, overwrite } = input;

  // 1. Validate Time Slot (Requirement 14: non-empty required)
  if (!timeSlot || !timeSlot.trim()) {
    throw new AttendanceValidationError(
      'Attendance time slot is required (e.g. 09:00-10:00, 10:00-11:00).',
      400
    );
  }
  const cleanTimeSlot = timeSlot.trim();

  // 2. Validate Academic Year
  const yearNum = Number(academicYear);
  if (isNaN(yearNum) || yearNum < 1 || yearNum > 4) {
    throw new AttendanceValidationError('Academic Year must be between 1 and 4.', 400);
  }

  // 3. Resolve Faculty Profile and Subject ID
  const facultyId = facultyUser.facultyId;
  if (!facultyId) {
    throw new AttendanceValidationError('No faculty profile linked to this user account.', 403);
  }

  const facultyRows = await pg
    .select()
    .from(schema.faculty)
    .where(and(eq(schema.faculty.id, facultyId), eq(schema.faculty.isActive, true)))
    .limit(1);

  if (facultyRows.length === 0) {
    throw new AttendanceValidationError('Active faculty profile not found.', 404);
  }
  const facultyRecord = facultyRows[0];

  const subjectId = input.subjectId || facultyRecord.subjectId;
  if (!subjectId) {
    throw new AttendanceValidationError(
      `Faculty member ${facultyRecord.name} does not have a linked teaching subject assigned.`,
      400
    );
  }

  // Check teaching assignment authorization (Subject Teacher, Substitute, or Class Teacher)
  const isPrincipal = facultyUser.role === 'ADMIN';
  const isHOD = facultyRecord.position === 'HOD' && facultyRecord.departmentId === departmentId;

  // Direct teaching assignment in faculty_assignments
  const assignedTeachingRows = await pg
    .select()
    .from(schema.facultyAssignments)
    .where(
      and(
        eq(schema.facultyAssignments.facultyId, facultyId),
        input.classId ? eq(schema.facultyAssignments.classId, input.classId) : sql`true`,
        eq(schema.facultyAssignments.subjectId, subjectId),
        eq(schema.facultyAssignments.isActive, true)
      )
    )
    .limit(1);

  // Temporary substitute assignment in temporary_substitute_assignments
  const nowTime = new Date();
  const substituteRows = await pg
    .select()
    .from(schema.temporarySubstituteAssignments)
    .where(
      and(
        eq(schema.temporarySubstituteAssignments.substituteFacultyId, facultyId),
        input.classId ? eq(schema.temporarySubstituteAssignments.classId, input.classId) : sql`true`,
        eq(schema.temporarySubstituteAssignments.subjectId, subjectId),
        lte(schema.temporarySubstituteAssignments.validFrom, nowTime),
        gte(schema.temporarySubstituteAssignments.validUntil, nowTime),
        eq(schema.temporarySubstituteAssignments.isActive, true)
      )
    )
    .limit(1);

  const isAssigned = assignedTeachingRows.length > 0;
  const isSubstitute = substituteRows.length > 0;

  // Strict check: If classId is specified, faculty MUST have an active teaching assignment
  // or active substitute assignment for that specific class. Being a Class Teacher or having a generic
  // subject match does not automatically grant attendance rights to unassigned lectures.
  if (input.classId) {
    if (!isAssigned && !isSubstitute) {
      throw new AttendanceValidationError(
        'FORBIDDEN_NOT_ASSIGNED: Faculty member is not assigned to teach this subject/class and has no active temporary substitute authorization.',
        403
      );
    }
  } else {
    const isLegacySubjectMatch = facultyRecord.subjectId === subjectId;
    if (!isAssigned && !isSubstitute && !isPrincipal && !isHOD && !isLegacySubjectMatch) {
      throw new AttendanceValidationError(
        'FORBIDDEN_NOT_ASSIGNED: Faculty member is not assigned to teach this subject/class and has no active temporary substitute authorization.',
        403
      );
    }
  }

  // Verify subject exists
  const subjectRows = await pg
    .select()
    .from(schema.subjects)
    .where(eq(schema.subjects.id, subjectId))
    .limit(1);
  if (subjectRows.length === 0) {
    throw new AttendanceValidationError('Subject assigned to faculty not found.', 404);
  }
  const subjectRecord = subjectRows[0];

  // Verify department exists
  const deptRows = await pg
    .select()
    .from(schema.departments)
    .where(and(eq(schema.departments.id, departmentId), eq(schema.departments.isActive, true)))
    .limit(1);
  if (deptRows.length === 0) {
    throw new AttendanceValidationError('Active department not found.', 404);
  }
  const deptRecord = deptRows[0];

  // 4. Duplicate Check (Requirement 15)
  const existingDuplicates = await pg
    .select()
    .from(schema.attendanceSessions)
    .where(
      and(
        eq(schema.attendanceSessions.departmentId, departmentId),
        eq(schema.attendanceSessions.academicYear, yearNum),
        eq(schema.attendanceSessions.subjectId, subjectId),
        eq(schema.attendanceSessions.attendanceDate, date),
        eq(schema.attendanceSessions.timeSlot, cleanTimeSlot)
      )
    )
    .limit(1);

  if (existingDuplicates.length > 0 && !overwrite) {
    throw new AttendanceValidationError(
      'Attendance for this class, subject and lecture period has already been recorded.',
      409,
      { existingSessionId: existingDuplicates[0].id }
    );
  }

  // 5. Query Valid Students in this Cohort (Semesters year*2-1 and year*2)
  const cohortSemesters = [yearNum * 2 - 1, yearNum * 2];
  const rosterStudents = await pg
    .select({
      id: schema.students.id,
      name: schema.students.name,
      classId: schema.students.classId,
    })
    .from(schema.students)
    .where(
      and(
        eq(schema.students.departmentId, departmentId),
        inArray(schema.students.semester, cohortSemesters),
        eq(schema.students.isActive, true)
      )
    );

  const validStudentIdSet = new Set(rosterStudents.map((s) => s.id));
  const primaryClassId = rosterStudents[0]?.classId || null;

  // Calculate attendance status tallies
  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;
  let excusedCount = 0;

  const allowedStatuses = new Set(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']);
  const seenStudentIds = new Set<string>();

  for (const rec of studentRecords) {
    if (!rec || typeof rec.studentId !== 'string') {
      throw new AttendanceValidationError('Invalid student record in submission payload.', 400);
    }
    if (seenStudentIds.has(rec.studentId)) {
      throw new AttendanceValidationError(`Duplicate student ID detected in attendance submission: ${rec.studentId}`, 400);
    }
    seenStudentIds.add(rec.studentId);

    if (!validStudentIdSet.has(rec.studentId)) {
      throw new AttendanceValidationError(`Student ${rec.studentId} does not belong to this department/cohort or is inactive.`, 400);
    }

    const rawStatus = (rec.status || 'PRESENT').toString().toUpperCase();
    if (!allowedStatuses.has(rawStatus)) {
      throw new AttendanceValidationError(`Invalid attendance status '${rec.status}' for student ${rec.studentId}. Allowed: PRESENT, ABSENT, LATE, EXCUSED`, 400);
    }

    if (rawStatus === 'PRESENT') presentCount++;
    else if (rawStatus === 'ABSENT') absentCount++;
    else if (rawStatus === 'LATE') lateCount++;
    else if (rawStatus === 'EXCUSED') excusedCount++;
  }
  const totalStudents = presentCount + absentCount + lateCount + excusedCount;

  // 6. Execute in Transaction
  const sessionId = existingDuplicates.length > 0 && overwrite
    ? existingDuplicates[0].id
    : `att-sess-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

  const nowIso = new Date().toISOString();
  const timeVal = time || cleanTimeSlot.split('-')[0]?.trim() || '09:00';

  let createdSessionRow: any;
  let notificationsDispatched = 0;

  await pg.transaction(async (tx) => {
    if (existingDuplicates.length > 0 && overwrite) {
      // Delete previous records for overwrite
      await tx
        .delete(schema.attendanceRecords)
        .where(eq(schema.attendanceRecords.attendanceSessionId, sessionId));

      // Update session
      await tx
        .update(schema.attendanceSessions)
        .set({
          facultyId,
          totalStudents,
          presentCount,
          absentCount,
          lateCount,
          excusedCount,
          lastModifiedBy: facultyUser.name,
          lastModifiedAt: nowIso,
          updatedAt: new Date(),
        })
        .where(eq(schema.attendanceSessions.id, sessionId));

      const updated = await tx
        .select()
        .from(schema.attendanceSessions)
        .where(eq(schema.attendanceSessions.id, sessionId));
      createdSessionRow = updated[0];
    } else {
      // Insert new session
      const inserted = await tx
        .insert(schema.attendanceSessions)
        .values({
          id: sessionId,
          facultyId,
          departmentId,
          classId: primaryClassId,
          academicYear: yearNum,
          subjectId,
          attendanceDate: date,
          attendanceTime: timeVal,
          timeSlot: cleanTimeSlot,
          totalStudents,
          presentCount,
          absentCount,
          lateCount,
          excusedCount,
          createdBy: facultyUser.name,
          lastModifiedBy: facultyUser.name,
          lastModifiedAt: nowIso,
        })
        .returning();
      createdSessionRow = inserted[0];
    }

    // Insert attendance records in batch
    const recordsToInsert = studentRecords
      .filter((rec) => validStudentIdSet.has(rec.studentId))
      .map((rec) => ({
        id: `att-rec-${sessionId}-${rec.studentId}`,
        attendanceSessionId: sessionId,
        studentId: rec.studentId,
        status: rec.status ? (rec.status.toUpperCase() as AttendanceStatus) : 'PRESENT',
        remarks: rec.remarks || null,
        markedAt: new Date(),
      }));

    if (recordsToInsert.length > 0) {
      // Chunk inserts in batches of 100
      const chunkSize = 100;
      for (let i = 0; i < recordsToInsert.length; i += chunkSize) {
        const chunk = recordsToInsert.slice(i, i + chunkSize);
        await tx
          .insert(schema.attendanceRecords)
          .values(chunk)
          .onConflictDoUpdate({
            target: [schema.attendanceRecords.attendanceSessionId, schema.attendanceRecords.studentId],
            set: {
              status: sql`excluded.status`,
              remarks: sql`excluded.remarks`,
              updatedAt: new Date(),
            },
          });
      }
    }

    // 7. Deduplicated Notifications (Requirement 16 & 17)
    // Identify Class Teacher for this Dept + Academic Year
    const classTeacherRows = await tx
      .select({
        facultyId: schema.classTeacherAssignments.facultyId,
        userId: schema.faculty.userId,
      })
      .from(schema.classTeacherAssignments)
      .innerJoin(schema.faculty, eq(schema.classTeacherAssignments.facultyId, schema.faculty.id))
      .where(
        and(
          eq(schema.classTeacherAssignments.departmentId, departmentId),
          eq(schema.classTeacherAssignments.academicYear, yearNum),
          eq(schema.classTeacherAssignments.isActive, true)
        )
      )
      .limit(1);

    // Identify Department HOD
    const hodFacultyId = deptRecord.hodFacultyId;
    let hodUserId: string | null = null;
    if (hodFacultyId) {
      const hodFacultyRows = await tx
        .select({ userId: schema.faculty.userId })
        .from(schema.faculty)
        .where(eq(schema.faculty.id, hodFacultyId))
        .limit(1);
      if (hodFacultyRows.length > 0) {
        hodUserId = hodFacultyRows[0].userId;
      }
    }

    // Deduplicate recipient user IDs (Requirement 17: prevent self-duplicates or duplicate notifications)
    const notifiedUserIds = new Set<string>();
    const notificationsToInsert: (typeof schema.notifications.$inferInsert)[] = [];

    // Recipient 1: Class Teacher
    if (classTeacherRows.length > 0) {
      const ct = classTeacherRows[0];
      if (ct.userId && ct.facultyId !== facultyId && !notifiedUserIds.has(ct.userId)) {
        notifiedUserIds.add(ct.userId);
        notificationsToInsert.push({
          id: `notif-${Date.now()}-ct-${Math.floor(100 + Math.random() * 900)}`,
          recipientUserId: ct.userId,
          recipientFacultyId: ct.facultyId,
          type: 'ATTENDANCE_RECORDED',
          title: `Attendance Recorded: Year ${yearNum} (${deptRecord.code})`,
          message: `${facultyUser.name} recorded attendance for ${subjectRecord.name} on ${date} (${cleanTimeSlot}). Present: ${presentCount}/${totalStudents}.`,
          attendanceSessionId: sessionId,
          isRead: false,
          metadata: {
            departmentId,
            academicYear: yearNum,
            subjectId,
            date,
            timeSlot: cleanTimeSlot,
            presentCount,
            totalStudents,
          },
        });
      }
    }

    // Recipient 2: Department HOD
    if (hodUserId && hodFacultyId && hodFacultyId !== facultyId && !notifiedUserIds.has(hodUserId)) {
      notifiedUserIds.add(hodUserId);
      notificationsToInsert.push({
        id: `notif-${Date.now()}-hod-${Math.floor(100 + Math.random() * 900)}`,
        recipientUserId: hodUserId,
        recipientFacultyId: hodFacultyId,
        type: 'ATTENDANCE_RECORDED',
        title: `Daily Attendance Update - Year ${yearNum}`,
        message: `${facultyUser.name} submitted attendance for ${subjectRecord.name} (${deptRecord.code} Year ${yearNum}) on ${date} (${cleanTimeSlot}).`,
        attendanceSessionId: sessionId,
        isRead: false,
        metadata: {
          departmentId,
          academicYear: yearNum,
          subjectId,
          date,
          timeSlot: cleanTimeSlot,
          presentCount,
          totalStudents,
        },
      });
    }

    // Recipient 3: Absent students receive Attendance Shortage Warnings
    const absentRecords = studentRecords.filter((r) => r.status === 'ABSENT');
    if (absentRecords.length > 0) {
      const absentStudentIds = absentRecords.map((r) => r.studentId);
      const studentRows = await tx
        .select({ id: schema.students.id, userId: schema.students.userId, name: schema.students.name })
        .from(schema.students)
        .where(inArray(schema.students.id, absentStudentIds));

      for (const s of studentRows) {
        if (s.userId && !notifiedUserIds.has(s.userId)) {
          notifiedUserIds.add(s.userId);
          notificationsToInsert.push({
            id: `notif-${Date.now()}-warn-${Math.floor(100 + Math.random() * 900)}`,
            recipientUserId: s.userId,
            type: 'ATTENDANCE_WARNING',
            title: `Attendance Warning: ${subjectRecord.name}`,
            message: `You were recorded ABSENT for ${subjectRecord.name} (${deptRecord.code}) on ${date} (${cleanTimeSlot}). Maintain above 75% attendance to prevent exam debarment.`,
            attendanceSessionId: sessionId,
            isRead: false,
            metadata: {
              departmentId,
              academicYear: yearNum,
              subjectId,
              subjectName: subjectRecord.name,
              date,
              timeSlot: cleanTimeSlot,
              requiredPercentage: 75,
            },
          });
        }
      }
    }

    if (notificationsToInsert.length > 0) {
      await tx.insert(schema.notifications).values(notificationsToInsert);
      notificationsDispatched = notificationsToInsert.length;
    }
  });

  const sessionObj = mapAttendanceSessionRow(
    createdSessionRow,
    deptRecord.code,
    deptRecord.name,
    subjectRecord.name,
    subjectRecord.code,
    facultyUser.name
  );

  return {
    session: sessionObj,
    recordsCount: totalStudents,
    notificationsCount: notificationsDispatched,
  };
}

/**
 * Updates a student's attendance record and recalculates parent session tallies (Requirement 18).
 */
export async function updateStudentAttendanceRecordInPg(
  recordId: string,
  newStatus: AttendanceStatus,
  modifiedByFacultyId?: string
): Promise<AttendanceRecord | null> {
  const pg = getDb();

  return await pg.transaction(async (tx) => {
    // 1. Fetch existing record
    const existingRows = await tx
      .select()
      .from(schema.attendanceRecords)
      .where(eq(schema.attendanceRecords.id, recordId))
      .limit(1);

    if (existingRows.length === 0) return null;
    const existing = existingRows[0];

    // 2. Update record status
    await tx
      .update(schema.attendanceRecords)
      .set({
        status: newStatus,
        updatedAt: new Date(),
      })
      .where(eq(schema.attendanceRecords.id, recordId));

    // 3. Recalculate session totals
    const sessionId = existing.attendanceSessionId;
    const allRecords = await tx
      .select({ status: schema.attendanceRecords.status })
      .from(schema.attendanceRecords)
      .where(eq(schema.attendanceRecords.attendanceSessionId, sessionId));

    let presentCount = 0;
    let absentCount = 0;
    let lateCount = 0;
    let excusedCount = 0;

    for (const r of allRecords) {
      if (r.status === 'PRESENT') presentCount++;
      else if (r.status === 'ABSENT') absentCount++;
      else if (r.status === 'LATE') lateCount++;
      else if (r.status === 'EXCUSED') excusedCount++;
    }

    // 4. Update session counts and audit
    await tx
      .update(schema.attendanceSessions)
      .set({
        presentCount,
        absentCount,
        lateCount,
        excusedCount,
        lastModifiedBy: modifiedByFacultyId || 'Faculty',
        lastModifiedAt: new Date().toISOString(),
        updatedAt: new Date(),
      })
      .where(eq(schema.attendanceSessions.id, sessionId));

    return {
      id: existing.id,
      date: '',
      subjectId: '',
      classId: '',
      studentId: existing.studentId,
      status: newStatus,
      markedByFacultyId: modifiedByFacultyId || '',
      markedAt: existing.markedAt.toISOString(),
      remarks: existing.remarks || undefined,
    };
  });
}

/**
 * Records direct student attendance records into PostgreSQL.
 */
export async function recordDirectAttendanceInPg(records: {
  classId: string;
  subjectId: string;
  date: string;
  studentId: string;
  status: AttendanceStatus;
  markedByFacultyId: string;
  remarks?: string;
}[]): Promise<number> {
  const pg = getDb();
  if (!records || records.length === 0) return 0;

  let totalSaved = 0;
  const groups = new Map<string, typeof records>();
  for (const r of records) {
    const key = `${r.classId}|${r.subjectId}|${r.date}|${r.markedByFacultyId}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  }

  for (const [key, recs] of groups.entries()) {
    const [classId, subjectId, date, markedByFacultyId] = key.split('|');
    const clsRows = await pg.select().from(schema.classes).where(eq(schema.classes.id, classId)).limit(1);
    const departmentId = clsRows[0]?.departmentId || 'dept-cse';
    const academicYear = clsRows[0]?.year || Math.ceil((clsRows[0]?.semester || 2) / 2) || 2;

    let sessionId: string;
    const sessRows = await pg
      .select()
      .from(schema.attendanceSessions)
      .where(
        and(
          eq(schema.attendanceSessions.classId, classId),
          eq(schema.attendanceSessions.subjectId, subjectId),
          eq(schema.attendanceSessions.attendanceDate, date)
        )
      )
      .limit(1);

    if (sessRows.length > 0) {
      sessionId = sessRows[0].id;
    } else {
      sessionId = `att-sess-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
      await pg.insert(schema.attendanceSessions).values({
        id: sessionId,
        facultyId: markedByFacultyId,
        departmentId,
        classId,
        academicYear,
        subjectId,
        attendanceDate: date,
        attendanceTime: '09:00',
        timeSlot: '09:00-10:00',
        totalStudents: recs.length,
        presentCount: recs.filter((r) => r.status === 'PRESENT').length,
        absentCount: recs.filter((r) => r.status === 'ABSENT').length,
        lateCount: recs.filter((r) => r.status === 'LATE').length,
        excusedCount: recs.filter((r) => r.status === 'EXCUSED').length,
        createdBy: 'Faculty',
        lastModifiedBy: 'Faculty',
        lastModifiedAt: new Date().toISOString(),
      });
    }

    for (const r of recs) {
      const recId = `att-rec-${sessionId}-${r.studentId}`;
      await pg
        .insert(schema.attendanceRecords)
        .values({
          id: recId,
          attendanceSessionId: sessionId,
          studentId: r.studentId,
          status: r.status,
          remarks: r.remarks || null,
          markedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [schema.attendanceRecords.attendanceSessionId, schema.attendanceRecords.studentId],
          set: {
            status: r.status,
            remarks: r.remarks || null,
            updatedAt: new Date(),
          },
        });
      totalSaved++;
    }
  }

  return totalSaved;
}
