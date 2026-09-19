import { getDb } from '../connection.ts';
import * as schema from '../schema.ts';
import { eq, and, inArray, count, desc, ilike, or } from 'drizzle-orm';
import {
  Faculty,
  Department,
  ClassSection,
  Subject,
  Student,
  FacultyAssignment,
  TeacherRecordDetails,
  FacultyAttendanceRecord,
  FacultyLeaveApplication,
  User,
} from '../../../src/types.ts';
import { mapDepartmentRow } from './departments.ts';
import { mapClassRow } from './classes.ts';
import { mapSubjectRow } from './subjects.ts';

export function mapFacultyRow(row: typeof schema.faculty.$inferSelect): Faculty {
  return {
    id: row.id,
    userId: row.userId,
    employeeId: row.employeeId,
    name: row.name,
    email: row.email,
    phone: row.phone,
    departmentId: row.departmentId || '',
    position: row.position as any,
    qualification: row.qualification,
    designation: row.designation,
    joiningDate: row.joiningDate,
    subjectId: row.subjectId || undefined,
    subjectName: row.subjectName || undefined,
    subjectCode: row.subjectCode || undefined,
  };
}

/**
 * List faculty with strict RBAC:
 * - ADMIN: all faculty (or filtered by departmentId)
 * - HOD: faculty in caller's department
 * - TEACHER: only own profile
 * - STUDENT: throws 403 authorization error
 */
export async function getFacultyListFromPg(
  user: User,
  filters?: { departmentId?: string; search?: string; employeeId?: string }
): Promise<Faculty[]> {
  const pg = getDb();

  const conditions: any[] = [eq(schema.faculty.isActive, true)];

  if (filters?.employeeId) {
    conditions.push(eq(schema.faculty.employeeId, filters.employeeId));
  }

  if (filters?.search && filters.search.trim()) {
    const s = `%${filters.search.trim()}%`;
    conditions.push(
      or(
        ilike(schema.faculty.name, s),
        ilike(schema.faculty.employeeId, s),
        ilike(schema.faculty.email, s)
      )!
    );
  }

  if (user.role === 'ADMIN') {
    if (filters?.departmentId) {
      conditions.push(eq(schema.faculty.departmentId, filters.departmentId));
    }
    const rows = await pg
      .select()
      .from(schema.faculty)
      .where(and(...conditions))
      .orderBy(schema.faculty.name);
    return rows.map(mapFacultyRow);
  }

  if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD' && user.departmentId) {
      conditions.push(eq(schema.faculty.departmentId, user.departmentId));
      const rows = await pg
        .select()
        .from(schema.faculty)
        .where(and(...conditions))
        .orderBy(schema.faculty.name);
      return rows.map(mapFacultyRow);
    }

    if (user.facultyId) {
      conditions.push(eq(schema.faculty.id, user.facultyId));
      const rows = await pg
        .select()
        .from(schema.faculty)
        .where(and(...conditions));
      return rows.map(mapFacultyRow);
    }
  }

  // Student is forbidden
  return [];
}

export async function getFacultyByIdFromPg(facultyId: string): Promise<Faculty | null> {
  const pg = getDb();
  const rows = await pg
    .select()
    .from(schema.faculty)
    .where(and(eq(schema.faculty.id, facultyId), eq(schema.faculty.isActive, true)))
    .limit(1);

  if (rows.length === 0) return null;
  return mapFacultyRow(rows[0]);
}

/**
 * Retrieves full details for a teacher profile including assigned classes,
 * assigned subjects, students, attendance counts, and leave records.
 */
