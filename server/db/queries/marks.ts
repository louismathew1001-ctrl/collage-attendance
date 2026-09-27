import { getDb } from '../connection.ts';
import * as schema from '../schema.ts';
import { eq, and, inArray, desc } from 'drizzle-orm';
import { MarkResult, User } from '../../../src/types.ts';
import { getTeacherAssignedClassIdsFromPg } from './faculty.ts';
import { recordAuditLog } from './auditLog.ts';

export function mapMarkRow(row: typeof schema.marks.$inferSelect): MarkResult {
  return {
    id: row.id,
    studentId: row.studentId,
    examId: row.examId,
    markObtained: row.markObtained,
    enteredAt: row.enteredAt.toISOString(),
  };
}

export interface MarkFilters {
  examId?: string;
  studentId?: string;
  departmentId?: string;
}

/**
 * Retrieves marks with strict student privacy and RBAC scoping.
 */
export async function getMarksFromPg(
  user: User,
  filters: MarkFilters = {}
): Promise<MarkResult[]> {
  const pg = getDb();
  const markConditions = [];
  const examConditions = [];

  if (filters.examId) {
    markConditions.push(eq(schema.marks.examId, filters.examId));
  }
  if (filters.studentId) {
    markConditions.push(eq(schema.marks.studentId, filters.studentId));
  }
  if (filters.departmentId) {
    examConditions.push(eq(schema.exams.departmentId, filters.departmentId));
  }

  // RBAC
  if (user.role === 'ADMIN') {
    // Principal can view all
  } else if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD' && user.departmentId) {
      examConditions.push(eq(schema.exams.departmentId, user.departmentId));
    } else if (user.facultyId) {
      const assignedClassIds = await getTeacherAssignedClassIdsFromPg(user.facultyId);
      if (assignedClassIds.length > 0) {
        examConditions.push(inArray(schema.exams.classId, assignedClassIds));
      } else {
        examConditions.push(eq(schema.exams.createdByFacultyId, user.facultyId));
      }
    }
  } else if (user.role === 'STUDENT') {
    // Student can ONLY access their own marks
    if (!user.studentId) return [];
    if (filters.studentId && filters.studentId !== user.studentId) {
      throw new Error('FORBIDDEN_STUDENT_MARKS_ACCESS');
    }
    markConditions.push(eq(schema.marks.studentId, user.studentId));
  } else {
    return [];
  }

  const query = pg
    .select({ mark: schema.marks })
    .from(schema.marks)
    .innerJoin(schema.exams, eq(schema.marks.examId, schema.exams.id));

  const allConditions = [...markConditions, ...examConditions];
  const rows = allConditions.length > 0
    ? await query.where(and(...allConditions)).limit(1000)
    : await query.limit(1000);

  return rows.map((r) => mapMarkRow(r.mark));
}

/**
 * Checks if a faculty member is the active Class Teacher for a specified class.
 */
export async function isClassTeacherForClass(
  facultyId: string,
  classId: string
): Promise<boolean> {
  const pg = getDb();
  const rows = await pg
    .select({ id: schema.classTeacherAssignments.id })
    .from(schema.classTeacherAssignments)
    .where(
      and(
        eq(schema.classTeacherAssignments.facultyId, facultyId),
        eq(schema.classTeacherAssignments.classId, classId),
        eq(schema.classTeacherAssignments.isActive, true)
      )
    )
    .limit(1);

  return rows.length > 0;
}

/**
 * Gets all class IDs where this faculty is the officially assigned active Class Teacher.
 */
export async function getClassTeacherAssignedClasses(
  facultyId: string
): Promise<string[]> {
  const pg = getDb();
  const rows = await pg
    .select({ classId: schema.classTeacherAssignments.classId })
    .from(schema.classTeacherAssignments)
    .where(
      and(
        eq(schema.classTeacherAssignments.facultyId, facultyId),
        eq(schema.classTeacherAssignments.isActive, true)
      )
    );

  return rows.map((r) => r.classId).filter(Boolean) as string[];
}

