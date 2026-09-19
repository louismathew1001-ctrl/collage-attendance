import { getDb } from '../connection.ts';
import * as schema from '../schema.ts';
import { eq, and, inArray } from 'drizzle-orm';
import { ClassSection, ClassTeacherAssignment, User } from '../../../src/types.ts';

export function mapClassRow(row: typeof schema.classes.$inferSelect): ClassSection {
  return {
    id: row.id,
    name: row.name,
    departmentId: row.departmentId,
    semester: row.semester,
    year: row.year,
    yearLabel: row.yearLabel,
    section: row.section,
    academicYear: row.academicYear,
  };
}

/**
 * Retrieves classes according to user role:
 * - ADMIN: all active classes (or filtered by departmentId)
 * - HOD: active classes in their department
 * - TEACHER: classes assigned to this teacher in faculty_assignments
 * - STUDENT: the student's assigned class
 */
export async function getClassesFromPg(user: User, departmentId?: string): Promise<ClassSection[]> {
  const pg = getDb();

  if (user.role === 'ADMIN') {
    if (departmentId) {
      const rows = await pg
        .select()
        .from(schema.classes)
        .where(
          and(
            eq(schema.classes.departmentId, departmentId),
            eq(schema.classes.isActive, true)
          )
        )
        .orderBy(schema.classes.name);
      return rows.map(mapClassRow);
    }
    const rows = await pg
      .select()
      .from(schema.classes)
      .where(eq(schema.classes.isActive, true))
      .orderBy(schema.classes.name);
    return rows.map(mapClassRow);
  }

  if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD' && user.departmentId) {
      const rows = await pg
        .select()
        .from(schema.classes)
        .where(
          and(
            eq(schema.classes.departmentId, user.departmentId),
            eq(schema.classes.isActive, true)
          )
        )
        .orderBy(schema.classes.name);
      return rows.map(mapClassRow);
    }

    // TEACHER: only assigned classes
    if (user.facultyId) {
      const assignments = await pg
        .select({ classId: schema.facultyAssignments.classId })
        .from(schema.facultyAssignments)
        .where(
          and(
            eq(schema.facultyAssignments.facultyId, user.facultyId),
            eq(schema.facultyAssignments.isActive, true)
          )
        );

      const assignedClassIds = Array.from(new Set(assignments.map((a) => a.classId)));
      if (assignedClassIds.length === 0) return [];

      const rows = await pg
        .select()
        .from(schema.classes)
        .where(
          and(
            inArray(schema.classes.id, assignedClassIds),
            eq(schema.classes.isActive, true)
          )
        )
        .orderBy(schema.classes.name);
      return rows.map(mapClassRow);
    }
  }

  if (user.role === 'STUDENT' && user.studentId) {
    const student = await pg
      .select({ classId: schema.students.classId })
      .from(schema.students)
      .where(eq(schema.students.id, user.studentId))
      .limit(1);

    if (student.length === 0) return [];
    const rows = await pg
      .select()
      .from(schema.classes)
      .where(
        and(
          eq(schema.classes.id, student[0].classId),
          eq(schema.classes.isActive, true)
        )
      );
    return rows.map(mapClassRow);
  }

  return [];
}

export async function getClassByIdFromPg(classId: string): Promise<ClassSection | null> {
  const pg = getDb();
  const rows = await pg
    .select()
    .from(schema.classes)
    .where(and(eq(schema.classes.id, classId), eq(schema.classes.isActive, true)))
    .limit(1);

  if (rows.length === 0) return null;
  return mapClassRow(rows[0]);
}

/**
 * Retrieves active or historical Class Teacher assignments, joining with faculty
 * to include faculty_name.
 */
export async function getClassTeachersFromPg(
  departmentId?: string,
  academicYear?: number
): Promise<ClassTeacherAssignment[]> {
  const pg = getDb();
  const conditions = [eq(schema.classTeacherAssignments.isActive, true)];

  if (departmentId) {
    conditions.push(eq(schema.classTeacherAssignments.departmentId, departmentId));
  }
  if (academicYear) {
    conditions.push(eq(schema.classTeacherAssignments.academicYear, Number(academicYear)));
  }

  const rows = await pg
    .select({
      id: schema.classTeacherAssignments.id,
      faculty_id: schema.classTeacherAssignments.facultyId,
      department_id: schema.classTeacherAssignments.departmentId,
      academic_year: schema.classTeacherAssignments.academicYear,
      academic_session: schema.classTeacherAssignments.academicSession,
      is_active: schema.classTeacherAssignments.isActive,
      faculty_name: schema.faculty.name,
    })
    .from(schema.classTeacherAssignments)
    .leftJoin(
      schema.faculty,
      eq(schema.classTeacherAssignments.facultyId, schema.faculty.id)
    )
    .where(and(...conditions));

  return rows.map((r) => ({
    id: r.id,
    faculty_id: r.faculty_id,
    faculty_name: r.faculty_name || 'Faculty Member',
    department_id: r.department_id,
    academic_year: r.academic_year,
    academic_session: r.academic_session,
    is_active: r.is_active,
  }));
}

/**
 * Look up the single active Class Teacher for a given Department and Academic Year.
 */
export async function getActiveClassTeacherFromPg(
  departmentId: string,
  academicYear: number
): Promise<ClassTeacherAssignment | null> {
  const list = await getClassTeachersFromPg(departmentId, academicYear);
  return list.length > 0 ? list[0] : null;
}

export const getClassTeacherFromPg = getActiveClassTeacherFromPg;
