import { getDb } from '../connection.ts';
import * as schema from '../schema.ts';
import { eq, count } from 'drizzle-orm';

/**
 * Reads the minimum attendance percentage threshold from the system_settings table.
 * Authoritative source is PostgreSQL. Falls back to 75 only if setting is missing.
 */
export async function getMinimumAttendancePercentageFromPg(): Promise<number> {
  try {
    const pg = getDb();
    const rows = await pg
      .select({ value: schema.systemSettings.value })
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, 'minimum_attendance_percentage'))
      .limit(1);

    if (rows.length > 0 && rows[0].value) {
      const parsed = parseFloat(rows[0].value);
      if (!isNaN(parsed)) {
        return parsed;
      }
    }
  } catch (err: any) {
    console.error('[DB Queries] Error reading minimum_attendance_percentage from PG:', err.message);
  }
  return 75;
}

/**
 * Reads all system settings from PostgreSQL.
 */
export async function getSystemSettingsFromPg(): Promise<Record<string, string>> {
  try {
    const pg = getDb();
    const rows = await pg.select().from(schema.systemSettings);
    const settings: Record<string, string> = {};
    for (const r of rows) {
      settings[r.key] = r.value;
    }
    return settings;
  } catch (err: any) {
    console.error('[DB Queries] Error reading system_settings from PG:', err.message);
    return { minimum_attendance_percentage: '75' };
  }
}

/**
 * Returns exact row counts across all persistent tables in PostgreSQL.
 */
export async function getDatabaseCountsFromPg(): Promise<{
  departments: number;
  classes: number;
  subjects: number;
  faculty: number;
  students: number;
  users: number;
  attendanceSessions: number;
  attendanceRecords: number;
  facultyAttendance: number;
  exams: number;
  marks: number;
  leaveApplications: number;
  rosterRequests: number;
  notifications: number;
  sessions: number;
}> {
  const pg = getDb();
  const [
    deptRes,
    classRes,
    subRes,
    facRes,
    stuRes,
    userRes,
    attSessRes,
    attRecRes,
    facAttRes,
    examRes,
    markRes,
    leaveRes,
    rosterRes,
    notifRes,
    sessRes,
  ] = await Promise.all([
    pg.select({ count: count() }).from(schema.departments),
    pg.select({ count: count() }).from(schema.classes),
    pg.select({ count: count() }).from(schema.subjects),
    pg.select({ count: count() }).from(schema.faculty),
    pg.select({ count: count() }).from(schema.students),
    pg.select({ count: count() }).from(schema.users),
    pg.select({ count: count() }).from(schema.attendanceSessions),
    pg.select({ count: count() }).from(schema.attendanceRecords),
    pg.select({ count: count() }).from(schema.facultyAttendance),
    pg.select({ count: count() }).from(schema.exams),
    pg.select({ count: count() }).from(schema.marks),
    pg.select({ count: count() }).from(schema.facultyLeaveApplications),
    pg.select({ count: count() }).from(schema.rosterChangeRequests),
    pg.select({ count: count() }).from(schema.notifications),
    pg.select({ count: count() }).from(schema.sessions),
  ]);

  return {
    departments: Number(deptRes[0]?.count || 0),
    classes: Number(classRes[0]?.count || 0),
    subjects: Number(subRes[0]?.count || 0),
    faculty: Number(facRes[0]?.count || 0),
    students: Number(stuRes[0]?.count || 0),
    users: Number(userRes[0]?.count || 0),
    attendanceSessions: Number(attSessRes[0]?.count || 0),
    attendanceRecords: Number(attRecRes[0]?.count || 0),
    facultyAttendance: Number(facAttRes[0]?.count || 0),
    exams: Number(examRes[0]?.count || 0),
    marks: Number(markRes[0]?.count || 0),
    leaveApplications: Number(leaveRes[0]?.count || 0),
    rosterRequests: Number(rosterRes[0]?.count || 0),
    notifications: Number(notifRes[0]?.count || 0),
    sessions: Number(sessRes[0]?.count || 0),
  };
}
