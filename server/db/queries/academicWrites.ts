import { eq, and, sql, inArray } from 'drizzle-orm';
import { getDb } from '../connection.ts';
import * as schema from '../schema.ts';
import {
  FacultyAttendanceRecord,
  ExamAssessment,
  FacultyLeaveApplication,
  AppNotification,
} from '../../../src/types.ts';
import { recordAuditLog } from './auditLog.ts';

// ----------------------------------------------------
// 1. FACULTY ATTENDANCE WRITES (Requirement 25)
// ----------------------------------------------------

export async function recordFacultyAttendanceInPg(data: {
  facultyId: string;
  date: string;
  status: 'PRESENT' | 'ABSENT' | 'LEAVE';
  remarks?: string;
}): Promise<FacultyAttendanceRecord> {
  const pg = getDb();
  const validStatuses = ['PRESENT', 'ABSENT', 'LEAVE'];
  if (!validStatuses.includes(data.status)) {
    throw new Error(`Invalid faculty attendance status: must be one of ${validStatuses.join(', ')}`);
  }

  const id = `fac-att-${data.facultyId}-${data.date}`;
  const rows = await pg
    .insert(schema.facultyAttendance)
    .values({
      id,
      facultyId: data.facultyId,
      date: data.date,
      status: data.status,
      remarks: data.remarks || null,
    })
    .onConflictDoUpdate({
      target: [schema.facultyAttendance.facultyId, schema.facultyAttendance.date],
      set: {
        status: data.status,
        remarks: data.remarks || null,
        updatedAt: new Date(),
      },
    })
    .returning();

  const r = rows[0];
  return {
    id: r.id,
    facultyId: r.facultyId,
    date: r.date,
    status: r.status as any,
    remarks: r.remarks || undefined,
  };
}

// ----------------------------------------------------
// 2. EXAMS & MARKS WRITES (Requirements 19, 20, 21)
// ----------------------------------------------------

