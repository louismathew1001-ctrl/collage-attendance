import { getDb } from '../connection.ts';
import * as schema from '../schema.ts';
import { eq, and, inArray } from 'drizzle-orm';
import { Subject, User } from '../../../src/types.ts';

export function mapSubjectRow(row: typeof schema.subjects.$inferSelect): Subject {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    departmentId: row.departmentId,
    semester: row.semester,
    credits: row.credits,
  };
}

/**
 * Retrieves subjects according to user role:
 * - ADMIN: all subjects (or filtered by departmentId)
 * - HOD: subjects for their department
 * - TEACHER: subjects assigned in faculty_assignments (or department subjects)
 * - STUDENT: subjects for their department and semester
 */
export async function getSubjectsFromPg(user: User, departmentId?: string): Promise<Subject[]> {
  const pg = getDb();

  if (user.role === 'ADMIN') {
    if (departmentId) {
      const rows = await pg
        .select()
        .from(schema.subjects)
        .where(
          and(
            eq(schema.subjects.departmentId, departmentId),
            eq(schema.subjects.isActive, true)
          )
        )
        .orderBy(schema.subjects.code);
      return rows.map(mapSubjectRow);
    }
    const rows = await pg
      .select()
      .from(schema.subjects)
      .where(eq(schema.subjects.isActive, true))
      .orderBy(schema.subjects.code);
    return rows.map(mapSubjectRow);
  }

  if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD' && user.departmentId) {
      const rows = await pg
        .select()
        .from(schema.subjects)
        .where(
          and(
            eq(schema.subjects.departmentId, user.departmentId),
            eq(schema.subjects.isActive, true)
          )
        )
        .orderBy(schema.subjects.code);
      return rows.map(mapSubjectRow);
    }

    if (user.facultyId) {
      // Get assigned subject IDs
      const assignments = await pg
        .select({ subjectId: schema.facultyAssignments.subjectId })
        .from(schema.facultyAssignments)
        .where(
          and(
            eq(schema.facultyAssignments.facultyId, user.facultyId),
            eq(schema.facultyAssignments.isActive, true)
          )
        );

      const assignedSubjectIds = Array.from(new Set(assignments.map((a) => a.subjectId)));
      if (assignedSubjectIds.length > 0) {
        const rows = await pg
          .select()
          .from(schema.subjects)
          .where(
            and(
              inArray(schema.subjects.id, assignedSubjectIds),
              eq(schema.subjects.isActive, true)
            )
          )
          .orderBy(schema.subjects.code);
        return rows.map(mapSubjectRow);
      }

      // Fallback: department subjects
      if (user.departmentId) {
        const rows = await pg
          .select()
          .from(schema.subjects)
          .where(
            and(
              eq(schema.subjects.departmentId, user.departmentId),
              eq(schema.subjects.isActive, true)
            )
          )
          .orderBy(schema.subjects.code);
        return rows.map(mapSubjectRow);
      }
    }
  }

  if (user.role === 'STUDENT' && user.studentId) {
    const student = await pg
      .select({
        departmentId: schema.students.departmentId,
        semester: schema.students.semester,
      })
      .from(schema.students)
      .where(eq(schema.students.id, user.studentId))
      .limit(1);

    if (student.length === 0) return [];
    const rows = await pg
      .select()
      .from(schema.subjects)
      .where(
        and(
          eq(schema.subjects.departmentId, student[0].departmentId),
          eq(schema.subjects.semester, student[0].semester),
          eq(schema.subjects.isActive, true)
        )
      )
      .orderBy(schema.subjects.code);
    return rows.map(mapSubjectRow);
  }

  return [];
}

export async function getSubjectByIdFromPg(subjectId: string): Promise<Subject | null> {
  const pg = getDb();
  const rows = await pg
    .select()
    .from(schema.subjects)
    .where(and(eq(schema.subjects.id, subjectId), eq(schema.subjects.isActive, true)))
    .limit(1);

  if (rows.length === 0) return null;
  return mapSubjectRow(rows[0]);
}
