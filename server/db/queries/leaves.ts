import { getDb } from '../connection.ts';
import * as schema from '../schema.ts';
import { eq, and, desc } from 'drizzle-orm';
import { FacultyLeaveApplication, User, LeaveStatus } from '../../../src/types.ts';

export function mapLeaveRow(
  row: typeof schema.facultyLeaveApplications.$inferSelect
): FacultyLeaveApplication {
  return {
    id: row.id,
    facultyId: row.facultyId,
    departmentId: row.departmentId,
    startDate: row.startDate,
    endDate: row.endDate,
    reason: row.reason,
    status: row.status as LeaveStatus,
    reviewedByFacultyId: row.reviewedByFacultyId || undefined,
    reviewRemarks: row.reviewRemarks || undefined,
    appliedAt: row.appliedAt.toISOString(),
  };
}

/**
 * Retrieves faculty leave applications with strict RBAC:
 * - ADMIN: all leaves
 * - HOD: leaves in their department
 * - TEACHER: only own leave applications
 * - STUDENT: forbidden
 */
export async function getLeavesFromPg(user: User): Promise<FacultyLeaveApplication[]> {
  const pg = getDb();

  if (user.role === 'ADMIN') {
    const rows = await pg
      .select()
      .from(schema.facultyLeaveApplications)
      .orderBy(desc(schema.facultyLeaveApplications.appliedAt));
    return rows.map(mapLeaveRow);
  }

  if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD' && user.departmentId) {
      const rows = await pg
        .select()
        .from(schema.facultyLeaveApplications)
        .where(eq(schema.facultyLeaveApplications.departmentId, user.departmentId))
        .orderBy(desc(schema.facultyLeaveApplications.appliedAt));
      return rows.map(mapLeaveRow);
    }

    if (user.facultyId) {
      const rows = await pg
        .select()
        .from(schema.facultyLeaveApplications)
        .where(eq(schema.facultyLeaveApplications.facultyId, user.facultyId))
        .orderBy(desc(schema.facultyLeaveApplications.appliedAt));
      return rows.map(mapLeaveRow);
    }
  }

  return [];
}

export async function getLeaveByIdFromPg(
  leaveId: string
): Promise<FacultyLeaveApplication | null> {
  const pg = getDb();
  const rows = await pg
    .select()
    .from(schema.facultyLeaveApplications)
    .where(eq(schema.facultyLeaveApplications.id, leaveId))
    .limit(1);

  if (rows.length === 0) return null;
  return mapLeaveRow(rows[0]);
}
