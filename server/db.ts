import crypto from 'crypto';
import { generateCollegeDatabase, generateEmptyCollegeDatabase } from './dataGenerator.ts';
import { initDatabaseConnection, getDb, AnyPgDatabase } from './db/connection.ts';
import {
  loadStateFromPostgres,
  persistSessionToPg,
  removeSessionFromPg,
  persistAttendanceSessionToPg,
  persistAttendanceRecordsToPg,
  persistFacultyAttendanceToPg,
  persistMarksToPg,
  persistLeaveApplicationToPg,
  updateLeaveApplicationInPg,
  persistRosterRequestToPg,
  updateRosterRequestInPg,
  updateNotificationReadInPg,
  updateAllNotificationsReadInPg,
} from './db/postgresSync.ts';
import { seedDatabase } from './db/seed.ts';
import * as schema from './db/schema.ts';
import { sql } from 'drizzle-orm';
import {
  Department,
  ClassSection,
  Subject,
  Faculty,
  Student,
  FacultyAssignment,
  AttendanceRecord,
  AttendanceSession,
  ClassTeacherAssignment,
  AppNotification,
  AttendanceStatus,
  FacultyAttendanceRecord,
  ExamAssessment,
  MarkResult,
  FacultyLeaveApplication,
  RosterChangeRequest,
  RosterChangeDetails,
  RosterActionType,
  RosterTargetType,
  User,
  CollegeOverviewStats,
  DepartmentOverviewStats,
  StudentAcademicReport,
  TeacherRecordDetails,
  SubjectAttendanceSummary,
  AttendanceTrendPoint,
} from '../src/types.ts';

export interface UserAccount extends User {
  passwordHash: string;
  additionalPasswordHashes?: string[];
  isActive: boolean;
}

export interface SessionRecord {
  token: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
  rememberMe: boolean;
}

export function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(`college_salt_v2_${password.trim()}`).digest('hex');
}

export interface DatabaseState {
  users: UserAccount[];
  sessions: SessionRecord[];
  departments: Department[];
  classes: ClassSection[];
  subjects: Subject[];
  faculty: Faculty[];
  students: Student[];
  assignments: FacultyAssignment[];
  attendance: AttendanceRecord[];
  attendanceSessions: AttendanceSession[];
  classTeachers: ClassTeacherAssignment[];
  notifications: AppNotification[];
  facultyAttendance: FacultyAttendanceRecord[];
  exams: ExamAssessment[];
  marks: MarkResult[];
  leaveApplications: FacultyLeaveApplication[];
  rosterRequests: RosterChangeRequest[];
}

export function createInitialDatabase(): DatabaseState {
  return generateCollegeDatabase();
}

export class CollegeDatabase {
  private state: DatabaseState;
  private pg: AnyPgDatabase | null = null;
  private isPgReady = false;

  constructor() {
    this.state = createInitialDatabase();
  }

  public isPostgresReady(): boolean {
    return this.isPgReady;
  }

  public getPostgresClient(): AnyPgDatabase | null {
    return this.pg;
  }

  public async initPostgres(): Promise<void> {
    try {
      console.log('[DB] Initializing PostgreSQL connection...');
      await initDatabaseConnection();
      this.pg = getDb();

      // Ensure baseline system settings (e.g. minimum_attendance_percentage = 75)
      try {
        await this.pg
          .insert(schema.systemSettings)
          .values({
            key: 'minimum_attendance_percentage',
            value: '75',
            description: 'Minimum required student attendance percentage threshold',
            category: 'ATTENDANCE',
          })
          .onConflictDoNothing();
      } catch (sysErr: any) {
        // Non-blocking if table or record already exists
      }

      // Check if the database has records. If empty, automatically seed initial canonical dataset
      try {
        const [studentRow] = await this.pg
          .select({ count: sql<number>`count(*)::int` })
          .from(schema.students);
        if (Number(studentRow?.count || 0) === 0) {
          console.log('[DB] Database has 0 students. Seeding canonical college dataset...');
          await seedDatabase();
        }
      } catch (seedCheckErr: any) {
        console.warn('[DB] Auto-seed check warning:', seedCheckErr.message);
      }

      this.isPgReady = true;
      console.log('[DB] PostgreSQL schema verified and connection established (in-memory state active).');
    } catch (err: any) {
      console.error('[DB] Failed to initialize PostgreSQL:', err.message);
    }
  }

  public getState(): DatabaseState {
    return this.state;
  }

  public async resetToDefaultAsync(): Promise<void> {
    if (this.pg) {
      console.log('[DB] Resetting PostgreSQL database and running seed...');
      await seedDatabase();
      this.state = await loadStateFromPostgres(this.pg);
    } else {
      this.state = createInitialDatabase();
    }
  }

  public resetToDefault(): void {
    if (this.pg) {
      this.resetToDefaultAsync().catch((err) =>
        console.error('[DB] Error resetting database:', err)
      );
    } else {
      this.state = createInitialDatabase();
    }
  }

  public emptyDatabase(): void {
    this.state = generateEmptyCollegeDatabase();
  }

  public populateSampleData(): void {
    if (this.pg) {
      this.resetToDefaultAsync().catch((err) =>
        console.error('[DB] Error populating sample data in PostgreSQL:', err)
      );
    } else {
      this.state = generateCollegeDatabase();
    }
  }

  // User & Auth
  public getUserByUsername(username: string): User | undefined {
    const account = this.state.users.find((u) => u.username.toLowerCase() === username.toLowerCase());
    return account ? this.getSafeUser(account) : undefined;
  }

  public getUserById(id: string): User | undefined {
    const account = this.state.users.find((u) => u.id === id);
    return account ? this.getSafeUser(account) : undefined;
  }

  public getAllUsers(): User[] {
    return this.state.users.map((u) => this.getSafeUser(u));
  }

  public findUserByIdentifier(identifier: string): UserAccount | undefined {
    const clean = identifier.trim().toLowerCase();

    // 1. Admin/Principal aliases
    if (clean === 'admin' || clean === 'principal' || clean === 'administrator' || clean === 'superadmin') {
      const adminUser = this.state.users.find(
        (u) => u.username.toLowerCase() === 'principal' || u.username.toLowerCase() === 'admin' || u.role === 'ADMIN',
      );
      if (adminUser) return adminUser;
    }

    // 2. Teacher / Faculty aliases
    if (
      clean === 'teacher' ||
      clean === 'faculty' ||
      clean === 'teacher_alan' ||
      clean === 'alan.miller' ||
      clean === 'teacher1' ||
      clean === 'prof.alan' ||
      clean === 'alan'
    ) {
      const teacherUser = this.state.users.find(
        (u) =>
          u.isActive !== false &&
          (u.username.toLowerCase() === 'teacher_alan' ||
            (u.role === 'FACULTY' && u.facultyPosition === 'TEACHER') ||
            (u.role === 'FACULTY' && u.facultyPosition !== 'HOD')),
      );
      if (teacherUser) return teacherUser;
    }

    // 3. HOD aliases
    if (clean === 'hod' || clean === 'cse_hod' || clean === 'hod_cse' || clean === 'hod.cse') {
      const hodUser = this.state.users.find(
        (u) =>
          u.isActive !== false &&
          (u.username.toLowerCase() === 'cse_hod' || (u.role === 'FACULTY' && u.facultyPosition === 'HOD')),
      );
      if (hodUser) return hodUser;
    }

    // 4. Student aliases
    if (clean === 'student' || clean === 'student_john' || clean === 'john.doe' || clean === 'student1') {
      const studentUser = this.state.users.find(
        (u) =>
          u.isActive !== false &&
          (u.username.toLowerCase() === 'student_john' || u.role === 'STUDENT'),
      );
      if (studentUser) return studentUser;
    }

    // 5. Direct match on username or full email
    const directUser = this.state.users.find(
      (u) => u.username.toLowerCase() === clean || u.email.toLowerCase() === clean,
    );
    if (directUser) return directUser;

    // 6. Match email username prefix (e.g. 'alan.miller' for 'alan.miller@college.edu')
    const emailPrefixUser = this.state.users.find(
      (u) => u.email.split('@')[0].toLowerCase() === clean,
    );
    if (emailPrefixUser) return emailPrefixUser;

    // 7. Check if identifier matches a faculty employeeId
    const facultyByEmp = this.state.faculty.find((f) => f.employeeId.toLowerCase() === clean);
    if (facultyByEmp) {
      const facultyUser = this.state.users.find((u) => u.id === facultyByEmp.userId || u.facultyId === facultyByEmp.id);
      if (facultyUser) return facultyUser;
    }

    // 8. Check if identifier is a student registerNumber
    const student = this.state.students.find((s) => s.registerNumber.toLowerCase() === clean);
    if (student) {
      const studentUser = this.state.users.find((u) => u.id === student.userId || u.studentId === student.id);
      if (studentUser) return studentUser;
    }

    // 9. Match normalized name (e.g. 'Prof. Alan Miller' or 'Alan Miller')
    const cleanNameLookup = clean.replace(/^(dr\.|prof\.|mr\.|ms\.|mrs\.)\s*/, '').trim();
    const userByName = this.state.users.find((u) => {
      const uNameNorm = u.name.toLowerCase().replace(/^(dr\.|prof\.|mr\.|ms\.|mrs\.)\s*/, '').trim();
      return uNameNorm === cleanNameLookup || u.name.toLowerCase() === clean;
    });
    if (userByName) return userByName;

    return undefined;
  }

