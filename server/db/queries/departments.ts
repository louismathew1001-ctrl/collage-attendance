import { getDb } from '../connection.ts';
import * as schema from '../schema.ts';
import { eq, and, count, sql } from 'drizzle-orm';
import { Department, DepartmentOverviewStats, CollegeOverviewStats, Faculty, User } from '../../../src/types.ts';

/**
 * Maps a PostgreSQL departments row to the frontend Department DTO.
 */
export function mapDepartmentRow(row: typeof schema.departments.$inferSelect): Department {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    type: (row.type as any) || 'ACADEMIC',
    hodFacultyId: row.hodFacultyId || '',
    established: row.established,
    location: row.location,
  };
}

/**
 * List all active departments without role restriction (e.g. for attendance department selection)
 */
export async function getAllActiveDepartmentsFromPg(): Promise<Department[]> {
  const pg = getDb();
  const rows = await pg
    .select()
    .from(schema.departments)
    .where(eq(schema.departments.isActive, true))
    .orderBy(schema.departments.code);
  return rows.map(mapDepartmentRow);
}

/**
 * List departments according to caller's RBAC role:
 * - ADMIN (Principal): all departments
 * - FACULTY / STUDENT: strictly their own department
 */
export async function getDepartmentsFromPg(user: User): Promise<Department[]> {
  const pg = getDb();
  if (user.role === 'ADMIN') {
    const rows = await pg
      .select()
      .from(schema.departments)
      .where(eq(schema.departments.isActive, true))
      .orderBy(schema.departments.code);
    return rows.map(mapDepartmentRow);
  }

  if (user.departmentId) {
    const rows = await pg
      .select()
      .from(schema.departments)
      .where(
        and(
          eq(schema.departments.id, user.departmentId),
          eq(schema.departments.isActive, true)
        )
      );
    return rows.map(mapDepartmentRow);
  }

  return [];
}

/**
 * Get department by ID from PostgreSQL.
 */
export async function getDepartmentByIdFromPg(deptId: string): Promise<Department | null> {
  const pg = getDb();
  const rows = await pg
    .select()
    .from(schema.departments)
    .where(and(eq(schema.departments.id, deptId), eq(schema.departments.isActive, true)))
    .limit(1);

  if (rows.length === 0) return null;
  return mapDepartmentRow(rows[0]);
}

/**
 * Retrieves the active HOD for a given department:
 * Verifies faculty.position = 'HOD' and faculty.department_id = deptId.
 */
export async function getDepartmentHodFromPg(departmentId: string): Promise<Faculty | null> {
  const pg = getDb();
  const rows = await pg
    .select()
    .from(schema.faculty)
    .where(
      and(
        eq(schema.faculty.departmentId, departmentId),
        eq(schema.faculty.position, 'HOD'),
        eq(schema.faculty.isActive, true)
      )
    )
    .limit(1);

  if (rows.length === 0) return null;
  const f = rows[0];
  return {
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
    subjectName: f.subjectName || undefined,
    subjectCode: f.subjectCode || undefined,
  };
}

/**
 * Comprehensive HOD department overview stats aggregated in SQL.
 */
