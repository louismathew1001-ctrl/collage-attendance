import { AnyPgDatabase } from './connection.ts';
import * as schema from './schema.ts';
import { eq, or, sql } from 'drizzle-orm';
import {
  Department,
  ClassSection,
  Subject,
  Faculty,
  Student,
  FacultyAssignment,
  AttendanceRecord,
  AttendanceSession,
  ClassTeacherAssignment,
  AppNotification,
  FacultyAttendanceRecord,
  ExamAssessment,
  MarkResult,
  FacultyLeaveApplication,
  RosterChangeRequest,
} from '../../src/types.ts';
import { DatabaseState, SessionRecord, UserAccount } from '../db.ts';

export async function loadStateFromPostgres(pg: AnyPgDatabase): Promise<DatabaseState> {
  console.log('[DB] Loading full college state from PostgreSQL...');

  const [
    dbDepts,
    dbClasses,
    dbSubjects,
    dbUsers,
    dbFaculty,
    dbStudents,
    dbAssignments,
    dbClassTeachers,
    dbAttendanceSessions,
    dbAttendance,
    dbFacultyAttendance,
    dbExams,
    dbMarks,
    dbLeaveApplications,
    dbRosterRequests,
    dbNotifications,
    dbSessions,
  ] = await Promise.all([
    pg.select().from(schema.departments),
    pg.select().from(schema.classes),
    pg.select().from(schema.subjects),
    pg.select().from(schema.users),
    pg.select().from(schema.faculty),
    pg.select().from(schema.students),
    pg.select().from(schema.facultyAssignments),
    pg.select().from(schema.classTeacherAssignments),
    pg.select().from(schema.attendanceSessions),
    pg.select().from(schema.attendanceRecords),
    pg.select().from(schema.facultyAttendance),
    pg.select().from(schema.exams),
    pg.select().from(schema.marks),
    pg.select().from(schema.facultyLeaveApplications),
    pg.select().from(schema.rosterChangeRequests),
    pg.select().from(schema.notifications),
    pg.select().from(schema.sessions),
  ]);

  const departments: Department[] = dbDepts.map((d) => ({
    id: d.id,
    code: d.code,
    name: d.name,
    description: (d as any).description || '',
    hodFacultyId: d.hodFacultyId || undefined,
    established: d.established || 2000,
    location: d.location || 'Main Campus',
  }));

  const classes: ClassSection[] = dbClasses.map((c) => ({
    id: c.id,
    name: c.name,
    departmentId: c.departmentId,
    year: c.year,
    yearLabel: c.yearLabel,
    semester: c.semester,
    section: c.section,
    roomNumber: (c as any).roomNumber || '',
    academicYear: c.academicYear,
  }));

  const subjects: Subject[] = dbSubjects.map((s) => ({
    id: s.id,
    code: s.code,
    name: s.name,
    departmentId: s.departmentId,
    semester: s.semester,
    credits: s.credits,
    type: ((s as any).type || 'THEORY') as any,
  }));

  const faculty: Faculty[] = dbFaculty.map((f) => ({
    id: f.id,
    userId: f.userId,
    employeeId: f.employeeId,
    name: f.name,
    email: f.email,
    phone: f.phone,
    departmentId: f.departmentId || '',
    position: f.position as any,
    qualification: f.qualification,
    designation: f.designation,
    joiningDate: f.joiningDate,
    subjectId: f.subjectId || undefined,
    subjectName: f.subjectName,
    subjectCode: f.subjectCode,
    isActive: f.isActive,
  }));

  const users: UserAccount[] = dbUsers.map((u) => ({
    id: u.id,
    username: u.username,
    name: u.name,
    email: u.email,
    role: u.role as any,
    facultyPosition: u.facultyPosition as any,
    departmentId: u.departmentId || undefined,
    facultyId: u.facultyId || undefined,
    studentId: u.studentId || undefined,
    isActive: u.isActive,
    passwordHash: u.passwordHash,
    additionalPasswordHashes: (u.additionalPasswordHashes as any) || undefined,
  }));

  const students: Student[] = dbStudents.map((s) => ({
    id: s.id,
    userId: s.userId,
    registerNumber: s.registerNumber,
    name: s.name,
    email: s.email,
    phone: s.phone,
    departmentId: s.departmentId,
    classId: s.classId,
    semester: s.semester,
    enrollmentYear: s.enrollmentYear,
    dateOfBirth: s.dateOfBirth,
    bloodGroup: s.bloodGroup,
    isActive: s.isActive,
  }));

  const assignments: FacultyAssignment[] = dbAssignments.map((a) => ({
    id: a.id,
    facultyId: a.facultyId,
    departmentId: a.departmentId,
    classId: a.classId,
    subjectId: a.subjectId,
    isActive: a.isActive,
  }));

  const classTeachers: ClassTeacherAssignment[] = dbClassTeachers.map((ct) => {
    const f = faculty.find((fac) => fac.id === ct.facultyId);
    return {
      id: ct.id,
      faculty_id: ct.facultyId,
      faculty_name: f ? f.name : '',
      department_id: ct.departmentId,
      academic_year: ct.academicYear,
      academic_session: ct.academicSession,
      is_active: ct.isActive,
    };
  });

  const attendanceSessions: AttendanceSession[] = dbAttendanceSessions.map((sess) => {
    const f = faculty.find((fac) => fac.id === sess.facultyId);
    const d = departments.find((dep) => dep.id === sess.departmentId);
    const sub = subjects.find((s) => s.id === sess.subjectId);
    const yearLabel =
      sess.academicYear === 1
        ? '1st Year'
        : sess.academicYear === 2
        ? '2nd Year'
        : sess.academicYear === 3
        ? '3rd Year'
        : `${sess.academicYear}th Year`;

    return {
      id: sess.id,
      faculty_id: sess.facultyId,
      faculty_name: f ? f.name : '',
      department_id: sess.departmentId,
      department_code: d ? d.code : '',
      department_name: d ? d.name : '',
      academic_year: sess.academicYear,
      academic_year_label: yearLabel,
      class_id: sess.classId || undefined,
      subject_id: sess.subjectId,
      subject_name: sub ? sub.name : '',
      subject_code: sub ? sub.code : '',
      date: sess.attendanceDate,
      time: sess.attendanceTime,
      timeSlot: sess.timeSlot || undefined,
      total_students: sess.totalStudents,
      present_count: sess.presentCount,
      absent_count: sess.absentCount,
      late_count: sess.lateCount,
      excused_count: sess.excusedCount,
      created_at: sess.createdAt.toISOString(),
      updated_at: sess.updatedAt.toISOString(),
      created_by: sess.createdBy,
      last_modified_by: sess.lastModifiedBy || undefined,
      last_modified_at: sess.lastModifiedAt || undefined,
    };
  });

  const attendance: AttendanceRecord[] = dbAttendance.map((rec) => {
    const parentSession = dbAttendanceSessions.find((s) => s.id === rec.attendanceSessionId);
    return {
      id: rec.id,
      sessionId: rec.attendanceSessionId,
      studentId: rec.studentId,
      classId: parentSession?.classId || undefined,
      subjectId: parentSession?.subjectId || '',
      date: parentSession?.attendanceDate || '',
      timeSlot: parentSession?.timeSlot || undefined,
      status: rec.status as any,
      markedByFacultyId: parentSession?.facultyId || '',
      markedAt: rec.markedAt.toISOString(),
      remarks: rec.remarks || undefined,
    };
  });

  const facultyAttendance: FacultyAttendanceRecord[] = dbFacultyAttendance.map((fa) => ({
    id: fa.id,
    facultyId: fa.facultyId,
    date: fa.date,
    status: fa.status as any,
    remarks: fa.remarks || undefined,
  }));

  const exams: ExamAssessment[] = dbExams.map((e) => ({
    id: e.id,
    name: e.name,
    subjectId: e.subjectId,
    classId: e.classId,
    departmentId: e.departmentId,
    maximumMark: e.maximumMark,
    examDate: e.examDate,
    createdByFacultyId: e.createdByFacultyId,
    isPublished: e.isPublished,
  }));

  const marks: MarkResult[] = dbMarks.map((m) => ({
    id: m.id,
    studentId: m.studentId,
    examId: m.examId,
    markObtained: m.markObtained,
    enteredByFacultyId: m.enteredByFacultyId || '',
    enteredAt: m.updatedAt.toISOString(),
  }));

  const leaveApplications: FacultyLeaveApplication[] = dbLeaveApplications.map((l) => ({
    id: l.id,
    facultyId: l.facultyId,
    departmentId: l.departmentId,
    startDate: l.startDate,
    endDate: l.endDate,
    reason: l.reason,
    status: l.status as any,
    reviewedByFacultyId: l.reviewedByFacultyId || undefined,
    reviewRemarks: l.reviewRemarks || undefined,
    appliedAt: l.appliedAt.toISOString(),
  }));

  const rosterRequests: RosterChangeRequest[] = dbRosterRequests.map((rr) => ({
    id: rr.id,
    targetType: rr.targetType as any,
    actionType: rr.actionType as any,
    departmentId: rr.departmentId,
    requestedByFacultyId: rr.requestedByFacultyId,
    requestedByName: rr.requestedByName,
    requestedAt: rr.requestedAt.toISOString(),
    status: rr.status as any,
    reviewedByFacultyId: rr.reviewedByFacultyId || undefined,
    reviewedByName: rr.reviewedByName || undefined,
    reviewedAt: rr.reviewedAt?.toISOString(),
    reviewRemarks: rr.reviewRemarks || undefined,
    targetId: rr.targetId || undefined,
    targetName: rr.targetName || undefined,
    targetIdentifier: rr.targetIdentifier || undefined,
    details: (rr.details as any) || undefined,
    reason: rr.reason,
  }));

  const notifications: AppNotification[] = dbNotifications.map((n) => ({
    id: n.id,
    recipient_user_id: n.recipientUserId,
    recipient_faculty_id: n.recipientFacultyId || undefined,
    type: n.type as any,
    title: n.title,
    message: n.message,
    attendance_session_id: n.attendanceSessionId || undefined,
    is_read: n.isRead,
    created_at: n.createdAt.toISOString(),
    metadata: n.metadata as any,
  }));

  const sessions: SessionRecord[] = dbSessions.map((s) => ({
    token: s.token,
    userId: s.userId,
    createdAt: s.createdAt.toISOString(),
    expiresAt: s.expiresAt.toISOString(),
    rememberMe: s.rememberMe,
  }));

  console.log('[DB] Loaded from PostgreSQL:', {
    departments: departments.length,
    classes: classes.length,
    subjects: subjects.length,
    faculty: faculty.length,
    students: students.length,
    users: users.length,
    attendanceSessions: attendanceSessions.length,
    attendance: attendance.length,
    facultyAttendance: facultyAttendance.length,
    exams: exams.length,
    marks: marks.length,
    leaveApplications: leaveApplications.length,
    rosterRequests: rosterRequests.length,
    notifications: notifications.length,
    sessions: sessions.length,
  });

  return {
    departments,
    classes,
    subjects,
    faculty,
    users,
    students,
    assignments,
    classTeachers,
    attendanceSessions,
    attendance,
    facultyAttendance,
    exams,
    marks,
    leaveApplications,
    rosterRequests,
    notifications,
    sessions,
  };
}