/**
 * Records a permanent mark audit log in PostgreSQL.
 */
export async function recordMarkAuditLog(data: {
  actorUserId: string;
  actorFacultyId?: string;
  classId: string;
  studentId: string;
  subjectId: string;
  examId: string;
  previousMark?: number | null;
  newMark: number;
  action: 'MARK_CREATED' | 'MARK_UPDATED' | 'MARK_CORRECTED' | 'MARK_DELETED';
}): Promise<void> {
  const pg = getDb();
  const id = `audit-mark-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  
  // 1. Detailed immutable mark-history ledger
  await pg.insert(schema.markAuditLogs).values({
    id,
    actorUserId: data.actorUserId,
    actorFacultyId: data.actorFacultyId || null,
    classId: data.classId,
    studentId: data.studentId,
    subjectId: data.subjectId,
    examId: data.examId,
    previousMark: data.previousMark !== undefined && data.previousMark !== null ? String(data.previousMark) : null,
    newMark: String(data.newMark),
    action: data.action,
    createdAt: new Date(),
  });

  // 2. Centralized security & activity audit log for Principal & HOD visibility
  await recordAuditLog({
    actorId: data.actorUserId,
    actorName: data.actorFacultyId || data.actorUserId,
    actorRole: 'FACULTY',
    action: data.action,
    targetType: 'MARK',
    targetId: `${data.examId}:${data.studentId}`,
    details: {
      actorUserId: data.actorUserId,
      actorFacultyId: data.actorFacultyId || null,
      classId: data.classId,
      studentId: data.studentId,
      subjectId: data.subjectId,
      examId: data.examId,
      previousMark: data.previousMark !== undefined && data.previousMark !== null ? Number(data.previousMark) : null,
      newMark: Number(data.newMark),
      timestamp: new Date().toISOString(),
    },
  });
}

/**
 * Saves or updates a student mark with strict Class Teacher authorization.
 * ONLY the official Class Teacher for the student's class may create, update, or correct marks.
 */
export async function saveOrUpdateMarkFromPg(
  user: User,
  data: {
    examId: string;
    studentId: string;
    markObtained: number;
  }
): Promise<MarkResult> {
  const pg = getDb();

  // 1. Strict Role Verification: Must be authenticated Faculty
  if (user.role !== 'FACULTY' || !user.facultyId) {
    throw new Error('FORBIDDEN_NOT_CLASS_TEACHER: Only the officially assigned Class Teacher may enter or edit marks.');
  }

  // 2. Fetch the exam details
  const [exam] = await pg
    .select()
    .from(schema.exams)
    .where(eq(schema.exams.id, data.examId))
    .limit(1);

  if (!exam) {
    throw new Error('Exam not found.');
  }

  // 3. Fetch the student details
  const [student] = await pg
    .select()
    .from(schema.students)
    .where(eq(schema.students.id, data.studentId))
    .limit(1);

  if (!student) {
    throw new Error('Student not found.');
  }

  const targetClassId = exam.classId || student.classId;
  if (!targetClassId) {
    throw new Error('Student class assignment not found.');
  }

  // If exam is scoped to a class, verify student belongs to that class
  if (exam.classId && student.classId && exam.classId !== student.classId) {
    throw new Error('FORBIDDEN_CROSS_CLASS: Student does not belong to the exam class.');
  }

  // 4. Strict Class Teacher Verification against PostgreSQL
  const isClassTeacher = await isClassTeacherForClass(user.facultyId, targetClassId);
  if (!isClassTeacher) {
    throw new Error(
      `FORBIDDEN_NOT_CLASS_TEACHER: Faculty is not the assigned Class Teacher for class '${targetClassId}'. Subject teachers and other faculty are not authorized to enter or modify marks.`
    );
  }

  // Validate mark range
  if (data.markObtained < 0 || data.markObtained > exam.maximumMark) {
    throw new Error(`Mark obtained must be between 0 and ${exam.maximumMark}.`);
  }

  // 5. Check if a mark already exists
  const existingRows = await pg
    .select()
    .from(schema.marks)
    .where(and(eq(schema.marks.examId, data.examId), eq(schema.marks.studentId, data.studentId)))
    .limit(1);

  let markResult: MarkResult;

  if (existingRows.length > 0) {
    const existing = existingRows[0];
    const prevMark = existing.markObtained;

    const [updated] = await pg
      .update(schema.marks)
      .set({
        markObtained: data.markObtained,
        enteredByFacultyId: user.facultyId,
        updatedAt: new Date(),
      })
      .where(eq(schema.marks.id, existing.id))
      .returning();

    markResult = mapMarkRow(updated);

    // Record Audit Log for Update/Correction
    await recordMarkAuditLog({
      actorUserId: user.id,
      actorFacultyId: user.facultyId,
      classId: targetClassId,
      studentId: data.studentId,
      subjectId: exam.subjectId,
      examId: data.examId,
      previousMark: prevMark,
      newMark: data.markObtained,
      action: 'MARK_UPDATED',
    });
  } else {
    const markId = `mark-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const [inserted] = await pg
      .insert(schema.marks)
      .values({
        id: markId,
        examId: data.examId,
        studentId: data.studentId,
        markObtained: data.markObtained,
        enteredByFacultyId: user.facultyId,
        enteredAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();

    markResult = mapMarkRow(inserted);

    // Record Audit Log for Creation
    await recordMarkAuditLog({
      actorUserId: user.id,
      actorFacultyId: user.facultyId,
      classId: targetClassId,
      studentId: data.studentId,
      subjectId: exam.subjectId,
      examId: data.examId,
      previousMark: null,
      newMark: data.markObtained,
      action: 'MARK_CREATED',
    });
  }

  return markResult;
}

/**
 * Deletes a mark with strict Class Teacher authorization.
 */
export async function deleteMarkFromPg(
  user: User,
  markId: string
): Promise<boolean> {
  const pg = getDb();

  // 1. Strict Role Verification: Must be authenticated Faculty
  if (user.role !== 'FACULTY' || !user.facultyId) {
    throw new Error('FORBIDDEN_NOT_CLASS_TEACHER: Only the officially assigned Class Teacher may delete marks.');
  }

  // 2. Fetch existing mark
  const [mark] = await pg
    .select()
    .from(schema.marks)
    .where(eq(schema.marks.id, markId))
    .limit(1);

  if (!mark) {
    throw new Error('Mark not found.');
  }

  const [exam] = await pg
    .select()
    .from(schema.exams)
    .where(eq(schema.exams.id, mark.examId))
    .limit(1);

  const [student] = await pg
    .select()
    .from(schema.students)
    .where(eq(schema.students.id, mark.studentId))
    .limit(1);

  const targetClassId = exam?.classId || student?.classId;
  if (!targetClassId) {
    throw new Error('Class assignment not found for mark.');
  }

  // 3. Strict Class Teacher Verification
  const isClassTeacher = await isClassTeacherForClass(user.facultyId, targetClassId);
  if (!isClassTeacher) {
    throw new Error(
      `FORBIDDEN_NOT_CLASS_TEACHER: Faculty is not the assigned Class Teacher for class '${targetClassId}'. Only the official Class Teacher may delete marks.`
    );
  }

  // Delete mark
  await pg.delete(schema.marks).where(eq(schema.marks.id, markId));

  // Record Audit Log
  await recordMarkAuditLog({
    actorUserId: user.id,
    actorFacultyId: user.facultyId,
    classId: targetClassId,
    studentId: mark.studentId,
    subjectId: exam?.subjectId || 'unknown',
    examId: mark.examId,
    previousMark: mark.markObtained,
    newMark: 0,
    action: 'MARK_DELETED',
  });

  return true;
}

/**
 * Updates a mark obtained for a specific mark ID with strict Class Teacher verification.
 */
export async function updateMarkObtainedFromPg(
  user: User,
  markId: string,
  markObtained: number
): Promise<MarkResult> {
  const pg = getDb();

  // 1. Strict Role Verification: Must be authenticated Faculty
  if (user.role !== 'FACULTY' || !user.facultyId) {
    throw new Error('FORBIDDEN_NOT_CLASS_TEACHER: Only the officially assigned Class Teacher may edit marks.');
  }

  // 2. Fetch existing mark
  const [mark] = await pg
    .select()
    .from(schema.marks)
    .where(eq(schema.marks.id, markId))
    .limit(1);

  if (!mark) {
    throw new Error('Mark not found.');
  }

  const [exam] = await pg
    .select()
    .from(schema.exams)
    .where(eq(schema.exams.id, mark.examId))
    .limit(1);

  if (!exam) {
    throw new Error('Exam not found.');
  }

  if (markObtained < 0 || markObtained > exam.maximumMark) {
    throw new Error(`Mark obtained must be between 0 and ${exam.maximumMark}.`);
  }

  const [student] = await pg
    .select()
    .from(schema.students)
    .where(eq(schema.students.id, mark.studentId))
    .limit(1);

  const targetClassId = exam.classId || student?.classId;
  if (!targetClassId) {
    throw new Error('Class assignment not found for mark.');
  }

  // 3. Strict Class Teacher Verification
  const isClassTeacher = await isClassTeacherForClass(user.facultyId, targetClassId);
  if (!isClassTeacher) {
    throw new Error(
      `FORBIDDEN_NOT_CLASS_TEACHER: Faculty is not the assigned Class Teacher for class '${targetClassId}'. Only the official Class Teacher may edit marks.`
    );
  }

  const prevMark = mark.markObtained;

  // 4. Update mark
  const [updated] = await pg
    .update(schema.marks)
    .set({
      markObtained,
      enteredByFacultyId: user.facultyId,
      updatedAt: new Date(),
    })
    .where(eq(schema.marks.id, markId))
    .returning();

  // 5. Audit Log
  await recordMarkAuditLog({
    actorUserId: user.id,
    actorFacultyId: user.facultyId,
    classId: targetClassId,
    studentId: mark.studentId,
    subjectId: exam.subjectId,
    examId: exam.id,
    previousMark: prevMark,
    newMark: markObtained,
    action: 'MARK_UPDATED',
  });

  return mapMarkRow(updated);
}

/**
 * Retrieves mark audit logs with RBAC scoping.
 */
export async function getMarkAuditLogsFromPg(
  user: User,
  filters: { classId?: string; examId?: string; studentId?: string } = {}
) {
  const pg = getDb();
  const conditions = [];

  if (filters.classId) {
    conditions.push(eq(schema.markAuditLogs.classId, filters.classId));
  }
  if (filters.examId) {
    conditions.push(eq(schema.markAuditLogs.examId, filters.examId));
  }
  if (filters.studentId) {
    conditions.push(eq(schema.markAuditLogs.studentId, filters.studentId));
  }

  if (user.role === 'ADMIN') {
    // Principal can view all
  } else if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD' && user.departmentId) {
      // Find classes in HOD's department
      const deptClasses = await pg
        .select({ id: schema.classes.id })
        .from(schema.classes)
        .where(eq(schema.classes.departmentId, user.departmentId));
      const classIds = deptClasses.map((c) => c.id);
      if (classIds.length > 0) {
        conditions.push(inArray(schema.markAuditLogs.classId, classIds));
      } else {
        return [];
      }
    } else if (user.facultyId) {
      // Class Teacher can view audit logs for own classes
      const myClassIds = await getClassTeacherAssignedClasses(user.facultyId);
      if (myClassIds.length > 0) {
        conditions.push(inArray(schema.markAuditLogs.classId, myClassIds));
      } else {
        return [];
      }
    } else {
      return [];
    }
  } else {
    // Students cannot view mark audit logs
    return [];
  }

  const query = pg
    .select()
    .from(schema.markAuditLogs)
    .orderBy(desc(schema.markAuditLogs.createdAt))
    .limit(200);

  if (conditions.length > 0) {
    return await query.where(and(...conditions));
  }
  return await query;
}