export async function getDepartmentOverviewStatsFromPg(departmentId: string): Promise<DepartmentOverviewStats | null> {
  const dept = await getDepartmentByIdFromPg(departmentId);
  if (!dept) return null;

  const pg = getDb();
  const hod = await getDepartmentHodFromPg(departmentId);

  // 1. Total teachers (excluding Principal)
  const [teacherCountRes] = await pg
    .select({ total: count() })
    .from(schema.faculty)
    .where(
      and(
        eq(schema.faculty.departmentId, departmentId),
        eq(schema.faculty.position, 'TEACHER'),
        eq(schema.faculty.isActive, true)
      )
    );
  const totalTeachers = Number(teacherCountRes?.total || 0);

  // 2. Total students
  const [studentCountRes] = await pg
    .select({ total: count() })
    .from(schema.students)
    .where(and(eq(schema.students.departmentId, departmentId), eq(schema.students.isActive, true)));
  const totalStudents = Number(studentCountRes?.total || 0);

  // 3. Total classes
  const [classCountRes] = await pg
    .select({ total: count() })
    .from(schema.classes)
    .where(and(eq(schema.classes.departmentId, departmentId), eq(schema.classes.isActive, true)));
  const totalClasses = Number(classCountRes?.total || 0);

  // 4. Total subjects
  const [subjectCountRes] = await pg
    .select({ total: count() })
    .from(schema.subjects)
    .where(and(eq(schema.subjects.departmentId, departmentId), eq(schema.subjects.isActive, true)));
  const totalSubjects = Number(subjectCountRes?.total || 0);

  // 5. Average student attendance percentage
  const [attStatsRes] = await pg
    .select({
      total: count(schema.attendanceRecords.id),
      present: sql<number>`count(case when ${schema.attendanceRecords.status} = 'PRESENT' then 1 end)`,
    })
    .from(schema.attendanceRecords)
    .innerJoin(
      schema.attendanceSessions,
      eq(schema.attendanceRecords.attendanceSessionId, schema.attendanceSessions.id)
    )
    .where(eq(schema.attendanceSessions.departmentId, departmentId));

  const totalAtt = Number(attStatsRes?.total || 0);
  const presentAtt = Number(attStatsRes?.present || 0);
  const averageStudentAttendancePercentage =
    totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 1000) / 10 : 85.0;

  // 6. Average faculty attendance percentage
  const [facAttRes] = await pg
    .select({
      total: count(schema.facultyAttendance.id),
      present: sql<number>`count(case when ${schema.facultyAttendance.status} = 'PRESENT' then 1 end)`,
    })
    .from(schema.facultyAttendance)
    .innerJoin(schema.faculty, eq(schema.facultyAttendance.facultyId, schema.faculty.id))
    .where(and(eq(schema.faculty.departmentId, departmentId), eq(schema.faculty.isActive, true)));

  const facTotal = Number(facAttRes?.total || 0);
  const facPresent = Number(facAttRes?.present || 0);
  const averageFacultyAttendancePercentage =
    facTotal > 0 ? Math.round((facPresent / facTotal) * 1000) / 10 : 90.0;

  // 7. Pending leave applications count
  const [leavesRes] = await pg
    .select({ total: count() })
    .from(schema.facultyLeaveApplications)
    .where(
      and(
        eq(schema.facultyLeaveApplications.departmentId, departmentId),
        eq(schema.facultyLeaveApplications.status, 'PENDING')
      )
    );
  const pendingLeaveRequestsCount = Number(leavesRes?.total || 0);

  return {
    department: dept,
    hod,
    totalTeachers,
    totalStudents,
    totalClasses,
    totalSubjects,
    averageStudentAttendancePercentage,
    averageFacultyAttendancePercentage,
    pendingLeaveRequestsCount,
  };
}

/**
 * College-wide overview stats aggregated in SQL for Principal (ADMIN).
 */
export async function getCollegeOverviewStatsFromPg(): Promise<CollegeOverviewStats> {
  const pg = getDb();

  const [deptRes] = await pg
    .select({ total: count() })
    .from(schema.departments)
    .where(eq(schema.departments.isActive, true));

  const [facultyRes] = await pg
    .select({ total: count() })
    .from(schema.faculty)
    .where(eq(schema.faculty.isActive, true));

  const [studentRes] = await pg
    .select({ total: count() })
    .from(schema.students)
    .where(eq(schema.students.isActive, true));

  const [classRes] = await pg
    .select({ total: count() })
    .from(schema.classes)
    .where(eq(schema.classes.isActive, true));

  const [subjectRes] = await pg
    .select({ total: count() })
    .from(schema.subjects)
    .where(eq(schema.subjects.isActive, true));

  const [examRes] = await pg
    .select({ total: count() })
    .from(schema.exams);

  const [attRes] = await pg
    .select({
      total: count(schema.attendanceRecords.id),
      present: sql<number>`count(case when ${schema.attendanceRecords.status} = 'PRESENT' then 1 end)`,
    })
    .from(schema.attendanceRecords);

  const [facAttRes] = await pg
    .select({
      total: count(schema.facultyAttendance.id),
      present: sql<number>`count(case when ${schema.facultyAttendance.status} = 'PRESENT' then 1 end)`,
    })
    .from(schema.facultyAttendance);

  const [leaveRes] = await pg
    .select({ total: count() })
    .from(schema.facultyLeaveApplications)
    .where(eq(schema.facultyLeaveApplications.status, 'PENDING'));

  const totalAtt = Number(attRes?.total || 0);
  const presentAtt = Number(attRes?.present || 0);
  const overallStudentAttendancePercentage =
    totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 1000) / 10 : 85.0;

  const facTotal = Number(facAttRes?.total || 0);
  const facPresent = Number(facAttRes?.present || 0);
  const overallFacultyAttendancePercentage =
    facTotal > 0 ? Math.round((facPresent / facTotal) * 1000) / 10 : 92.0;

  return {
    totalDepartments: Number(deptRes?.total || 0),
    totalFaculty: Number(facultyRes?.total || 0),
    totalStudents: Number(studentRes?.total || 0),
    totalClasses: Number(classRes?.total || 0),
    totalSubjects: Number(subjectRes?.total || 0),
    overallStudentAttendancePercentage,
    overallFacultyAttendancePercentage,
    pendingFacultyLeavesCount: Number(leaveRes?.total || 0),
    totalAssessmentsConducted: Number(examRes?.total || 0),
  };
}