export async function persistSessionToPg(pg: AnyPgDatabase, session: SessionRecord): Promise<void> {
  try {
    await pg
      .insert(schema.sessions)
      .values({
        token: session.token,
        userId: session.userId,
        createdAt: new Date(session.createdAt),
        expiresAt: new Date(session.expiresAt),
        rememberMe: session.rememberMe,
      })
      .onConflictDoUpdate({
        target: schema.sessions.token,
        set: {
          expiresAt: new Date(session.expiresAt),
          rememberMe: session.rememberMe,
        },
      });
  } catch (err: any) {
    console.error('[DB] Error persisting session to PostgreSQL:', err.message);
  }
}

export async function removeSessionFromPg(pg: AnyPgDatabase, token: string): Promise<void> {
  try {
    await pg.delete(schema.sessions).where(eq(schema.sessions.token, token));
  } catch (err: any) {
    console.error('[DB] Error deleting session from PostgreSQL:', err.message);
  }
}

export async function persistAttendanceSessionToPg(
  pg: AnyPgDatabase,
  sess: AttendanceSession,
  records: AttendanceRecord[],
  notifications: AppNotification[]
): Promise<void> {
  try {
    // 1. Upsert attendance session
    await pg
      .insert(schema.attendanceSessions)
      .values({
        id: sess.id,
        facultyId: sess.faculty_id,
        departmentId: sess.department_id,
        classId: sess.class_id || null,
        academicYear: sess.academic_year,
        subjectId: sess.subject_id,
        attendanceDate: sess.date,
        attendanceTime: sess.time,
        timeSlot: sess.timeSlot || null,
        totalStudents: sess.total_students,
        presentCount: sess.present_count,
        absentCount: sess.absent_count,
        lateCount: sess.late_count,
        excusedCount: sess.excused_count,
        createdBy: sess.created_by,
        lastModifiedBy: sess.last_modified_by || null,
        lastModifiedAt: sess.last_modified_at || null,
        updatedAt: new Date(sess.updated_at),
      })
      .onConflictDoUpdate({
        target: schema.attendanceSessions.id,
        set: {
          presentCount: sess.present_count,
          absentCount: sess.absent_count,
          lateCount: sess.late_count,
          excusedCount: sess.excused_count,
          totalStudents: sess.total_students,
          lastModifiedBy: sess.last_modified_by || null,
          lastModifiedAt: sess.last_modified_at || null,
          updatedAt: new Date(sess.updated_at),
        },
      });

    // 2. Persist records
    if (records.length > 0) {
      await persistAttendanceRecordsToPg(pg, records);
    }

    // 3. Persist notifications
    if (notifications.length > 0) {
      await persistNotificationsToPg(pg, notifications);
    }
  } catch (err: any) {
    console.error('[DB] Error persisting attendance session to PostgreSQL:', err.message);
  }
}