export async function createExamInPg(data: {
  name: string;
  subjectId: string;
  classId: string;
  departmentId: string;
  maximumMark: number;
  examDate: string;
  createdByFacultyId: string;
}): Promise<ExamAssessment> {
  const pg = getDb();
  if (data.maximumMark <= 0) {
    throw new Error('Maximum marks must be greater than 0.');
  }

  const id = `exam-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
  const rows = await pg
    .insert(schema.exams)
    .values({
      id,
      name: data.name,
      subjectId: data.subjectId,
      classId: data.classId,
      departmentId: data.departmentId,
      maximumMark: data.maximumMark,
      examDate: data.examDate,
      createdByFacultyId: data.createdByFacultyId,
      isPublished: true,
    })
    .returning();

  const r = rows[0];
  return {
    id: r.id,
    name: r.name,
    subjectId: r.subjectId,
    classId: r.classId,
    departmentId: r.departmentId,
    maximumMark: r.maximumMark,
    examDate: r.examDate,
    createdByFacultyId: r.createdByFacultyId,
  };
}

export async function submitMarksInPg(
  examId: string,
  entries: { studentId: string; markObtained: number }[],
  enteredByFacultyId?: string,
  actorUserId?: string
): Promise<{ success: boolean; updatedCount: number; error?: string }> {
  const pg = getDb();

  // 1. Verify faculty identity
  if (!enteredByFacultyId) {
    return {
      success: false,
      updatedCount: 0,
      error: 'FORBIDDEN_NOT_CLASS_TEACHER: Only the officially assigned Class Teacher may enter or edit marks.',
    };
  }

  // 2. Verify exam exists and retrieve maximum mark
  const examRows = await pg.select().from(schema.exams).where(eq(schema.exams.id, examId)).limit(1);
  if (examRows.length === 0) {
    return { success: false, updatedCount: 0, error: 'Assessment not found.' };
  }
  const exam = examRows[0];

  // 3. Validate marks boundaries (Requirement 20: 0 <= mark <= maximumMark)
  const seenStudentIds = new Set<string>();
  for (const entry of entries) {
    if (!entry || typeof entry.studentId !== 'string') {
      return { success: false, updatedCount: 0, error: 'Invalid student entry in marks payload.' };
    }
    if (seenStudentIds.has(entry.studentId)) {
      return { success: false, updatedCount: 0, error: `Duplicate student entry in marks payload: ${entry.studentId}` };
    }
    seenStudentIds.add(entry.studentId);

    if (typeof entry.markObtained !== 'number' || isNaN(entry.markObtained) || !Number.isFinite(entry.markObtained)) {
      return { success: false, updatedCount: 0, error: 'Mark must be a valid finite number.' };
    }
    if (entry.markObtained < 0 || entry.markObtained > exam.maximumMark) {
      return {
        success: false,
        updatedCount: 0,
        error: `Invalid mark ${entry.markObtained}: Must be between 0 and ${exam.maximumMark}.`,
      };
    }
  }

  // 4. Verify all students belong to the class where enteredByFacultyId is the official Class Teacher
  const studentIds = entries.map((e) => e.studentId);
  const students = await pg
    .select({
      id: schema.students.id,
      name: schema.students.name,
      classId: schema.students.classId,
    })
    .from(schema.students)
    .where(inArray(schema.students.id, studentIds));

  if (students.length === 0 || students.length !== entries.length) {
    return { success: false, updatedCount: 0, error: 'One or more student records not found for mark entry.' };
  }

  // Get active class assignments for this class teacher
  const ctaRows = await pg
    .select({ classId: schema.classTeacherAssignments.classId })
    .from(schema.classTeacherAssignments)
    .where(
      and(
        eq(schema.classTeacherAssignments.facultyId, enteredByFacultyId),
        eq(schema.classTeacherAssignments.isActive, true)
      )
    );
  const authorizedClassIds = new Set(ctaRows.map((r) => r.classId).filter(Boolean));

  for (const s of students) {
    if (s.classId !== exam.classId) {
      return {
        success: false,
        updatedCount: 0,
        error: `FORBIDDEN_STUDENT_CLASS_MISMATCH: Student '${s.name}' belongs to class '${s.classId}' but exam is for class '${exam.classId}'.`,
      };
    }
    const studentClassId = exam.classId || s.classId;
    if (!studentClassId || !authorizedClassIds.has(studentClassId)) {
      return {
        success: false,
        updatedCount: 0,
        error: `FORBIDDEN_NOT_CLASS_TEACHER: You are not the official Class Teacher for student '${s.name}' (class: ${studentClassId || 'unassigned'}). Subject teachers and other faculty are not authorized to enter or edit marks.`,
      };
    }
  }

  // 5. Upsert marks and record audit log in transaction
  let updatedCount = 0;
  await pg.transaction(async (tx) => {
    for (const entry of entries) {
      const student = students.find((s) => s.id === entry.studentId);
      const studentClassId = exam.classId || student?.classId || 'unknown';

      // Check existing mark for audit logging
      const existingMarks = await tx
        .select()
        .from(schema.marks)
        .where(
          and(
            eq(schema.marks.studentId, entry.studentId),
            eq(schema.marks.examId, examId)
          )
        )
        .limit(1);

      const isUpdate = existingMarks.length > 0;
      const prevMark = isUpdate ? existingMarks[0].markObtained : null;
      const markId = `mrk-${examId}-${entry.studentId}`;

      await tx
        .insert(schema.marks)
        .values({
          id: markId,
          studentId: entry.studentId,
          examId,
          markObtained: entry.markObtained,
          enteredByFacultyId: enteredByFacultyId,
          enteredAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [schema.marks.studentId, schema.marks.examId],
          set: {
            markObtained: entry.markObtained,
            enteredByFacultyId: enteredByFacultyId,
            updatedAt: new Date(),
          },
        });

      // Permanent Audit Log in detailed mark_audit_logs
      await tx.insert(schema.markAuditLogs).values({
        id: `audit-mark-${Date.now()}-${entry.studentId}-${Math.random().toString(36).substring(2, 6)}`,
        actorUserId: actorUserId || enteredByFacultyId,
        actorFacultyId: enteredByFacultyId,
        classId: studentClassId,
        studentId: entry.studentId,
        subjectId: exam.subjectId,
        examId,
        previousMark: prevMark !== null ? String(prevMark) : null,
        newMark: String(entry.markObtained),
        action: isUpdate ? 'MARK_UPDATED' : 'MARK_CREATED',
        createdAt: new Date(),
      });

      // Centralized audit_logs entry
      await recordAuditLog({
        actorId: actorUserId || enteredByFacultyId,
        actorName: enteredByFacultyId,
        actorRole: 'FACULTY',
        action: isUpdate ? 'MARK_UPDATED' : 'MARK_CREATED',
        targetType: 'MARK',
        targetId: `${examId}:${entry.studentId}`,
        details: {
          actorUserId: actorUserId || enteredByFacultyId,
          actorFacultyId: enteredByFacultyId,
          classId: studentClassId,
          studentId: entry.studentId,
          subjectId: exam.subjectId,
          examId,
          previousMark: prevMark !== null ? Number(prevMark) : null,
          newMark: Number(entry.markObtained),
          timestamp: new Date().toISOString(),
        },
      });

      updatedCount++;
    }
  });

  return { success: true, updatedCount };
}

// ----------------------------------------------------
// 3. FACULTY LEAVE WRITES (Requirement 22)
// ----------------------------------------------------

export async function applyFacultyLeaveInPg(data: {
  facultyId: string;
  departmentId: string;
  startDate: string;
  endDate: string;
  reason: string;
  leaveType?: string;
}): Promise<FacultyLeaveApplication> {
  const pg = getDb();
  const id = `leave-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

  const rows = await pg
    .insert(schema.facultyLeaveApplications)
    .values({
      id,
      facultyId: data.facultyId,
      departmentId: data.departmentId,
      startDate: data.startDate,
      endDate: data.endDate,
      reason: data.reason,
      leaveType: data.leaveType || 'CASUAL',
      status: 'PENDING',
    })
    .returning();

  const r = rows[0];
  return {
    id: r.id,
    facultyId: r.facultyId,
    departmentId: r.departmentId,
    startDate: r.startDate,
    endDate: r.endDate,
    reason: r.reason,
    status: r.status as any,
    appliedAt: r.appliedAt.toISOString(),
  };
}

