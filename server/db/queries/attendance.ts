import { getDb } from '../connection.ts';
import * as schema from '../schema.ts';
import { eq, and, inArray, desc } from 'drizzle-orm';
import {
  AttendanceRecord,
  AttendanceSession,
  AttendanceTrendPoint,
  User,
  AttendanceStatus,
} from '../../../src/types.ts';
import { getTeacherAssignedClassIdsFromPg } from './faculty.ts';

export function mapAttendanceSessionRow(row: typeof schema.attendanceSessions.$inferSelect, deptCode = '', deptName = '', subjectName = '', subjectCode = '', facultyName = ''): AttendanceSession {
  const yr = row.academicYear;
  const yearLabel = yr === 1 ? '1st Year' : yr === 2 ? '2nd Year' : yr === 3 ? '3rd Year' : `${yr}th Year`;

  return {
    id: row.id,
    faculty_id: row.facultyId,
    faculty_name: facultyName || row.createdBy,
    department_id: row.departmentId,
    department_code: deptCode,
    department_name: deptName,
    academic_year: row.academicYear,
    academic_year_label: yearLabel,
    class_id: row.classId || undefined,
    subject_id: row.subjectId,
    subject_name: subjectName,
    subject_code: subjectCode,
    date: row.attendanceDate,
    time: row.attendanceTime,
    timeSlot: row.timeSlot || undefined,
    total_students: row.totalStudents,
    present_count: row.presentCount,
    absent_count: row.absentCount,
    late_count: row.lateCount,
    excused_count: row.excusedCount,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
    created_by: row.createdBy,
    last_modified_by: row.lastModifiedBy || undefined,
    last_modified_at: row.lastModifiedAt || undefined,
  };
}

export interface AttendanceRecordFilters {
  classId?: string;
  subjectId?: string;
  date?: string;
  studentId?: string;
  departmentId?: string;
}

/**
 * Retrieves attendance records joined with sessions, students, and faculty.
 * Strictly scopes by RBAC.
 */
export async function getAttendanceRecordsFromPg(
  user: User,
  filters: AttendanceRecordFilters = {}
): Promise<AttendanceRecord[]> {
  const pg = getDb();
  const sessionConditions = [];
  const recordConditions = [];

  // Filters
  if (filters.subjectId) {
    sessionConditions.push(eq(schema.attendanceSessions.subjectId, filters.subjectId));
  }
  if (filters.date) {
    sessionConditions.push(eq(schema.attendanceSessions.attendanceDate, filters.date));
  }
  if (filters.classId) {
    sessionConditions.push(eq(schema.attendanceSessions.classId, filters.classId));
  }
  if (filters.departmentId) {
    sessionConditions.push(eq(schema.attendanceSessions.departmentId, filters.departmentId));
  }
  if (filters.studentId) {
    recordConditions.push(eq(schema.attendanceRecords.studentId, filters.studentId));
  }

  // RBAC Scoping
  if (user.role === 'ADMIN') {
    // Principal can view all
  } else if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD') {
      if (!user.departmentId) return [];
      sessionConditions.push(eq(schema.attendanceSessions.departmentId, user.departmentId));
    } else {
      // TEACHER: only assigned classes or sessions conducted by this faculty
      if (!user.facultyId) return [];
      const assignedClassIds = await getTeacherAssignedClassIdsFromPg(user.facultyId);
      if (assignedClassIds.length > 0) {
        sessionConditions.push(
          inArray(schema.attendanceSessions.classId, assignedClassIds)
        );
      } else {
        sessionConditions.push(eq(schema.attendanceSessions.facultyId, user.facultyId));
      }
    }
  } else if (user.role === 'STUDENT') {
    const studentId = user.studentId;
    if (!studentId) return [];
    recordConditions.push(eq(schema.attendanceRecords.studentId, studentId));
  } else {
    return [];
  }

  let query = pg
    .select({
      rec: schema.attendanceRecords,
      session: schema.attendanceSessions,
      student: schema.students,
      faculty: schema.faculty,
    })
    .from(schema.attendanceRecords)
    .innerJoin(
      schema.attendanceSessions,
      eq(schema.attendanceRecords.attendanceSessionId, schema.attendanceSessions.id)
    )
    .innerJoin(schema.students, eq(schema.attendanceRecords.studentId, schema.students.id))
    .leftJoin(schema.faculty, eq(schema.attendanceSessions.facultyId, schema.faculty.id));

  const allConditions = [...sessionConditions, ...recordConditions];
  const rows = allConditions.length > 0
    ? await query.where(and(...allConditions)).orderBy(desc(schema.attendanceSessions.attendanceDate)).limit(500)
    : await query.orderBy(desc(schema.attendanceSessions.attendanceDate)).limit(500);

  return rows.map((r) => ({
    id: r.rec.id,
    attendanceSessionId: r.session.id,
    sessionId: r.session.id,
    date: r.session.attendanceDate,
    time: r.session.attendanceTime,
    subjectId: r.session.subjectId,
    classId: r.session.classId || r.student.classId,
    departmentId: r.session.departmentId,
    academicYear: r.session.academicYear,
    studentId: r.student.id,
    studentName: r.student.name,
    studentRegNo: r.student.registerNumber,
    status: r.rec.status as AttendanceStatus,
    markedByFacultyId: r.session.facultyId,
    markedByFacultyName: r.faculty?.name || r.session.createdBy,
    markedAt: r.rec.markedAt.toISOString(),
    timeSlot: r.session.timeSlot || undefined,
    remarks: r.rec.remarks || undefined,
  }));
}