export async function persistAttendanceRecordsToPg(
  pg: AnyPgDatabase,
  records: AttendanceRecord[]
): Promise<void> {
  try {
    const chunk = 100;
    for (let i = 0; i < records.length; i += chunk) {
      const slice = records.slice(i, i + chunk);
      await pg
        .insert(schema.attendanceRecords)
        .values(
          slice.map((r) => ({
            id: r.id,
            attendanceSessionId: r.sessionId!,
            studentId: r.studentId,
            status: r.status,
            markedAt: new Date(r.markedAt),
            remarks: r.remarks || null,
          }))
        )
        .onConflictDoUpdate({
          target: schema.attendanceRecords.id,
          set: {
            status: sql`excluded.status`,
            markedAt: sql`excluded.marked_at`,
            remarks: sql`excluded.remarks`,
            updatedAt: new Date(),
          },
        });
    }
  } catch (err: any) {
    console.error('[DB] Error persisting attendance records to PostgreSQL:', err.message);
  }
}

export async function persistFacultyAttendanceToPg(
  pg: AnyPgDatabase,
  record: FacultyAttendanceRecord
): Promise<void> {
  try {
    await pg
      .insert(schema.facultyAttendance)
      .values({
        id: record.id,
        facultyId: record.facultyId,
        date: record.date,
        status: record.status,
        remarks: record.remarks || null,
      })
      .onConflictDoUpdate({
        target: schema.facultyAttendance.id,
        set: {
          status: record.status,
          remarks: record.remarks || null,
          updatedAt: new Date(),
        },
      });
  } catch (err: any) {
    console.error('[DB] Error persisting faculty attendance to PostgreSQL:', err.message);
  }
}