export async function updateLeaveStatusInPg(
  leaveId: string,
  status: 'APPROVED' | 'REJECTED',
  reviewedByFacultyId: string,
  remarks?: string
): Promise<FacultyLeaveApplication | null> {
  const pg = getDb();
  const rows = await pg
    .update(schema.facultyLeaveApplications)
    .set({
      status,
      reviewedByFacultyId,
      reviewRemarks: remarks || (status === 'APPROVED' ? 'Approved' : 'Rejected'),
      reviewedAt: new Date(),
    })
    .where(eq(schema.facultyLeaveApplications.id, leaveId))
    .returning();

  if (rows.length === 0) return null;
  const r = rows[0];
  return {
    id: r.id,
    facultyId: r.facultyId,
    departmentId: r.departmentId,
    startDate: r.startDate,
    endDate: r.endDate,
    reason: r.reason,
    status: r.status as any,
    appliedAt: r.appliedAt.toISOString(),
    reviewedByFacultyId: r.reviewedByFacultyId || undefined,
    reviewRemarks: r.reviewRemarks || undefined,
  };
}

// ----------------------------------------------------
// 4. NOTIFICATION WRITES (Requirement 23)
// ----------------------------------------------------

export async function markNotificationAsReadInPg(
  id: string,
  userId: string
): Promise<AppNotification | null> {
  const pg = getDb();
  const rows = await pg
    .update(schema.notifications)
    .set({ isRead: true })
    .where(and(eq(schema.notifications.id, id), eq(schema.notifications.recipientUserId, userId)))
    .returning();

  if (rows.length === 0) return null;
  const r = rows[0];
  return {
    id: r.id,
    recipient_user_id: r.recipientUserId,
    recipient_faculty_id: r.recipientFacultyId || undefined,
    type: r.type as any,
    title: r.title,
    message: r.message,
    attendance_session_id: r.attendanceSessionId || undefined,
    is_read: r.isRead,
    created_at: r.createdAt.toISOString(),
    metadata: r.metadata as any,
  };
}

export async function markAllNotificationsAsReadInPg(
  userId: string,
  facultyId?: string
): Promise<void> {
  const pg = getDb();
  const conditions = [eq(schema.notifications.recipientUserId, userId)];
  if (facultyId) {
    conditions.push(eq(schema.notifications.recipientFacultyId, facultyId));
  }

  await pg
    .update(schema.notifications)
    .set({ isRead: true })
    .where(sql`${schema.notifications.recipientUserId} = ${userId} OR ${schema.notifications.recipientFacultyId} = ${facultyId || ''}`);
}

// ----------------------------------------------------
// 5. SYSTEM SETTINGS WRITES (Requirement 26)
// ----------------------------------------------------

export async function updateSystemSettingInPg(
  key: string,
  value: string,
  updatedBy?: string
): Promise<void> {
  const pg = getDb();

  if (key === 'minimum_attendance_percentage') {
    const num = parseFloat(value);
    if (isNaN(num) || num < 0 || num > 100) {
      throw new Error('Minimum attendance percentage must be between 0 and 100.');
    }
  }

  await pg
    .insert(schema.systemSettings)
    .values({
      key,
      value,
      updatedBy: updatedBy || null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: schema.systemSettings.key,
      set: {
        value,
        updatedBy: updatedBy || null,
        updatedAt: new Date(),
      },
    });
}
