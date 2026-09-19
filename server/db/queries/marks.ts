import { getDb } from '../connection.ts';
import * as schema from '../schema.ts';
import { eq, and, inArray } from 'drizzle-orm';
import { MarkResult, User } from '../../../src/types.ts';
import { getTeacherAssignedClassIdsFromPg } from './faculty.ts';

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