export async function persistMarksToPg(pg: AnyPgDatabase, marksList: MarkResult[]): Promise<void> {
  try {
    for (const m of marksList) {
      await pg
        .insert(schema.marks)
        .values({
          id: m.id,
          studentId: m.studentId,
          examId: m.examId,
          markObtained: m.markObtained,
          enteredByFacultyId: (m as any).enteredByFacultyId || null,
          updatedAt: new Date(m.enteredAt),
        })
        .onConflictDoUpdate({
          target: schema.marks.id,
          set: {
            markObtained: m.markObtained,
            enteredByFacultyId: (m as any).enteredByFacultyId || null,
            updatedAt: new Date(m.enteredAt),
          },
        });
    }
  } catch (err: any) {
    console.error('[DB] Error persisting marks to PostgreSQL:', err.message);
  }
}

export async function persistLeaveApplicationToPg(
  pg: AnyPgDatabase,
  leave: FacultyLeaveApplication
): Promise<void> {
  try {
    await pg.insert(schema.facultyLeaveApplications).values({
      id: leave.id,
      facultyId: leave.facultyId,
      departmentId: leave.departmentId,
      startDate: leave.startDate,
      endDate: leave.endDate,
      reason: leave.reason,
      status: leave.status,
      reviewedByFacultyId: leave.reviewedByFacultyId || null,
      reviewRemarks: leave.reviewRemarks || null,
      appliedAt: new Date(leave.appliedAt),
    });
  } catch (err: any) {
    console.error('[DB] Error persisting leave application to PostgreSQL:', err.message);
  }
}