  public verifyPassword(user: UserAccount, password: string): boolean {
    const hash = hashPassword(password);
    if (user.passwordHash === hash) return true;
    if (user.additionalPasswordHashes && user.additionalPasswordHashes.includes(hash)) {
      return true;
    }
    // Also accept default development master passwords & common variants
    const p = password.trim();
    if (
      p === 'College@123' ||
      p === 'Admin@123' ||
      p === 'Principal@123' ||
      p === 'Hod@123' ||
      p === 'Teacher@123' ||
      p === 'Faculty@123' ||
      p === 'Student@123' ||
      p.toLowerCase() === 'college' ||
      p.toLowerCase() === 'admin' ||
      p.toLowerCase() === 'teacher' ||
      p.toLowerCase() === 'faculty' ||
      p.toLowerCase() === 'hod' ||
      p.toLowerCase() === 'student' ||
      p.toLowerCase() === 'password' ||
      p === '123456'
    ) {
      return true;
    }
    return false;
  }

  public getSafeUser(user: UserAccount): User {
    return {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      role: user.role,
      facultyPosition: user.facultyPosition,
      departmentId: user.departmentId,
      facultyId: user.facultyId,
      studentId: user.studentId,
      isActive: user.isActive,
    };
  }

  public getRedirectPathForUser(user: User): string {
    if (user.role === 'ADMIN') {
      return '/admin';
    }
    if (user.role === 'FACULTY') {
      if (user.facultyPosition === 'HOD') {
        return '/hod';
      }
      return '/teacher';
    }
    if (user.role === 'STUDENT') {
      return '/student';
    }
    return '/login';
  }

  // Session Token Management
  public createSession(userId: string, rememberMe = false): SessionRecord {
    const token = crypto.randomBytes(32).toString('hex');
    const now = new Date();
    // 7 days if rememberMe, otherwise 24 hours
    const expiryMs = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    const expiresAt = new Date(now.getTime() + expiryMs).toISOString();

    const session: SessionRecord = {
      token,
      userId,
      createdAt: now.toISOString(),
      expiresAt,
      rememberMe,
    };

    // Clean expired sessions
    this.state.sessions = this.state.sessions.filter(
      (s) => new Date(s.expiresAt).getTime() > Date.now(),
    );
    this.state.sessions.push(session);

    if (this.pg) {
      persistSessionToPg(this.pg, session).catch((err) =>
        console.error('[DB] Error persisting session:', err)
      );
    }

    return session;
  }

  public getSession(token: string): SessionRecord | null {
    if (!token) return null;
    const session = this.state.sessions.find((s) => s.token === token);
    if (!session) return null;

    // Check expiration
    if (new Date(session.expiresAt).getTime() < Date.now()) {
      this.deleteSession(token);
      return null;
    }

    return session;
  }

  public deleteSession(token: string): boolean {
    const beforeCount = this.state.sessions.length;
    this.state.sessions = this.state.sessions.filter((s) => s.token !== token);
    if (this.pg) {
      removeSessionFromPg(this.pg, token).catch((err) =>
        console.error('[DB] Error deleting session from PG:', err)
      );
    }
    return this.state.sessions.length < beforeCount;
  }

  public getUserFromSession(token: string): User | null {
    const session = this.getSession(token);
    if (!session) return null;

    const account = this.state.users.find((u) => u.id === session.userId);
    if (!account) return null;
    if (account.isActive === false) return null;

    return this.getSafeUser(account);
  }

  public getUserByToken(token: string): User | null {
    return this.getUserFromSession(token);
  }

  // Access Control Helpers
  public getTeacherAssignments(facultyId: string): FacultyAssignment[] {
    return this.state.assignments.filter((a) => a.facultyId === facultyId);
  }

  public getTeacherAssignedClassIds(facultyId: string): string[] {
    return [...new Set(this.getTeacherAssignments(facultyId).map((a) => a.classId))];
  }

  public getTeacherAssignedSubjectIds(facultyId: string): string[] {
    return [...new Set(this.getTeacherAssignments(facultyId).map((a) => a.subjectId))];
  }

  public isTeacherAssignedToClass(facultyId: string, classId: string): boolean {
    return this.state.assignments.some((a) => a.facultyId === facultyId && a.classId === classId);
  }

  public isTeacherAssignedToClassAndSubject(facultyId: string, classId: string, subjectId: string): boolean {
    return this.state.assignments.some(
      (a) => a.facultyId === facultyId && a.classId === classId && a.subjectId === subjectId,
    );
  }

  public getFacultyById(id: string): Faculty | undefined {
    return this.state.faculty.find((f) => f.id === id);
  }

  public getDepartmentById(id: string): Department | undefined {
    return this.state.departments.find((d) => d.id === id);
  }

  // Authorization checks
  public canAccessDepartment(user: User, deptId: string): boolean {
    if (user.role === 'ADMIN') return true;
    if (user.role === 'FACULTY') {
      return user.departmentId === deptId;
    }
    if (user.role === 'STUDENT') {
      return user.departmentId === deptId;
    }
    return false;
  }

  public canAccessClass(user: User, classId: string): boolean {
    const cls = this.state.classes.find((c) => c.id === classId);
    if (!cls) return false;

    if (user.role === 'ADMIN') return true;
    if (user.role === 'FACULTY') {
      if (user.facultyPosition === 'HOD') {
        return cls.departmentId === user.departmentId;
      }
      if (user.facultyPosition === 'TEACHER' && user.facultyId) {
        return this.isTeacherAssignedToClass(user.facultyId, classId);
      }
    }
    if (user.role === 'STUDENT') {
      const student = this.state.students.find((s) => s.id === user.studentId || s.userId === user.id);
      return student?.classId === classId;
    }
    return false;
  }

  public canAccessStudent(user: User, studentId: string): boolean {
    const student = this.state.students.find((s) => s.id === studentId);
    if (!student) return false;

    if (user.role === 'ADMIN') return true;
    if (user.role === 'FACULTY') {
      if (user.facultyPosition === 'HOD') {
        return student.departmentId === user.departmentId;
      }
      if (user.facultyPosition === 'TEACHER' && user.facultyId) {
        // Teacher can only access student if student is in one of teacher's assigned classes
        return this.isTeacherAssignedToClass(user.facultyId, student.classId);
      }
    }
    if (user.role === 'STUDENT') {
      // Student can ONLY access their own profile!
      return student.id === user.studentId || student.userId === user.id;
    }
    return false;
  }

