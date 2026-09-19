import { getDb } from '../connection.ts';
import * as schema from '../schema.ts';
import { eq, and, desc } from 'drizzle-orm';
import { FacultyAttendanceRecord, User, FacultyAttendanceStatus } from '../../../src/types.ts';

export interface FacultyAttendanceFilters {
  facultyId?: string;
  date?: string;
  departmentId?: string;
}

export function mapFacultyAttendanceRow(
  row: typeof schema.facultyAttendance.$inferSelect
): FacultyAttendanceRecord {
  return {
    id: row.id,
    facultyId: row.facultyId,
    date: row.date,
    status: row.status as FacultyAttendanceStatus,
    remarks: row.remarks || undefined,
  };
}

/**
 * Retrieves faculty attendance records with strict RBAC enforcement.
 */
export async function getFacultyAttendanceFromPg(
  user: User,
  filters: FacultyAttendanceFilters = {}
): Promise<FacultyAttendanceRecord[]> {
  const pg = getDb();
  const conditions = [];

  if (filters.facultyId) {
    conditions.push(eq(schema.facultyAttendance.facultyId, filters.facultyId));
  }
  if (filters.date) {
    conditions.push(eq(schema.facultyAttendance.date, filters.date));
  }

  if (user.role === 'ADMIN') {
    if (filters.departmentId) {
      const rows = await pg
        .select({ fa: schema.facultyAttendance })
        .from(schema.facultyAttendance)
        .innerJoin(schema.faculty, eq(schema.facultyAttendance.facultyId, schema.faculty.id))
        .where(
          and(
            eq(schema.faculty.departmentId, filters.departmentId),
            ...conditions
          )
        )
        .orderBy(desc(schema.facultyAttendance.date));
      return rows.map((r) => mapFacultyAttendanceRow(r.fa));
    }
    const rows = await pg
      .select()
      .from(schema.facultyAttendance)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(schema.facultyAttendance.date));
    return rows.map(mapFacultyAttendanceRow);
  }

  if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD' && user.departmentId) {
      const rows = await pg
        .select({ fa: schema.facultyAttendance })
        .from(schema.facultyAttendance)
        .innerJoin(schema.faculty, eq(schema.facultyAttendance.facultyId, schema.faculty.id))
        .where(
          and(
            eq(schema.faculty.departmentId, user.departmentId),
            ...conditions
          )
        )
        .orderBy(desc(schema.facultyAttendance.date));
      return rows.map((r) => mapFacultyAttendanceRow(r.fa));
    }

    if (user.facultyId) {
      const rows = await pg
        .select()
        .from(schema.facultyAttendance)
        .where(
          and(
            eq(schema.facultyAttendance.facultyId, user.facultyId),
            ...conditions
          )
        )
        .orderBy(desc(schema.facultyAttendance.date));
      return rows.map(mapFacultyAttendanceRow);
    }
  }

  // Student is forbidden
  return [];
}