export async function updateLeaveApplicationInPg(
  pg: AnyPgDatabase,
  leaveId: string,
  status: string,
  reviewedByFacultyId: string,
  reviewRemarks?: string
): Promise<void> {
  try {
    await pg
      .update(schema.facultyLeaveApplications)
      .set({
        status,
        reviewedByFacultyId,
        reviewRemarks: reviewRemarks || null,
        reviewedAt: new Date(),
      })
      .where(eq(schema.facultyLeaveApplications.id, leaveId));
  } catch (err: any) {
    console.error('[DB] Error updating leave application in PostgreSQL:', err.message);
  }
}

export async function persistRosterRequestToPg(
  pg: AnyPgDatabase,
  r: RosterChangeRequest
): Promise<void> {
  try {
    await pg.insert(schema.rosterChangeRequests).values({
      id: r.id,
      targetType: r.targetType,
      actionType: r.actionType,
      departmentId: r.departmentId,
      requestedByFacultyId: r.requestedByFacultyId,
      requestedByName: r.requestedByName,
      requestedAt: new Date(r.requestedAt),
      status: r.status,
      reviewedByFacultyId: r.reviewedByFacultyId || null,
      reviewedByName: r.reviewedByName || null,
      reviewedAt: r.reviewedAt ? new Date(r.reviewedAt) : null,
      reviewRemarks: r.reviewRemarks || null,
      targetId: r.targetId || null,
      targetName: r.targetName || null,
      targetIdentifier: r.targetIdentifier || null,
      details: r.details || null,
      reason: r.reason,
    });
  } catch (err: any) {
    console.error('[DB] Error persisting roster request to PostgreSQL:', err.message);
  }
}

