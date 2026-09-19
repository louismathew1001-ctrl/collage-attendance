import { getDb } from '../connection.ts';
import * as schema from '../schema.ts';
import { eq, and, inArray, desc } from 'drizzle-orm';
import { ExamAssessment, User } from '../../../src/types.ts';
import { getTeacherAssignedClassIdsFromPg } from './faculty.ts';

export function mapExamRow(row: typeof schema.exams.$inferSelect): ExamAssessment {
  return {
    id: row.id,
    name: row.name,
    subjectId: row.subjectId,
    classId: row.classId,
    departmentId: row.departmentId,
    maximumMark: row.maximumMark,
    examDate: row.examDate,
    createdByFacultyId: row.createdByFacultyId,
  };
}

export interface ExamFilters {
  classId?: string;
  subjectId?: string;
  departmentId?: string;
}

/**
 * Retrieves exams with RBAC scoping.
 */
export async function getExamsFromPg(
  user: User,
  filters: ExamFilters = {}
): Promise<ExamAssessment[]> {
  const pg = getDb();
  const conditions = [eq(schema.exams.isPublished, true)];

  if (filters.subjectId) {
    conditions.push(eq(schema.exams.subjectId, filters.subjectId));
  }
  if (filters.classId) {
    conditions.push(eq(schema.exams.classId, filters.classId));
  }
  if (filters.departmentId) {
    conditions.push(eq(schema.exams.departmentId, filters.departmentId));
  }

  if (user.role === 'ADMIN') {
    // Principal can view all
  } else if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD' && user.departmentId) {
      conditions.push(eq(schema.exams.departmentId, user.departmentId));
    } else if (user.facultyId) {
      const assignedClassIds = await getTeacherAssignedClassIdsFromPg(user.facultyId);
      if (assignedClassIds.length > 0) {
        conditions.push(inArray(schema.exams.classId, assignedClassIds));
      } else {
        conditions.push(eq(schema.exams.createdByFacultyId, user.facultyId));
      }
    }
  } else if (user.role === 'STUDENT') {
    if (user.studentId) {
      const student = await pg
        .select({ classId: schema.students.classId })
        .from(schema.students)
        .where(eq(schema.students.id, user.studentId))
        .limit(1);

      if (student.length === 0) return [];
      conditions.push(eq(schema.exams.classId, student[0].classId));
    } else {
      return [];
    }
  } else {
    return [];
  }

  const rows = await pg
    .select()
    .from(schema.exams)
    .where(and(...conditions))
    .orderBy(desc(schema.exams.examDate));

  return rows.map(mapExamRow);
}

export async function getExamByIdFromPg(examId: string): Promise<ExamAssessment | null> {
  const pg = getDb();
  const rows = await pg
    .select()
    .from(schema.exams)
    .where(eq(schema.exams.id, examId))
    .limit(1);

  if (rows.length === 0) return null;
  return mapExamRow(rows[0]);
}