export interface AttendanceSessionFilters {
  departmentId?: string;
  academicYear?: number;
  subjectId?: string;
  date?: string;
  facultyId?: string;
}

/**
 * Retrieves attendance sessions joined with department and subject details.
 */
export async function getAttendanceSessionsFromPg(
  user: User,
  filters: AttendanceSessionFilters = {}
): Promise<AttendanceSession[]> {
  const pg = getDb();
  const conditions = [];

  if (filters.departmentId) {
    conditions.push(eq(schema.attendanceSessions.departmentId, filters.departmentId));
  }
  if (filters.academicYear) {
    conditions.push(eq(schema.attendanceSessions.academicYear, Number(filters.academicYear)));
  }
  if (filters.subjectId) {
    conditions.push(eq(schema.attendanceSessions.subjectId, filters.subjectId));
  }
  if (filters.date) {
    conditions.push(eq(schema.attendanceSessions.attendanceDate, filters.date));
  }
  if (filters.facultyId) {
    conditions.push(eq(schema.attendanceSessions.facultyId, filters.facultyId));
  }

  // RBAC
  if (user.role === 'ADMIN') {
    // Principal can view all sessions
  } else if (user.role === 'FACULTY') {
    if (user.facultyPosition === 'HOD' && user.departmentId) {
      conditions.push(eq(schema.attendanceSessions.departmentId, user.departmentId));
    } else if (user.departmentId) {
      conditions.push(eq(schema.attendanceSessions.departmentId, user.departmentId));
    }
  } else if (user.role === 'STUDENT' && user.departmentId) {
    conditions.push(eq(schema.attendanceSessions.departmentId, user.departmentId));
  }

  const rows = await pg
    .select({
      session: schema.attendanceSessions,
      dept: schema.departments,
      sub: schema.subjects,
      fac: schema.faculty,
    })
    .from(schema.attendanceSessions)
    .innerJoin(schema.departments, eq(schema.attendanceSessions.departmentId, schema.departments.id))
    .innerJoin(schema.subjects, eq(schema.attendanceSessions.subjectId, schema.subjects.id))
    .leftJoin(schema.faculty, eq(schema.attendanceSessions.facultyId, schema.faculty.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(schema.attendanceSessions.createdAt));

  return rows.map((r) =>
    mapAttendanceSessionRow(
      r.session,
      r.dept.code,
      r.dept.name,
      r.sub.name,
      r.sub.code,
      r.fac?.name || r.session.createdBy
    )
  );
}

/**
 * Retrieves a single attendance session and its complete student attendance records.
 */
export async function getAttendanceSessionByIdFromPg(
  sessionId: string
): Promise<{ session: AttendanceSession; records: AttendanceRecord[] } | null> {
  const pg = getDb();

  const sessionRows = await pg
    .select({
      session: schema.attendanceSessions,
      dept: schema.departments,
      sub: schema.subjects,
      fac: schema.faculty,
    })
    .from(schema.attendanceSessions)
    .innerJoin(schema.departments, eq(schema.attendanceSessions.departmentId, schema.departments.id))
    .innerJoin(schema.subjects, eq(schema.attendanceSessions.subjectId, schema.subjects.id))
    .leftJoin(schema.faculty, eq(schema.attendanceSessions.facultyId, schema.faculty.id))
    .where(eq(schema.attendanceSessions.id, sessionId))
    .limit(1);

  if (sessionRows.length === 0) return null;
  const s = sessionRows[0];
  const session = mapAttendanceSessionRow(
    s.session,
    s.dept.code,
    s.dept.name,
    s.sub.name,
    s.sub.code,
    s.fac?.name || s.session.createdBy
  );

  // Fetch individual student records
  const recRows = await pg
    .select({
      rec: schema.attendanceRecords,
      student: schema.students,
    })
    .from(schema.attendanceRecords)
    .innerJoin(schema.students, eq(schema.attendanceRecords.studentId, schema.students.id))
    .where(eq(schema.attendanceRecords.attendanceSessionId, sessionId))
    .orderBy(schema.students.registerNumber);

  const records: AttendanceRecord[] = recRows.map((r) => ({
    id: r.rec.id,
    attendanceSessionId: sessionId,
    sessionId,
    date: session.date,
    time: session.time,
    subjectId: session.subject_id,
    classId: session.class_id || r.student.classId,
    departmentId: session.department_id,
    academicYear: session.academic_year,
    studentId: r.student.id,
    studentName: r.student.name,
    studentRegNo: r.student.registerNumber,
    status: r.rec.status as AttendanceStatus,
    markedByFacultyId: session.faculty_id,
    markedByFacultyName: session.faculty_name,
    markedAt: r.rec.markedAt.toISOString(),
    timeSlot: session.timeSlot,
    remarks: r.rec.remarks || undefined,
  }));

  return { session, records };
}

/**
 * Calculates dynamic attendance summary for a student.
 */
export async function getStudentAttendanceSummaryFromPg(studentId: string): Promise<{
  totalClasses: number;
  attended: number;
  absent: number;
  late: number;
  excused: number;
  percentage: number;
  subjects: {
    subjectId: string;
    subjectCode: string;
    subjectName: string;
    total: number;
    attended: number;
    absent: number;
    percentage: number;
  }[];
}> {
  const pg = getDb();

  const rows = await pg
    .select({
      rec: schema.attendanceRecords,
      sub: schema.subjects,
    })
    .from(schema.attendanceRecords)
    .innerJoin(
      schema.attendanceSessions,
      eq(schema.attendanceRecords.attendanceSessionId, schema.attendanceSessions.id)
    )
    .innerJoin(schema.subjects, eq(schema.attendanceSessions.subjectId, schema.subjects.id))
    .where(eq(schema.attendanceRecords.studentId, studentId));

  const totalClasses = rows.length;
  const attended = rows.filter((r) => r.rec.status === 'PRESENT' || r.rec.status === 'LATE').length;
  const absent = rows.filter((r) => r.rec.status === 'ABSENT').length;
  const late = rows.filter((r) => r.rec.status === 'LATE').length;
  const excused = rows.filter((r) => r.rec.status === 'EXCUSED').length;
  const percentage = totalClasses > 0 ? Math.round((attended / totalClasses) * 1000) / 10 : 88.0;

  const subjectMap = new Map<string, { code: string; name: string; total: number; attended: number; absent: number }>();
  for (const r of rows) {
    const sId = r.sub.id;
    if (!subjectMap.has(sId)) {
      subjectMap.set(sId, { code: r.sub.code, name: r.sub.name, total: 0, attended: 0, absent: 0 });
    }
    const item = subjectMap.get(sId)!;
    item.total += 1;
    if (r.rec.status === 'PRESENT' || r.rec.status === 'LATE') item.attended += 1;
    if (r.rec.status === 'ABSENT') item.absent += 1;
  }

  const subjects = Array.from(subjectMap.entries()).map(([subId, stats]) => ({
    subjectId: subId,
    subjectCode: stats.code,
    subjectName: stats.name,
    total: stats.total,
    attended: stats.attended,
    absent: stats.absent,
    percentage: stats.total > 0 ? Math.round((stats.attended / stats.total) * 1000) / 10 : 90.0,
  }));

  return { totalClasses, attended, absent, late, excused, percentage, subjects };
}

/**
 * Returns attendance entries for a student for a specific month (YYYY-MM).
 */
export async function getStudentAttendanceCalendarFromPg(
  studentId: string,
  year: number,
  month: number
): Promise<{
  date: string;
  records: {
    sessionId: string;
    subjectId: string;
    subjectName: string;
    subjectCode: string;
    teacherName: string;
    timeSlot?: string;
    status: AttendanceStatus;
    remarks?: string;
  }[];
}[]> {
  const pg = getDb();
  const monthStr = month < 10 ? `0${month}` : `${month}`;
  const datePrefix = `${year}-${monthStr}`;

  const rows = await pg
    .select({
      rec: schema.attendanceRecords,
      session: schema.attendanceSessions,
      sub: schema.subjects,
      fac: schema.faculty,
    })
    .from(schema.attendanceRecords)
    .innerJoin(
      schema.attendanceSessions,
      eq(schema.attendanceRecords.attendanceSessionId, schema.attendanceSessions.id)
    )
    .innerJoin(schema.subjects, eq(schema.attendanceSessions.subjectId, schema.subjects.id))
    .leftJoin(schema.faculty, eq(schema.attendanceSessions.facultyId, schema.faculty.id))
    .where(eq(schema.attendanceRecords.studentId, studentId))
    .orderBy(schema.attendanceSessions.attendanceDate);

  // Filter in memory or via SQL for this month
  const monthRows = rows.filter((r) => r.session.attendanceDate.startsWith(datePrefix));

  const dayMap = new Map<string, any[]>();
  for (const r of monthRows) {
    const d = r.session.attendanceDate;
    if (!dayMap.has(d)) {
      dayMap.set(d, []);
    }
    dayMap.get(d)!.push({
      sessionId: r.session.id,
      subjectId: r.sub.id,
      subjectName: r.sub.name,
      subjectCode: r.sub.code,
      teacherName: r.fac?.name || r.session.createdBy,
      timeSlot: r.session.timeSlot || undefined,
      status: r.rec.status as AttendanceStatus,
      remarks: r.rec.remarks || undefined,
    });
  }

  return Array.from(dayMap.entries()).map(([date, records]) => ({ date, records }));
}

/**
 * Checks if duplicate attendance session already exists.
 */
export async function checkDuplicateSessionFromPg(
  departmentId: string,
  academicYear: number,
  subjectId: string,
  date: string,
  timeSlot?: string
): Promise<AttendanceSession | null> {
  const pg = getDb();
  const conditions = [
    eq(schema.attendanceSessions.departmentId, departmentId),
    eq(schema.attendanceSessions.academicYear, Number(academicYear)),
    eq(schema.attendanceSessions.subjectId, subjectId),
    eq(schema.attendanceSessions.attendanceDate, date),
  ];

  if (timeSlot) {
    conditions.push(eq(schema.attendanceSessions.timeSlot, timeSlot));
  }

  const rows = await pg
    .select({
      session: schema.attendanceSessions,
      dept: schema.departments,
      sub: schema.subjects,
      fac: schema.faculty,
    })
    .from(schema.attendanceSessions)
    .innerJoin(schema.departments, eq(schema.attendanceSessions.departmentId, schema.departments.id))
    .innerJoin(schema.subjects, eq(schema.attendanceSessions.subjectId, schema.subjects.id))
    .leftJoin(schema.faculty, eq(schema.attendanceSessions.facultyId, schema.faculty.id))
    .where(and(...conditions))
    .limit(1);

  if (rows.length === 0) return null;
  const r = rows[0];
  return mapAttendanceSessionRow(
    r.session,
    r.dept.code,
    r.dept.name,
    r.sub.name,
    r.sub.code,
    r.fac?.name || r.session.createdBy
  );
}

/**
 * Attendance trends by date aggregated from PostgreSQL.
 */
export async function getAttendanceTrendsFromPg(): Promise<AttendanceTrendPoint[]> {
  const pg = getDb();

  // Aggregate student attendance sessions
  const sessions = await pg
    .select()
    .from(schema.attendanceSessions)
    .orderBy(schema.attendanceSessions.attendanceDate);

  const dateMap = new Map<string, { sPresent: number; sTotal: number; fPresent: number; fTotal: number }>();

  for (const s of sessions) {
    const d = s.attendanceDate;
    if (!dateMap.has(d)) {
      dateMap.set(d, { sPresent: 0, sTotal: 0, fPresent: 0, fTotal: 0 });
    }
    const item = dateMap.get(d)!;
    item.sPresent += s.presentCount;
    item.sTotal += s.totalStudents;
  }

  // Aggregate faculty attendance
  const facAtt = await pg.select().from(schema.facultyAttendance);
  for (const fa of facAtt) {
    const d = fa.date;
    if (!dateMap.has(d)) {
      dateMap.set(d, { sPresent: 0, sTotal: 0, fPresent: 0, fTotal: 0 });
    }
    const item = dateMap.get(d)!;
    item.fTotal += 1;
    if (fa.status === 'PRESENT') item.fPresent += 1;
  }

  return Array.from(dateMap.entries()).map(([date, counts]) => {
    const sRate = counts.sTotal > 0 ? Math.round((counts.sPresent / counts.sTotal) * 100) : 85;
    const fRate = counts.fTotal > 0 ? Math.round((counts.fPresent / counts.fTotal) * 100) : 92;
    return {
      date,
      formattedDate: date,
      studentAttendanceRate: sRate,
      studentPresent: counts.sPresent,
      studentTotal: counts.sTotal,
      facultyAttendanceRate: fRate,
      facultyPresent: counts.fPresent,
      facultyTotal: counts.fTotal,
    };
  });
}