export async function updateRosterRequestInPg(
  pg: AnyPgDatabase,
  r: RosterChangeRequest,
  entities?: { student?: Student; faculty?: Faculty; user?: UserAccount }
): Promise<void> {
  try {
    await pg
      .update(schema.rosterChangeRequests)
      .set({
        status: r.status,
        reviewedByFacultyId: r.reviewedByFacultyId || null,
        reviewedByName: r.reviewedByName || null,
        reviewedAt: r.reviewedAt ? new Date(r.reviewedAt) : null,
        reviewRemarks: r.reviewRemarks || null,
      })
      .where(eq(schema.rosterChangeRequests.id, r.id));

    if (entities?.user) {
      const u = entities.user;
      await pg
        .insert(schema.users)
        .values({
          id: u.id,
          username: u.username,
          name: u.name,
          email: u.email,
          role: u.role,
          facultyPosition: u.facultyPosition || null,
          departmentId: u.departmentId || null,
          facultyId: u.facultyId || null,
          studentId: u.studentId || null,
          isActive: u.isActive,
          passwordHash: u.passwordHash,
          additionalPasswordHashes: u.additionalPasswordHashes || null,
        })
        .onConflictDoUpdate({
          target: schema.users.id,
          set: {
            isActive: u.isActive,
            updatedAt: new Date(),
          },
        });
    }

    if (entities?.student) {
      const s = entities.student;
      await pg
        .insert(schema.students)
        .values({
          id: s.id,
          userId: s.userId,
          registerNumber: s.registerNumber,
          name: s.name,
          email: s.email,
          phone: s.phone,
          departmentId: s.departmentId,
          classId: s.classId,
          semester: s.semester,
          enrollmentYear: s.enrollmentYear,
          dateOfBirth: s.dateOfBirth,
          bloodGroup: s.bloodGroup,
          isActive: (s as any).isActive ?? true,
        })
        .onConflictDoUpdate({
          target: schema.students.id,
          set: {
            isActive: (s as any).isActive ?? true,
            updatedAt: new Date(),
          },
        });
    }

    if (entities?.faculty) {
      const f = entities.faculty;
      await pg
        .insert(schema.faculty)
        .values({
          id: f.id,
          userId: f.userId,
          employeeId: f.employeeId,
          name: f.name,
          email: f.email,
          phone: f.phone,
          departmentId: f.departmentId ? f.departmentId : null,
          position: f.position,
          qualification: f.qualification,
          designation: f.designation,
          joiningDate: f.joiningDate,
          subjectId: f.subjectId || null,
          subjectName: f.subjectName,
          subjectCode: f.subjectCode,
          isActive: (f as any).isActive ?? true,
        })
        .onConflictDoUpdate({
          target: schema.faculty.id,
          set: {
            isActive: (f as any).isActive ?? true,
            updatedAt: new Date(),
          },
        });
    }
  } catch (err: any) {
    console.error('[DB] Error updating roster request in PostgreSQL:', err.message);
  }
}

export async function persistNotificationsToPg(
  pg: AnyPgDatabase,
  notifications: AppNotification[]
): Promise<void> {
  try {
    for (const n of notifications) {
      await pg
        .insert(schema.notifications)
        .values({
          id: n.id,
          recipientUserId: n.recipient_user_id,
          recipientFacultyId: n.recipient_faculty_id || null,
          type: n.type,
          title: n.title,
          message: n.message,
          attendanceSessionId: n.attendance_session_id || null,
          isRead: n.is_read,
          createdAt: new Date(n.created_at),
          metadata: n.metadata || null,
        })
        .onConflictDoUpdate({
          target: schema.notifications.id,
          set: {
            isRead: n.is_read,
          },
        });
    }
  } catch (err: any) {
    console.error('[DB] Error persisting notifications to PostgreSQL:', err.message);
  }
}

export async function updateNotificationReadInPg(
  pg: AnyPgDatabase,
  notifId: string,
  isRead: boolean
): Promise<void> {
  try {
    await pg
      .update(schema.notifications)
      .set({ isRead })
      .where(eq(schema.notifications.id, notifId));
  } catch (err: any) {
    console.error('[DB] Error updating notification in PostgreSQL:', err.message);
  }
}

export async function updateAllNotificationsReadInPg(
  pg: AnyPgDatabase,
  userId: string,
  facultyId?: string
): Promise<void> {
  try {
    if (facultyId) {
      await pg
        .update(schema.notifications)
        .set({ isRead: true })
        .where(
          or(
            eq(schema.notifications.recipientUserId, userId),
            eq(schema.notifications.recipientFacultyId, facultyId)
          )
        );
    } else {
      await pg
        .update(schema.notifications)
        .set({ isRead: true })
        .where(eq(schema.notifications.recipientUserId, userId));
    }
  } catch (err: any) {
    console.error('[DB] Error marking all notifications read in PostgreSQL:', err.message);
  }
}