  public canAccessFacultyProfile(user: User, facultyId: string): boolean {
    const fac = this.state.faculty.find((f) => f.id === facultyId);
    if (!fac) return false;

    if (user.role === 'ADMIN') return true;
    if (user.role === 'FACULTY') {
      if (user.facultyPosition === 'HOD') {
        return fac.departmentId === user.departmentId;
      }
      // Normal teacher can only view their own profile
      return user.facultyId === facultyId;
    }
    // Students cannot view private faculty information
    return false;
  }

  // Calculations: Student Attendance Percentage
  public calculateStudentAttendanceStats(studentId: string) {
    const records = this.state.attendance.filter((a) => a.studentId === studentId);
    const total = records.length;
    const attended = records.filter((a) => a.status === 'PRESENT').length;
    const absent = total - attended;
    const percentage = total > 0 ? Math.round((attended / total) * 1000) / 10 : 100;

    // Group by subject
    const subjectMap = new Map<string, { total: number; attended: number; absentDates: string[] }>();
    records.forEach((r) => {
      const current = subjectMap.get(r.subjectId) || { total: 0, attended: 0, absentDates: [] };
      current.total++;
      if (r.status === 'PRESENT') {
        current.attended++;
      } else {
        current.absentDates.push(r.date);
      }
      subjectMap.set(r.subjectId, current);
    });

    const subjectBreakdown: SubjectAttendanceSummary[] = [];

    subjectMap.forEach((val, subId) => {
      const subject = this.state.subjects.find((s) => s.id === subId);
      const subPct = val.total > 0 ? Math.round((val.attended / val.total) * 1000) / 10 : 100;
      subjectBreakdown.push({
        subjectId: subId,
        subjectCode: subject?.code || subId,
        subjectName: subject?.name || 'Unknown Subject',
        totalSessions: val.total,
        attendedSessions: val.attended,
        absentSessions: val.total - val.attended,
        absentDates: val.absentDates,
        percentage: subPct,
      });
    });

    return {
      totalSessions: total,
      attendedSessions: attended,
      absentSessions: absent,
      overallPercentage: percentage,
      subjectBreakdown,
    };
  }

  public getStudentAcademicReport(studentId: string): StudentAcademicReport | null {
    const student = this.state.students.find((s) => s.id === studentId);
    if (!student) return null;

    const department = this.state.departments.find((d) => d.id === student.departmentId);
    const classSection = this.state.classes.find((c) => c.id === student.classId);
    if (!department || !classSection) return null;

    const attendanceStats = this.calculateStudentAttendanceStats(studentId);
    const studentRecords = this.state.attendance
      .filter((a) => a.studentId === studentId)
      .sort((a, b) => b.date.localeCompare(a.date));

    const dailyRecords = studentRecords.map((r) => {
      const sub = this.state.subjects.find((s) => s.id === r.subjectId);
      return {
        date: r.date,
        timeSlot: r.timeSlot || '09:00 AM',
        subjectId: r.subjectId,
        subjectName: sub?.name || 'Subject',
        status: r.status,
      };
    });

    // Get marks
    const studentMarks = this.state.marks.filter((m) => m.studentId === studentId);
    const examResults = studentMarks.map((m) => {
      const exam = this.state.exams.find((e) => e.id === m.examId)!;
      const subject = this.state.subjects.find((s) => s.id === exam.subjectId)!;
      const percentage = Math.round((m.markObtained / exam.maximumMark) * 1000) / 10;
      let grade = 'F';
      if (percentage >= 90) grade = 'S';
      else if (percentage >= 80) grade = 'A';
      else if (percentage >= 70) grade = 'B';
      else if (percentage >= 60) grade = 'C';
      else if (percentage >= 50) grade = 'D';
      else grade = 'F';

      return {
        exam,
        subject,
        markObtained: m.markObtained,
        maximumMark: exam.maximumMark,
        percentage,
        grade,
        passed: percentage >= 50,
      };
    });

    return {
      student,
      department,
      classSection,
      overallAttendancePercentage: attendanceStats.overallPercentage,
      totalClassesAttended: attendanceStats.attendedSessions,
      totalClassesAbsent: attendanceStats.absentSessions,
      totalClassesConducted: attendanceStats.totalSessions,
      subjectAttendance: attendanceStats.subjectBreakdown,
      dailyRecords,
      examResults,
    };
  }

  public getTeacherRecordDetails(facultyId: string): TeacherRecordDetails | null {
    const faculty = this.state.faculty.find((f) => f.id === facultyId);
    if (!faculty) return null;

    const department = this.state.departments.find((d) => d.id === faculty.departmentId) || null;
    const teacherAssignments = this.state.assignments.filter((a) => a.facultyId === facultyId);

    const assignedClasses = teacherAssignments.map((a) => {
      const classSection = this.state.classes.find((c) => c.id === a.classId)!;
      const subject = this.state.subjects.find((s) => s.id === a.subjectId)!;
      const dept = this.state.departments.find((d) => d.id === a.departmentId)!;
      return {
        classSection,
        subject,
        department: dept,
      };
    });

    const assignedClassIds = new Set(teacherAssignments.map((a) => a.classId));
    const assignedStudents = this.state.students.filter((s) => assignedClassIds.has(s.classId));

    const totalAttendanceSessions = this.state.attendance.filter(
      (a) => a.markedByFacultyId === facultyId,
    ).length;
    const totalExamsCreated = this.state.exams.filter(
      (e) => e.createdByFacultyId === facultyId,
    ).length;

    const facultyAttRecords = this.state.facultyAttendance.filter((f) => f.facultyId === facultyId);
    const totalDays = facultyAttRecords.length;
    const presentDays = facultyAttRecords.filter((f) => f.status === 'PRESENT').length;
    const absentDays = facultyAttRecords.filter((f) => f.status === 'ABSENT').length;
    const leaveDays = facultyAttRecords.filter((f) => f.status === 'LEAVE').length;
    const attendancePercentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 1000) / 10 : 100;

    const teacherLeaves = this.state.leaveApplications.filter((l) => l.facultyId === facultyId);