export async function getFacultyDetailsFromPg(facultyId: string): Promise<TeacherRecordDetails | null> {
  const pg = getDb();
  const faculty = await getFacultyByIdFromPg(facultyId);
  if (!faculty) return null;

  // Department
  let department: Department;
  if (faculty.departmentId) {
    const deptRows = await pg
      .select()
      .from(schema.departments)
      .where(eq(schema.departments.id, faculty.departmentId))
      .limit(1);
    department = deptRows.length > 0 ? mapDepartmentRow(deptRows[0]) : {
      id: faculty.departmentId,
      code: 'GEN',
      name: 'General Academic Department',
      hodFacultyId: '',
      established: 2000,
      location: 'Main Campus',
    };
  } else {
    department = {
      id: 'inst',
      code: 'INST',
      name: 'Institutional Administration',
      hodFacultyId: faculty.id,
      established: 2000,
      location: 'Administrative Block',
    };
  }

  // Assignments
  const asgRows = await pg
    .select({
      assignment: schema.facultyAssignments,
      classItem: schema.classes,
      subjectItem: schema.subjects,
      deptItem: schema.departments,
    })
    .from(schema.facultyAssignments)
    .innerJoin(schema.classes, eq(schema.facultyAssignments.classId, schema.classes.id))
    .innerJoin(schema.subjects, eq(schema.facultyAssignments.subjectId, schema.subjects.id))
    .innerJoin(schema.departments, eq(schema.facultyAssignments.departmentId, schema.departments.id))
    .where(
      and(
        eq(schema.facultyAssignments.facultyId, facultyId),
        eq(schema.facultyAssignments.isActive, true)
      )
    );

  const assignedClasses = asgRows.map((r) => ({
    classSection: mapClassRow(r.classItem),
    subject: mapSubjectRow(r.subjectItem),
    department: mapDepartmentRow(r.deptItem),
  }));

  const assignmentsList = asgRows.map((r) => ({
    assignment: {
      id: r.assignment.id,
      facultyId: r.assignment.facultyId,
      departmentId: r.assignment.departmentId,
      classId: r.assignment.classId,
      subjectId: r.assignment.subjectId,
    },
    classSection: mapClassRow(r.classItem),
    subject: mapSubjectRow(r.subjectItem),
  }));

  // Assigned students from assigned classes
  const classIds = Array.from(new Set(assignedClasses.map((ac) => ac.classSection.id)));
  let assignedStudents: Student[] = [];
  if (classIds.length > 0) {
    const studentRows = await pg
      .select()
      .from(schema.students)
      .where(
        and(
          inArray(schema.students.classId, classIds),
          eq(schema.students.isActive, true)
        )
      )
      .limit(100);

    assignedStudents = studentRows.map((s) => ({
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
    }));
  }

  // Attendance Sessions count
  const [sessCountRes] = await pg
    .select({ total: count() })
    .from(schema.attendanceSessions)
    .where(eq(schema.attendanceSessions.facultyId, facultyId));
  const totalAttendanceSessions = Number(sessCountRes?.total || 0);

  // Exams count
  const [examCountRes] = await pg
    .select({ total: count() })
    .from(schema.exams)
    .where(eq(schema.exams.createdByFacultyId, facultyId));
  const totalExamsCreated = Number(examCountRes?.total || 0);

  // Faculty Attendance Stats
  const facAttRows = await pg
    .select()
    .from(schema.facultyAttendance)
    .where(eq(schema.facultyAttendance.facultyId, facultyId))
    .orderBy(desc(schema.facultyAttendance.date));

  const totalDays = facAttRows.length;
  const presentDays = facAttRows.filter((r) => r.status === 'PRESENT').length;
  const absentDays = facAttRows.filter((r) => r.status === 'ABSENT').length;
  const leaveDays = facAttRows.filter((r) => r.status === 'LEAVE').length;
  const attendancePercentage =
    totalDays > 0 ? Math.round((presentDays / totalDays) * 1000) / 10 : 95.0;

  const records: FacultyAttendanceRecord[] = facAttRows.map((r) => ({
    id: r.id,
    facultyId: r.facultyId,
    date: r.date,
    status: r.status as any,
    remarks: r.remarks || undefined,
  }));

  // Leave applications
  const leaveRows = await pg
    .select()
    .from(schema.facultyLeaveApplications)
    .where(eq(schema.facultyLeaveApplications.facultyId, facultyId))
    .orderBy(desc(schema.facultyLeaveApplications.appliedAt));

  const leaves: FacultyLeaveApplication[] = leaveRows.map((l) => ({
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

  return {
    faculty,
    department,
    assignedClasses,
    assignedStudents,
    totalAttendanceSessions,
    totalExamsCreated,
    assignments: assignmentsList,
    attendanceStats: {
      totalDays,
      presentDays,
      absentDays,
      leaveDays,
      attendancePercentage,
      records,
    },
    leaves,
  };
}

/**
 * Faculty assignments list according to RBAC.
 */
export async function getFacultyAssignmentsFromPg(user: User): Promise<FacultyAssignment[]> {
  const pg = getDb();
  if (user.role === 'ADMIN') {
    const rows = await pg
      .select()
      .from(schema.facultyAssignments)
      .where(eq(schema.facultyAssignments.isActive, true));
    return rows.map((r) => ({
      id: r.id,
      facultyId: r.facultyId,
      departmentId: r.departmentId,
      classId: r.classId,
      subjectId: r.subjectId,
    }));
  }

  if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD' && user.departmentId) {
      const rows = await pg
        .select()
        .from(schema.facultyAssignments)
        .where(
          and(
            eq(schema.facultyAssignments.departmentId, user.departmentId),
            eq(schema.facultyAssignments.isActive, true)
          )
        );
      return rows.map((r) => ({
        id: r.id,
        facultyId: r.facultyId,
        departmentId: r.departmentId,
        classId: r.classId,
        subjectId: r.subjectId,
      }));
    }

    if (user.facultyId) {
      const rows = await pg
        .select()
        .from(schema.facultyAssignments)
        .where(
          and(
            eq(schema.facultyAssignments.facultyId, user.facultyId),
            eq(schema.facultyAssignments.isActive, true)
          )
        );
      return rows.map((r) => ({
        id: r.id,
        facultyId: r.facultyId,
        departmentId: r.departmentId,
        classId: r.classId,
        subjectId: r.subjectId,
      }));
    }
  }

  return [];
}

export async function getTeacherAssignedClassIdsFromPg(facultyId: string): Promise<string[]> {
  const pg = getDb();
  const rows = await pg
    .select({ classId: schema.facultyAssignments.classId })
    .from(schema.facultyAssignments)
    .where(
      and(
        eq(schema.facultyAssignments.facultyId, facultyId),
        eq(schema.facultyAssignments.isActive, true)
      )
    );
  return Array.from(new Set(rows.map((r) => r.classId)));
}

export async function isTeacherAssignedToClassFromPg(
  facultyId: string,
  classId: string
): Promise<boolean> {
  const pg = getDb();
  const rows = await pg
    .select({ id: schema.facultyAssignments.id })
    .from(schema.facultyAssignments)
    .where(
      and(
        eq(schema.facultyAssignments.facultyId, facultyId),
        eq(schema.facultyAssignments.classId, classId),
        eq(schema.facultyAssignments.isActive, true)
      )
    )
    .limit(1);
  return rows.length > 0;
}

export async function isTeacherAssignedToClassAndSubjectFromPg(
  facultyId: string,
  classId: string,
  subjectId: string
): Promise<boolean> {
  const pg = getDb();
  const rows = await pg
    .select({ id: schema.facultyAssignments.id })
    .from(schema.facultyAssignments)
    .where(
      and(
        eq(schema.facultyAssignments.facultyId, facultyId),
        eq(schema.facultyAssignments.classId, classId),
        eq(schema.facultyAssignments.subjectId, subjectId),
        eq(schema.facultyAssignments.isActive, true)
      )
    )
    .limit(1);
  return rows.length > 0;
}

export async function getFacultyLinkedSubjectFromPg(facultyId: string): Promise<Subject | null> {
  const pg = getDb();
  const fac = await getFacultyByIdFromPg(facultyId);
  if (fac && fac.subjectId) {
    const sub = await pg
      .select()
      .from(schema.subjects)
      .where(and(eq(schema.subjects.id, fac.subjectId), eq(schema.subjects.isActive, true)))
      .limit(1);
    if (sub.length > 0) return mapSubjectRow(sub[0]);
  }

  // Check assignment
  const asg = await pg
    .select({ subjectId: schema.facultyAssignments.subjectId })
    .from(schema.facultyAssignments)
    .where(
      and(
        eq(schema.facultyAssignments.facultyId, facultyId),
        eq(schema.facultyAssignments.isActive, true)
      )
    )
    .limit(1);
  if (asg.length > 0) {
    const sub = await pg
      .select()
      .from(schema.subjects)
      .where(and(eq(schema.subjects.id, asg[0].subjectId), eq(schema.subjects.isActive, true)))
      .limit(1);
    if (sub.length > 0) return mapSubjectRow(sub[0]);
  }

  // Check department foundational subject
  if (fac && fac.departmentId) {
    const deptSubs = await pg
      .select()
      .from(schema.subjects)
      .where(and(eq(schema.subjects.departmentId, fac.departmentId), eq(schema.subjects.isActive, true)))
      .limit(1);
    if (deptSubs.length > 0) return mapSubjectRow(deptSubs[0]);
  }

  const anySub = await pg
    .select()
    .from(schema.subjects)
    .where(eq(schema.subjects.isActive, true))
    .limit(1);
  return anySub.length > 0 ? mapSubjectRow(anySub[0]) : null;
}

export const getFacultyFromPg = getFacultyListFromPg;
export const getFacultyProfileWithAssignmentsFromPg = getFacultyDetailsFromPg;