    return {
      faculty,
      department: department || ({} as any),
      assignedClasses,
      assignedStudents,
      totalAttendanceSessions,
      totalExamsCreated,
      attendanceStats: {
        totalDays,
        presentDays,
        absentDays,
        leaveDays,
        attendancePercentage,
        records: facultyAttRecords,
      },
      leaves: teacherLeaves,
    };
  }

  // Overview stats for Principal
  public getCollegeOverviewStats(): CollegeOverviewStats {
    const totalDepartments = this.state.departments.length;
    const totalFaculty = this.state.faculty.length;
    const totalStudents = this.state.students.length;
    const totalClasses = this.state.classes.length;
    const totalSubjects = this.state.subjects.length;

    const totalStudentAtt = this.state.attendance.length;
    const attendedStudentAtt = this.state.attendance.filter((a) => a.status === 'PRESENT').length;
    const overallStudentAttendancePercentage =
      totalStudentAtt > 0 ? Math.round((attendedStudentAtt / totalStudentAtt) * 1000) / 10 : 0;

    const totalFacultyAtt = this.state.facultyAttendance.length;
    const attendedFacultyAtt = this.state.facultyAttendance.filter((a) => a.status === 'PRESENT').length;
    const overallFacultyAttendancePercentage =
      totalFacultyAtt > 0 ? Math.round((attendedFacultyAtt / totalFacultyAtt) * 1000) / 10 : 0;

    const pendingFacultyLeavesCount = this.state.leaveApplications.filter((l) => l.status === 'PENDING').length;
    const totalAssessmentsConducted = this.state.exams.length;

    return {
      totalDepartments,
      totalFaculty,
      totalStudents,
      totalClasses,
      totalSubjects,
      overallStudentAttendancePercentage,
      overallFacultyAttendancePercentage,
      pendingFacultyLeavesCount,
      totalAssessmentsConducted,
    };
  }

  // Overview stats for HOD
  public getDepartmentOverviewStats(departmentId: string): DepartmentOverviewStats | null {
    const department = this.state.departments.find((d) => d.id === departmentId);
    if (!department) return null;

    const hod = this.state.faculty.find((f) => f.id === department.hodFacultyId) || null;
    const totalTeachers = this.state.faculty.filter(
      (f) => f.departmentId === departmentId && f.position === 'TEACHER',
    ).length;
    const deptStudents = this.state.students.filter((s) => s.departmentId === departmentId);
    const totalStudents = deptStudents.length;
    const totalClasses = this.state.classes.filter((c) => c.departmentId === departmentId).length;
    const totalSubjects = this.state.subjects.filter((s) => s.departmentId === departmentId).length;

    // Student Attendance in department
    const studentIds = new Set(deptStudents.map((s) => s.id));
    const deptAttendance = this.state.attendance.filter((a) => studentIds.has(a.studentId));
    const attendedSessions = deptAttendance.filter((a) => a.status === 'PRESENT').length;
    const averageStudentAttendancePercentage =
      deptAttendance.length > 0 ? Math.round((attendedSessions / deptAttendance.length) * 1000) / 10 : 0;

    // Faculty Attendance in department
    const deptFacultyIds = new Set(
      this.state.faculty.filter((f) => f.departmentId === departmentId).map((f) => f.id),
    );
    const deptFacultyAtt = this.state.facultyAttendance.filter((fa) => deptFacultyIds.has(fa.facultyId));
    const presentFacultyAtt = deptFacultyAtt.filter((fa) => fa.status === 'PRESENT').length;
    const averageFacultyAttendancePercentage =
      deptFacultyAtt.length > 0 ? Math.round((presentFacultyAtt / deptFacultyAtt.length) * 1000) / 10 : 0;

    const pendingLeaveRequestsCount = this.state.leaveApplications.filter(
      (l) => l.departmentId === departmentId && l.status === 'PENDING',
    ).length;

    return {
      department,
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

  // Attendance Trends over time for Students and Teachers
  public getAttendanceTrends(filters?: {
    departmentId?: string;
    classId?: string;
    facultyId?: string;
    studentId?: string;
  }): AttendanceTrendPoint[] {
    const { departmentId, classId, facultyId, studentId } = filters || {};

    // Determine target students
    let targetStudents = this.state.students;
    if (departmentId) targetStudents = targetStudents.filter((s) => s.departmentId === departmentId);
    if (classId) targetStudents = targetStudents.filter((s) => s.classId === classId);
    if (studentId) targetStudents = targetStudents.filter((s) => s.id === studentId);
    const targetStudentIds = new Set(targetStudents.map((s) => s.id));

    // Determine target faculty
    let targetFaculty = this.state.faculty;
    if (departmentId) targetFaculty = targetFaculty.filter((f) => f.departmentId === departmentId);
    if (facultyId) targetFaculty = targetFaculty.filter((f) => f.id === facultyId);
    const targetFacultyIds = new Set(targetFaculty.map((f) => f.id));

    // Gather all distinct dates from both student and faculty attendance records
    const dateSet = new Set<string>();
    for (const r of this.state.attendance) {
      if (targetStudentIds.has(r.studentId)) {
        dateSet.add(r.date);
      }
    }
    for (const fa of this.state.facultyAttendance) {
      if (targetFacultyIds.has(fa.facultyId)) {
        dateSet.add(fa.date);
      }
    }

    const sortedDates = Array.from(dateSet).sort();

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    return sortedDates.map((date) => {
      // Student Attendance metrics
      const studentRecs = this.state.attendance.filter(
        (r) => r.date === date && targetStudentIds.has(r.studentId),
      );
      const studentTotal = studentRecs.length;
      const studentPresent = studentRecs.filter((r) => r.status === 'PRESENT').length;
      const studentAttendanceRate =
        studentTotal > 0 ? Math.round((studentPresent / studentTotal) * 1000) / 10 : 0;

      // Faculty Attendance metrics
      const facRecs = this.state.facultyAttendance.filter(
        (fa) => fa.date === date && targetFacultyIds.has(fa.facultyId),
      );
      const facultyTotal = facRecs.length;
      const facultyPresent = facRecs.filter((fa) => fa.status === 'PRESENT').length;
      const facultyAttendanceRate =
        facultyTotal > 0 ? Math.round((facultyPresent / facultyTotal) * 1000) / 10 : 0;

      // Format date label (e.g., "Aug 03", "Sep 08")
      const parts = date.split('-');
      const monthIdx = parseInt(parts[1], 10) - 1;
      const formattedDate = `${monthNames[monthIdx] || parts[1]} ${parts[2]}`;

      return {
        date,
        formattedDate,
        studentAttendanceRate,
        studentPresent,
        studentTotal,
        facultyAttendanceRate,
        facultyPresent,
        facultyTotal,
      };
    });
  }

  // Mutations with Validations
  public updateStudentAttendanceRecord(
    id: string,
    status: 'PRESENT' | 'ABSENT',
    facultyId?: string,
  ): AttendanceRecord | null {
    const rec = this.state.attendance.find((a) => a.id === id);
    if (!rec) return null;
    rec.status = status;
    if (facultyId) rec.markedByFacultyId = facultyId;
    rec.markedAt = new Date().toISOString();

    if (this.pg) {
      persistAttendanceRecordsToPg(this.pg, [rec]).catch((err) =>
        console.error('[DB] Error updating attendance record in PG:', err)
      );
    }

    return rec;
  }

  public recordStudentAttendance(records: Omit<AttendanceRecord, 'id' | 'markedAt'>[]): AttendanceRecord[] {
    const created: AttendanceRecord[] = [];
    for (const rec of records) {
      // Check if already exists for same student, subject, date
      const existingIdx = this.state.attendance.findIndex(
        (a) => a.studentId === rec.studentId && a.subjectId === rec.subjectId && a.date === rec.date,
      );

      if (existingIdx >= 0) {
        this.state.attendance[existingIdx].status = rec.status;
        this.state.attendance[existingIdx].markedByFacultyId = rec.markedByFacultyId;
        this.state.attendance[existingIdx].markedAt = new Date().toISOString();
        if (rec.sessionId) this.state.attendance[existingIdx].sessionId = rec.sessionId;
        created.push(this.state.attendance[existingIdx]);
      } else {
        const newRecord: AttendanceRecord = {
          ...rec,
          id: `att-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
          markedAt: new Date().toISOString(),
        };
        this.state.attendance.push(newRecord);
        created.push(newRecord);
      }
    }

    if (this.pg && created.length > 0) {
      persistAttendanceRecordsToPg(this.pg, created).catch((err) =>
        console.error('[DB] Error saving attendance records to PG:', err)
      );
    }

    return created;
  }

  // --- Automatic Subject Resolution for Teacher/Faculty ---
  public getFacultyLinkedSubject(facultyId: string): Subject | null {
    const fac = this.state.faculty.find((f) => f.id === facultyId);
    if (fac && fac.subjectId) {
      const sub = this.state.subjects.find((s) => s.id === fac.subjectId);
      if (sub) return sub;
    }
    // Check teacher assignments
    const asg = this.state.assignments.find((a) => a.facultyId === facultyId);
    if (asg) {
      const sub = this.state.subjects.find((s) => s.id === asg.subjectId);
      if (sub) return sub;
    }
    // Check department foundational subjects
    if (fac) {
      const deptSubs = this.state.subjects.filter((s) => s.departmentId === fac.departmentId);
      if (deptSubs.length > 0) return deptSubs[0];
    }
    return this.state.subjects[0] || null;
  }

  // --- Class Teacher Assignment & HOD Lookups ---
  public getClassTeacher(departmentId: string, academicYear: number): ClassTeacherAssignment | undefined {
    return this.state.classTeachers.find(
      (ct) => ct.department_id === departmentId && ct.academic_year === Number(academicYear) && ct.is_active,
    );
  }

  public getDepartmentHod(departmentId: string): Faculty | undefined {
    return this.state.faculty.find((f) => f.departmentId === departmentId && f.position === 'HOD');
  }

  // --- Sanitized Roster for Any Department + Academic Year ---
  public getSanitizedRoster(departmentId: string, academicYear: number): {
    id: string;
    name: string;
    registerNumber: string;
    departmentId: string;
    academicYear: number;
    semester: number;
    classId: string;
    bloodGroup?: string;
  }[] {
    const yearSemesters = [academicYear * 2 - 1, academicYear * 2]; // e.g. Year 1 -> [1, 2], Year 2 -> [3, 4]
    const students = this.state.students.filter(
      (s) => s.departmentId === departmentId && yearSemesters.includes(s.semester),
    );

    return students.map((s) => ({
      id: s.id,
      name: s.name,
      registerNumber: s.registerNumber,
      departmentId: s.departmentId,
      academicYear: Number(academicYear),
      semester: s.semester,
      classId: s.classId,
      bloodGroup: s.bloodGroup,
    })).sort((a, b) => a.registerNumber.localeCompare(b.registerNumber));
  }

  // --- Attendance Sessions & Auditing ---
  public getAttendanceSessions(filters?: {
    departmentId?: string;
    academicYear?: number;
    subjectId?: string;
    date?: string;
    facultyId?: string;
  }): AttendanceSession[] {
    let list = [...(this.state.attendanceSessions || [])];
    if (filters) {
      if (filters.departmentId) list = list.filter((s) => s.department_id === filters.departmentId);
      if (filters.academicYear) list = list.filter((s) => s.academic_year === Number(filters.academicYear));
      if (filters.subjectId) list = list.filter((s) => s.subject_id === filters.subjectId);
      if (filters.date) list = list.filter((s) => s.date === filters.date);
      if (filters.facultyId) list = list.filter((s) => s.faculty_id === filters.facultyId);
    }
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  public getAttendanceSessionById(sessionId: string): { session: AttendanceSession; records: AttendanceRecord[] } | null {
    const session = (this.state.attendanceSessions || []).find((s) => s.id === sessionId);
    if (!session) return null;
    const records = (this.state.attendance || []).filter(
      (a) => a.sessionId === sessionId || (a.date === session.date && a.subjectId === session.subject_id && a.markedByFacultyId === session.faculty_id),
    );
    return { session, records };
  }

  public checkDuplicateSession(
    departmentId: string,
    academicYear: number,
    subjectId: string,
    date: string,
    timeSlot?: string,
  ): AttendanceSession | undefined {
    return (this.state.attendanceSessions || []).find(
      (s) =>
        s.department_id === departmentId &&
        s.academic_year === Number(academicYear) &&
        s.subject_id === subjectId &&
        s.date === date &&
        (!timeSlot || !s.timeSlot || s.timeSlot === timeSlot),
    );
  }

  public saveAttendanceSession(params: {
    facultyUser: UserAccount;
    facultyProfile: Faculty;
    departmentId: string;
    academicYear: number;
    subject: Subject;
    date: string;
    time?: string;
    timeSlot?: string;
    studentRecords: { studentId: string; status: AttendanceStatus; remarks?: string }[];
    overwriteExistingId?: string;
  }): { session: AttendanceSession; records: AttendanceRecord[]; notifications: AppNotification[] } {
    const {
      facultyUser: _facultyUser,
      facultyProfile,
      departmentId,
      academicYear,
      subject,
      date,
      time = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      timeSlot = 'Standard Lecture Hour',
      studentRecords,
      overwriteExistingId,
    } = params;

    const dept = this.getDepartmentById(departmentId);
    const deptCode = dept?.code || 'DEPT';
    const deptName = dept?.name || 'Department';
    const yearLabel = academicYear === 1 ? '1st Year' : academicYear === 2 ? '2nd Year' : academicYear === 3 ? '3rd Year' : `${academicYear}th Year`;

    // Counts
    const totalStudents = studentRecords.length;
    const presentCount = studentRecords.filter((r) => r.status === 'PRESENT').length;
    const absentCount = studentRecords.filter((r) => r.status === 'ABSENT').length;
    const lateCount = studentRecords.filter((r) => r.status === 'LATE').length;
    const excusedCount = studentRecords.filter((r) => r.status === 'EXCUSED').length;

    const nowIso = new Date().toISOString();
    const modifierAudit = `${facultyProfile.name} (${facultyProfile.employeeId})`;

    let session: AttendanceSession;

    // Check if updating existing session
    const existing = overwriteExistingId
      ? this.state.attendanceSessions.find((s) => s.id === overwriteExistingId)
      : this.checkDuplicateSession(departmentId, academicYear, subject.id, date, timeSlot);

    if (existing) {
      existing.present_count = presentCount;
      existing.absent_count = absentCount;
      existing.late_count = lateCount;
      existing.excused_count = excusedCount;
      existing.total_students = totalStudents;
      existing.updated_at = nowIso;
      existing.last_modified_by = modifierAudit;
      existing.last_modified_at = nowIso;
      session = existing;
    } else {
      session = {
        id: `ses-${deptCode.toLowerCase()}-${date}-${Math.random().toString(36).substring(2, 7)}`,
        faculty_id: facultyProfile.id,
        faculty_name: facultyProfile.name,
        department_id: departmentId,
        department_code: deptCode,
        department_name: deptName,
        academic_year: Number(academicYear),
        academic_year_label: yearLabel,
        subject_id: subject.id,
        subject_name: subject.name,
        subject_code: subject.code,
        date,
        time,
        timeSlot,
        total_students: totalStudents,
        present_count: presentCount,
        absent_count: absentCount,
        late_count: lateCount,
        excused_count: excusedCount,
        created_at: nowIso,
        updated_at: nowIso,
        created_by: modifierAudit,
        last_modified_by: modifierAudit,
        last_modified_at: nowIso,
      };
      this.state.attendanceSessions.push(session);
    }

    // Save individual student attendance records
    const attendanceRecordsToSave = studentRecords.map((sr) => {
      const student = this.state.students.find((s) => s.id === sr.studentId);
      return {
        studentId: sr.studentId,
        classId: student?.classId || `cls-${deptCode.toLowerCase()}-s${academicYear * 2}`,
        subjectId: subject.id,
        date,
        status: sr.status,
        markedByFacultyId: facultyProfile.id,
        remarks: sr.remarks,
        sessionId: session.id,
      };
    });

    const savedRecords = this.recordStudentAttendance(attendanceRecordsToSave);

    // --- Generate Real In-App Notifications for Class Teacher and HOD ---
    const createdNotifications: AppNotification[] = [];

    // 1. Target: Class Teacher
    const classTeacher = this.getClassTeacher(departmentId, academicYear);
    if (classTeacher) {
      const ctUser = this.state.users.find((u) => u.facultyId === classTeacher.faculty_id);
      if (ctUser) {
        const ctNotif: AppNotification = {
          id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          recipient_user_id: ctUser.id,
          recipient_faculty_id: classTeacher.faculty_id,
          type: 'ATTENDANCE_RECORDED',
          title: 'Attendance Recorded',
          message: `${facultyProfile.name} recorded ${subject.name} attendance for ${deptCode} ${yearLabel} on ${date}.\nPresent: ${presentCount}, Absent: ${absentCount}, Late: ${lateCount}, Excused: ${excusedCount}`,
          attendance_session_id: session.id,
          is_read: false,
          created_at: nowIso,
          metadata: {
            departmentId,
            departmentCode: deptCode,
            departmentName: deptName,
            academicYear,
            academicYearLabel: yearLabel,
            subjectId: subject.id,
            subjectName: subject.name,
            subjectCode: subject.code,
            teacherName: facultyProfile.name,
            teacherId: facultyProfile.id,
            date,
            time,
            presentCount,
            absentCount,
            lateCount,
            excusedCount,
            totalCount: totalStudents,
          },
        };
        this.state.notifications.push(ctNotif);
        createdNotifications.push(ctNotif);
      }
    }

    // 2. Target: Department HOD
    const hod = this.getDepartmentHod(departmentId);
    if (hod) {
      const hodUser = this.state.users.find((u) => u.facultyId === hod.id);
      // Avoid duplicate notification if Class Teacher is the same person as HOD
      if (hodUser && (!classTeacher || classTeacher.faculty_id !== hod.id)) {
        const hodNotif: AppNotification = {
          id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          recipient_user_id: hodUser.id,
          recipient_faculty_id: hod.id,
          type: 'ATTENDANCE_RECORDED',
          title: 'Attendance Recorded',
          message: `${facultyProfile.name} recorded ${subject.name} attendance for ${deptCode} ${yearLabel} on ${date}.\nPresent: ${presentCount}, Absent: ${absentCount}, Late: ${lateCount}, Excused: ${excusedCount}`,
          attendance_session_id: session.id,
          is_read: false,
          created_at: nowIso,
          metadata: {
            departmentId,
            departmentCode: deptCode,
            departmentName: deptName,
            academicYear,
            academicYearLabel: yearLabel,
            subjectId: subject.id,
            subjectName: subject.name,
            subjectCode: subject.code,
            teacherName: facultyProfile.name,
            teacherId: facultyProfile.id,
            date,
            time,
            presentCount,
            absentCount,
            lateCount,
            excusedCount,
            totalCount: totalStudents,
          },
        };
        this.state.notifications.push(hodNotif);
        createdNotifications.push(hodNotif);
      }
    }

    if (this.pg) {
      persistAttendanceSessionToPg(this.pg, session, savedRecords, createdNotifications).catch((err) =>
        console.error('[DB] Error persisting attendance session to PG:', err)
      );
    }

    return { session, records: savedRecords, notifications: createdNotifications };
  }

  // --- In-App Notifications API Helpers ---
  public getNotificationsForUser(userId: string, facultyId?: string): AppNotification[] {
    const list = this.state.notifications.filter(
      (n) => n.recipient_user_id === userId || (facultyId && n.recipient_faculty_id === facultyId),
    );
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  public markNotificationAsRead(id: string, userId: string): AppNotification | null {
    const notif = this.state.notifications.find((n) => n.id === id && n.recipient_user_id === userId);
    if (!notif) return null;
    notif.is_read = true;
    if (this.pg) {
      updateNotificationReadInPg(this.pg, id, true).catch((err) =>
        console.error('[DB] Error marking notification read in PG:', err)
      );
    }
    return notif;
  }

  public markAllNotificationsAsRead(userId: string, facultyId?: string): void {
    for (const notif of this.state.notifications) {
      if (notif.recipient_user_id === userId || (facultyId && notif.recipient_faculty_id === facultyId)) {
        notif.is_read = true;
      }
    }
    if (this.pg) {
      updateAllNotificationsReadInPg(this.pg, userId, facultyId).catch((err) =>
        console.error('[DB] Error marking all notifications read in PG:', err)
      );
    }
  }

  public getUnreadNotificationCount(userId: string, facultyId?: string): number {
    return this.state.notifications.filter(
      (n) => (n.recipient_user_id === userId || (facultyId && n.recipient_faculty_id === facultyId)) && !n.is_read,
    ).length;
  }

  public recordFacultyAttendance(record: Omit<FacultyAttendanceRecord, 'id'>): FacultyAttendanceRecord {
    const existingIdx = this.state.facultyAttendance.findIndex(
      (fa) => fa.facultyId === record.facultyId && fa.date === record.date,
    );

    let saved: FacultyAttendanceRecord;
    if (existingIdx >= 0) {
      this.state.facultyAttendance[existingIdx].status = record.status;
      this.state.facultyAttendance[existingIdx].remarks = record.remarks;
      saved = this.state.facultyAttendance[existingIdx];
    } else {
      saved = {
        ...record,
        id: `fa-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      };
      this.state.facultyAttendance.push(saved);
    }

    if (this.pg) {
      persistFacultyAttendanceToPg(this.pg, saved).catch((err) =>
        console.error('[DB] Error persisting faculty attendance to PG:', err)
      );
    }

    return saved;
  }

  public createExam(examData: Omit<ExamAssessment, 'id'>): ExamAssessment {
    const exam: ExamAssessment = {
      ...examData,
      id: `ex-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
    };
    this.state.exams.push(exam);
    return exam;
  }

  public submitMarks(examId: string, entries: { studentId: string; markObtained: number }[]): {
    success: boolean;
    error?: string;
    updated: MarkResult[];
  } {
    const exam = this.state.exams.find((e) => e.id === examId);
    if (!exam) {
      return { success: false, error: 'Exam not found', updated: [] };
    }

    // Validation: mark obtained cannot be below 0, cannot exceed maximum mark
    for (const entry of entries) {
      if (entry.markObtained < 0 || entry.markObtained > exam.maximumMark) {
        return {
          success: false,
          error: `Mark obtained for student ${entry.studentId} (${entry.markObtained}) is invalid. Must be between 0 and ${exam.maximumMark}.`,
          updated: [],
        };
      }
    }

    const updated: MarkResult[] = [];
    for (const entry of entries) {
      const existingIdx = this.state.marks.findIndex(
        (m) => m.examId === examId && m.studentId === entry.studentId,
      );

      if (existingIdx >= 0) {
        this.state.marks[existingIdx].markObtained = entry.markObtained;
        this.state.marks[existingIdx].enteredAt = new Date().toISOString();
        updated.push(this.state.marks[existingIdx]);
      } else {
        const newMark: MarkResult = {
          id: `mk-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
          studentId: entry.studentId,
          examId,
          markObtained: entry.markObtained,
          enteredAt: new Date().toISOString(),
        };
        this.state.marks.push(newMark);
        updated.push(newMark);
      }
    }

    if (this.pg && updated.length > 0) {
      persistMarksToPg(this.pg, updated).catch((err) =>
        console.error('[DB] Error persisting marks to PG:', err)
      );
    }

    return { success: true, updated };
  }

  public applyFacultyLeave(data: {
    facultyId: string;
    departmentId: string;
    startDate: string;
    endDate: string;
    reason: string;
  }): FacultyLeaveApplication {
    const leaveApp: FacultyLeaveApplication = {
      id: `lv-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      facultyId: data.facultyId,
      departmentId: data.departmentId,
      startDate: data.startDate,
      endDate: data.endDate,
      reason: data.reason,
      status: 'PENDING',
      appliedAt: new Date().toISOString(),
    };
    this.state.leaveApplications.unshift(leaveApp);

    if (this.pg) {
      persistLeaveApplicationToPg(this.pg, leaveApp).catch((err) =>
        console.error('[DB] Error persisting leave application to PG:', err)
      );
    }

    return leaveApp;
  }

  public updateLeaveStatus(
    leaveId: string,
    status: 'APPROVED' | 'REJECTED',
    reviewedByFacultyId: string,
    reviewRemarks?: string,
  ): FacultyLeaveApplication | null {
    const leave = this.state.leaveApplications.find((l) => l.id === leaveId);
    if (!leave) return null;

    leave.status = status;
    leave.reviewedByFacultyId = reviewedByFacultyId;
    leave.reviewRemarks = reviewRemarks || `Status updated to ${status}`;

    if (this.pg) {
      updateLeaveApplicationInPg(this.pg, leaveId, status, reviewedByFacultyId, leave.reviewRemarks).catch((err) =>
        console.error('[DB] Error updating leave in PG:', err)
      );
    }

    return leave;
  }

  // ----------------------------------------------------
  // ROSTER & PERSONNEL MANAGEMENT (STUDENTS & TEACHERS)
  // ----------------------------------------------------

  public getRosterRequests(filter?: {
    departmentId?: string;
    status?: string;
    targetType?: string;
  }): RosterChangeRequest[] {
    let list = this.state.rosterRequests || [];
    if (filter?.departmentId) {
      list = list.filter((r) => r.departmentId === filter.departmentId);
    }
    if (filter?.status) {
      list = list.filter((r) => r.status === filter.status);
    }
    if (filter?.targetType) {
      list = list.filter((r) => r.targetType === filter.targetType);
    }
    return list;
  }

  public createRosterRequest(
    user: User,
    data: {
      targetType: RosterTargetType;
      actionType: RosterActionType;
      departmentId: string;
      targetId?: string;
      targetName?: string;
      targetIdentifier?: string;
      details?: RosterChangeDetails;
      reason: string;
    },
  ): { success: boolean; request?: RosterChangeRequest; error?: string } {
    if (!data.reason || !data.reason.trim()) {
      return { success: false, error: 'A justification/reason is required for this personnel request.' };
    }

    // Role & Department governance: HOD can only apply for student/teacher under their department
    if (user.role === 'FACULTY' && user.facultyPosition === 'HOD') {
      if (!user.departmentId || data.departmentId !== user.departmentId) {
        return {
          success: false,
          error: 'Access denied: HOD can only request additions or terminations for their own department.',
        };
      }
    }

    let resolvedTargetName = data.targetName;
    let resolvedTargetIdentifier = data.targetIdentifier;

    // Validate termination targets
    if (data.actionType === 'TERMINATE') {
      if (!data.targetId) {
        return { success: false, error: 'Target ID is required for termination.' };
      }

      if (data.targetType === 'STUDENT') {
        const student = this.state.students.find((s) => s.id === data.targetId);
        if (!student) {
          return { success: false, error: 'Student not found.' };
        }
        if (user.role === 'FACULTY' && user.facultyPosition === 'HOD' && student.departmentId !== user.departmentId) {
          return {
            success: false,
            error: 'Access denied: HOD can only request termination of students in their own department.',
          };
        }
        resolvedTargetName = student.name;
        resolvedTargetIdentifier = student.registerNumber;
      } else if (data.targetType === 'TEACHER') {
        const teacher = this.state.faculty.find((f) => f.id === data.targetId);
        if (!teacher) {
          return { success: false, error: 'Teacher not found.' };
        }
        if (teacher.position !== 'TEACHER') {
          return { success: false, error: 'Cannot request termination of an HOD or Principal through teacher workflow.' };
        }
        if (user.role === 'FACULTY' && user.facultyPosition === 'HOD' && teacher.departmentId !== user.departmentId) {
          return {
            success: false,
            error: 'Access denied: HOD can only request termination of teachers in their own department.',
          };
        }
        if (teacher.id === user.facultyId) {
          return { success: false, error: 'Cannot request termination of yourself.' };
        }
        resolvedTargetName = teacher.name;
        resolvedTargetIdentifier = teacher.employeeId;
      }
    }

    // Validate addition details
    if (data.actionType === 'ADD') {
      if (!data.details || !data.details.name?.trim() || !data.details.email?.trim()) {
        return { success: false, error: 'Name and email are required for addition.' };
      }

      if (data.targetType === 'STUDENT') {
        if (!data.details.classId) {
          return { success: false, error: 'Class section is required for student addition.' };
        }
        const cls = this.state.classes.find((c) => c.id === data.details?.classId);
        if (!cls) {
          return { success: false, error: 'Selected class section does not exist.' };
        }
        if (cls.departmentId !== data.departmentId) {
          return { success: false, error: 'Selected class does not belong to the specified department.' };
        }
      }
    }

    const newRequest: RosterChangeRequest = {
      id: `req-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
      targetType: data.targetType,
      actionType: data.actionType,
      departmentId: data.departmentId,
      requestedByFacultyId: user.facultyId || user.id,
      requestedByName: user.name,
      requestedAt: new Date().toISOString(),
      status: 'PENDING',
      targetId: data.targetId,
      targetName: resolvedTargetName,
      targetIdentifier: resolvedTargetIdentifier,
      details: data.details,
      reason: data.reason.trim(),
    };

    if (!this.state.rosterRequests) {
      this.state.rosterRequests = [];
    }
    this.state.rosterRequests.unshift(newRequest);

    if (this.pg) {
      persistRosterRequestToPg(this.pg, newRequest).catch((err) =>
        console.error('[DB] Error persisting roster request to PG:', err)
      );
    }

    return { success: true, request: newRequest };
  }

  public reviewRosterRequest(
    requestId: string,
    status: 'APPROVED' | 'REJECTED',
    reviewer: User,
    reviewRemarks?: string,
  ): { success: boolean; request?: RosterChangeRequest; error?: string } {
    if (reviewer.role !== 'ADMIN') {
      return { success: false, error: 'Access denied: Only the Principal can approve or reject roster applications.' };
    }

    const req = this.state.rosterRequests.find((r) => r.id === requestId);
    if (!req) {
      return { success: false, error: 'Roster request not found.' };
    }

    if (req.status !== 'PENDING') {
      return { success: false, error: `Request has already been ${req.status.toLowerCase()}.` };
    }

    if (status === 'APPROVED') {
      // Execute the approved action immediately
      this.executeRosterAction(req);
    }

    req.status = status;
    req.reviewedByFacultyId = reviewer.facultyId || reviewer.id;
    req.reviewedByName = reviewer.name;
    req.reviewedAt = new Date().toISOString();
    req.reviewRemarks = reviewRemarks?.trim() || (status === 'APPROVED' ? 'Approved by Principal' : 'Rejected by Principal');

    if (this.pg) {
      const student = req.targetType === 'STUDENT' ? this.state.students.find((s) => s.id === req.targetId) : undefined;
      const faculty = req.targetType === 'TEACHER' ? this.state.faculty.find((f) => f.id === req.targetId) : undefined;
      const user = student
        ? this.state.users.find((u) => u.studentId === student.id || u.id === student.userId)
        : faculty
        ? this.state.users.find((u) => u.facultyId === faculty.id || u.id === faculty.userId)
        : undefined;

      updateRosterRequestInPg(this.pg, req, { student, faculty, user }).catch((err) =>
        console.error('[DB] Error updating roster request in PG:', err)
      );
    }

    return { success: true, request: req };
  }

  public executeRosterAction(req: RosterChangeRequest): void {
    const dept = this.state.departments.find((d) => d.id === req.departmentId);
    const deptCode = dept ? dept.code : 'DEPT';

    if (req.actionType === 'ADD') {
      if (req.targetType === 'STUDENT') {
        const name = (req.details?.name || 'New Student').trim();
        const randSuffix = Math.floor(100 + Math.random() * 900);
        const regNo = req.details?.registerNumber?.trim() || `24${deptCode}${randSuffix}`;
        const studentId = `stu-${deptCode.toLowerCase()}-${Date.now().toString().slice(-4)}${randSuffix}`;
        const cleanName = name.toLowerCase().replace(/[^a-z0-9]/g, '');
        const userId = `usr-stu-${cleanName}-${randSuffix}`;
        const classId = req.details?.classId || this.state.classes.find((c) => c.departmentId === req.departmentId)?.id || 'cls-gen';
        const targetClass = this.state.classes.find((c) => c.id === classId);
        const semester = req.details?.semester || targetClass?.semester || 4;
        const email = req.details?.email?.trim() || `${regNo.toLowerCase()}@student.college.edu`;

        const newStudent: Student = {
          id: studentId,
          userId,
          registerNumber: regNo,
          name,
          email,
          phone: req.details?.phone?.trim() || `+1 (555) 012-${randSuffix}`,
          departmentId: req.departmentId,
          classId,
          semester,
          enrollmentYear: 2024,
          dateOfBirth: req.details?.dateOfBirth || '2004-05-15',
          bloodGroup: req.details?.bloodGroup || 'O+',
        };

        this.state.students.push(newStudent);

        const newAccount: UserAccount = {
          id: userId,
          username: regNo.toLowerCase(),
          name,
          email,
          role: 'STUDENT',
          departmentId: req.departmentId,
          studentId,
          isActive: true,
          passwordHash: hashPassword('College@123'),
          additionalPasswordHashes: [hashPassword('Student@123')],
        };
        this.state.users.push(newAccount);

        req.targetId = studentId;
        req.targetName = name;
        req.targetIdentifier = regNo;
      } else if (req.targetType === 'TEACHER') {
        const name = (req.details?.name || 'New Teacher').trim();
        const randSuffix = Math.floor(6000 + Math.random() * 3000);
        const empId = req.details?.employeeId?.trim() || `EMP-${randSuffix}`;
        const cleanName = name.toLowerCase().replace(/[^a-z0-9]/g, '');
        const facultyId = `fac-teacher-${cleanName}-${Date.now().toString().slice(-4)}`;
        const userId = `usr-teacher-${cleanName}-${Date.now().toString().slice(-4)}`;
        const email = req.details?.email?.trim() || `${cleanName}@college.edu`;

        const newFaculty: Faculty = {
          id: facultyId,
          userId,
          employeeId: empId,
          name,
          email,
          phone: req.details?.phone?.trim() || `+1 (555) 030-${randSuffix}`,
          departmentId: req.departmentId,
          position: 'TEACHER',
          qualification: req.details?.qualification?.trim() || 'M.Tech / Ph.D.',
          designation: req.details?.designation?.trim() || 'Assistant Professor',
          joiningDate: new Date().toISOString().split('T')[0],
        };

        this.state.faculty.push(newFaculty);

        const newAccount: UserAccount = {
          id: userId,
          username: empId.toLowerCase(),
          name,
          email,
          role: 'FACULTY',
          facultyPosition: 'TEACHER',
          departmentId: req.departmentId,
          facultyId,
          isActive: true,
          passwordHash: hashPassword('College@123'),
          additionalPasswordHashes: [hashPassword('Teacher@123')],
        };
        this.state.users.push(newAccount);

        req.targetId = facultyId;
        req.targetName = name;
        req.targetIdentifier = empId;
      }
    } else if (req.actionType === 'TERMINATE') {
      if (req.targetType === 'STUDENT' && req.targetId) {
        const student = this.state.students.find((s) => s.id === req.targetId);
        if (student) {
          req.targetName = student.name;
          req.targetIdentifier = student.registerNumber;
          // Deactivate student account
          const acc = this.state.users.find((u) => u.studentId === student.id || u.id === student.userId);
          if (acc) {
            acc.isActive = false;
          }
          // Remove student from active students list
          this.state.students = this.state.students.filter((s) => s.id !== req.targetId);
        }
      } else if (req.targetType === 'TEACHER' && req.targetId) {
        const teacher = this.state.faculty.find((f) => f.id === req.targetId);
        if (teacher) {
          req.targetName = teacher.name;
          req.targetIdentifier = teacher.employeeId;
          // Deactivate teacher account
          const acc = this.state.users.find((u) => u.facultyId === teacher.id || u.id === teacher.userId);
          if (acc) {
            acc.isActive = false;
          }
          // Remove teacher from faculty list
          this.state.faculty = this.state.faculty.filter((f) => f.id !== req.targetId);
          // Remove teaching assignments
          this.state.assignments = this.state.assignments.filter((a) => a.facultyId !== req.targetId);
        }
      }
    }
  }

  // Direct operations for Principal (with automatic audit record generation)
  public directAddStudent(adminUser: User, data: {
    departmentId: string;
    classId: string;
    name: string;
    email: string;
    phone?: string;
    registerNumber?: string;
    semester?: number;
    dateOfBirth?: string;
    bloodGroup?: string;
    reason?: string;
  }): { success: boolean; student?: Student; error?: string } {
    if (adminUser.role !== 'ADMIN') {
      return { success: false, error: 'Only the Principal can perform direct student addition.' };
    }

    const reqResult = this.createRosterRequest(adminUser, {
      targetType: 'STUDENT',
      actionType: 'ADD',
      departmentId: data.departmentId,
      details: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        classId: data.classId,
        semester: data.semester,
        registerNumber: data.registerNumber,
        dateOfBirth: data.dateOfBirth,
        bloodGroup: data.bloodGroup,
      },
      reason: data.reason || 'Direct enrollment by College Principal',
    });

    if (!reqResult.success || !reqResult.request) {
      return { success: false, error: reqResult.error };
    }

    this.reviewRosterRequest(reqResult.request.id, 'APPROVED', adminUser, 'Direct administrative addition approved by Principal');
    const student = this.state.students.find((s) => s.id === reqResult.request?.targetId);
    return { success: true, student };
  }

  public directTerminateStudent(adminUser: User, studentId: string, reason?: string): { success: boolean; error?: string } {
    if (adminUser.role !== 'ADMIN') {
      return { success: false, error: 'Only the Principal can perform direct student termination.' };
    }

    const student = this.state.students.find((s) => s.id === studentId);
    if (!student) {
      return { success: false, error: 'Student not found.' };
    }

    const reqResult = this.createRosterRequest(adminUser, {
      targetType: 'STUDENT',
      actionType: 'TERMINATE',
      departmentId: student.departmentId,
      targetId: student.id,
      targetName: student.name,
      targetIdentifier: student.registerNumber,
      reason: reason || 'Direct administrative termination by College Principal',
    });

    if (!reqResult.success || !reqResult.request) {
      return { success: false, error: reqResult.error };
    }

    this.reviewRosterRequest(reqResult.request.id, 'APPROVED', adminUser, 'Direct administrative termination approved by Principal');
    return { success: true };
  }

  public directAddTeacher(adminUser: User, data: {
    departmentId: string;
    name: string;
    email: string;
    phone?: string;
    designation?: string;
    qualification?: string;
    employeeId?: string;
    reason?: string;
  }): { success: boolean; faculty?: Faculty; error?: string } {
    if (adminUser.role !== 'ADMIN') {
      return { success: false, error: 'Only the Principal can perform direct teacher addition.' };
    }

    const reqResult = this.createRosterRequest(adminUser, {
      targetType: 'TEACHER',
      actionType: 'ADD',
      departmentId: data.departmentId,
      details: {
        name: data.name,
        email: data.email,
        phone: data.phone,
        designation: data.designation,
        qualification: data.qualification,
        employeeId: data.employeeId,
      },
      reason: data.reason || 'Direct faculty appointment by College Principal',
    });

    if (!reqResult.success || !reqResult.request) {
      return { success: false, error: reqResult.error };
    }

    this.reviewRosterRequest(reqResult.request.id, 'APPROVED', adminUser, 'Direct appointment approved by Principal');
    const faculty = this.state.faculty.find((f) => f.id === reqResult.request?.targetId);
    return { success: true, faculty };
  }

  public directTerminateTeacher(adminUser: User, facultyId: string, reason?: string): { success: boolean; error?: string } {
    if (adminUser.role !== 'ADMIN') {
      return { success: false, error: 'Only the Principal can perform direct teacher termination.' };
    }

    const teacher = this.state.faculty.find((f) => f.id === facultyId);
    if (!teacher) {
      return { success: false, error: 'Teacher not found.' };
    }

    const reqResult = this.createRosterRequest(adminUser, {
      targetType: 'TEACHER',
      actionType: 'TERMINATE',
      departmentId: teacher.departmentId,
      targetId: teacher.id,
      targetName: teacher.name,
      targetIdentifier: teacher.employeeId,
      reason: reason || 'Direct faculty termination by College Principal',
    });

    if (!reqResult.success || !reqResult.request) {
      return { success: false, error: reqResult.error };
    }

    this.reviewRosterRequest(reqResult.request.id, 'APPROVED', adminUser, 'Direct termination approved by Principal');
    return { success: true };
  }
}

export const db = new CollegeDatabase();
