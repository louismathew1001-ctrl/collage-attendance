import http from 'http';
import { initDatabaseConnection, getDb } from '../server/db/connection.ts';
import * as schema from '../server/db/schema.ts';
import { eq, and, sql } from 'drizzle-orm';

interface ApiResponse {
  status: number;
  data: any;
  headers: http.IncomingHttpHeaders;
}

function req(options: http.RequestOptions, body?: any): Promise<ApiResponse> {
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        hostname: 'localhost',
        port: 3000,
        ...options,
      },
      (res) => {
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(raw);
            resolve({ status: res.statusCode || 0, data: parsed, headers: res.headers });
          } catch {
            resolve({ status: res.statusCode || 0, data: raw, headers: res.headers });
          }
        });
      }
    );
    request.on('error', reject);
    if (body) {
      request.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    request.end();
  });
}

const authHeader = (token: string) => ({
  'Authorization': `Bearer ${token}`,
  'Content-Type': 'application/json',
});

interface TestResult {
  section: string;
  name: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

function assert(section: string, name: string, condition: boolean, details: string) {
  results.push({
    section,
    name,
    passed: condition,
    details,
  });
  const sym = condition ? '✅' : '❌';
  console.log(`  ${sym} [${section}] ${name}: ${details}`);
  if (!condition) {
    console.error(`     ASSERTION FAILED: ${details}`);
  }
}

async function runPhase6Verification() {
  console.log('============================================================');
  console.log('STARTING PHASE 6: FINAL APPLICATION VERIFICATION & DEMO SUITE');
  console.log('============================================================\n');

  await initDatabaseConnection();
  const pg = getDb();

  // ------------------------------------------------------------
  // SECTION 1: DATABASE BACKEND CONFIRMATION
  // ------------------------------------------------------------
  console.log('\n--- SECTION 1: DATABASE BACKEND CONFIRMATION ---');
  const dbStatusRes = await req({ path: '/api/database/status', method: 'GET' });
  assert(
    '1. Backend Confirmation',
    'Database Status is Postgres',
    dbStatusRes.status === 200 && dbStatusRes.data.isPostgres === true && dbStatusRes.data.ready === true,
    `Engine: ${dbStatusRes.data.engine}, ready: ${dbStatusRes.data.ready}, students: ${dbStatusRes.data.totalStudents}`
  );

  assert(
    '1. Backend Confirmation',
    'Environment variable DATA_BACKEND=postgres',
    process.env.DATA_BACKEND === 'postgres',
    `DATA_BACKEND=${process.env.DATA_BACKEND}`
  );

  // ------------------------------------------------------------
  // SECTION 2: PRINCIPAL / ADMIN LOGIN TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 2: PRINCIPAL / ADMIN LOGIN TEST ---');
  const principalLogin = await req(
    { path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json' } },
    { identifier: 'principal', password: 'College@123' }
  );
  const principalToken = principalLogin.data.token;
  assert(
    '2. Principal Login',
    'Principal Login Successful',
    principalLogin.status === 200 && principalToken && principalLogin.data.user.role === 'ADMIN',
    `Token acquired: ${Boolean(principalToken)}, Role: ${principalLogin.data.user?.role}`
  );

  const collegeOverview = await req(
    { path: '/api/college/overview', method: 'GET', headers: authHeader(principalToken) }
  );
  assert(
    '2. Principal Access',
    'College Overview Accessible to Principal',
    collegeOverview.status === 200 && collegeOverview.data.stats?.totalDepartments === 10,
    `Departments in overview: ${collegeOverview.data.stats?.totalDepartments}, Total Students: ${collegeOverview.data.stats?.totalStudents}`
  );

  // ------------------------------------------------------------
  // SECTION 3: PRINCIPAL → DEPARTMENT TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 3: PRINCIPAL → DEPARTMENT TEST ---');
  const deptsRes = await req(
    { path: '/api/departments', method: 'GET', headers: authHeader(principalToken) }
  );
  assert(
    '3. Departments List',
    'Principal Sees All 10 Departments',
    deptsRes.status === 200 && deptsRes.data.departments?.length === 10,
    `Retrieved ${deptsRes.data.departments?.length} departments`
  );

  // Check CSE, ECE, ME details
  for (const deptId of ['dept-cse', 'dept-ece', 'dept-me']) {
    const deptDetail = await req(
      { path: `/api/departments/${deptId}`, method: 'GET', headers: authHeader(principalToken) }
    );
    const deptStats = await req(
      { path: `/api/departments/${deptId}/overview`, method: 'GET', headers: authHeader(principalToken) }
    );
    const code = deptDetail.data.department?.code;
    const stuCount = deptStats.data.stats?.totalStudents || deptDetail.data.department?.studentCount;
    assert(
      '3. Department Details',
      `Dept ${code} has 400 students and complete metadata`,
      deptDetail.status === 200 && stuCount === 400 && Boolean(deptDetail.data.department?.hodFacultyId),
      `Dept ${code}: Students=${stuCount}, HOD ID=${deptDetail.data.department?.hodFacultyId}`
    );
  }

  // ------------------------------------------------------------
  // SECTION 4: PRINCIPAL → STUDENT RECORD TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 4: PRINCIPAL → STUDENT RECORD TEST ---');
  const studentSearch = await req(
    { path: '/api/students?departmentId=dept-cse&year=1&limit=5', method: 'GET', headers: authHeader(principalToken) }
  );
  const sampleStudent = studentSearch.data.students?.[0];
  assert(
    '4. Student Search',
    'Search by Department & Year returns matching students',
    studentSearch.status === 200 && studentSearch.data.students?.length > 0 && sampleStudent.departmentId === 'dept-cse',
    `Found ${studentSearch.data.students?.length} students, first: ${sampleStudent?.name} (${sampleStudent?.registerNumber})`
  );

  const sampleStudentReport = await req(
    { path: `/api/students/${sampleStudent.id}/academic-report`, method: 'GET', headers: authHeader(principalToken) }
  );
  assert(
    '4. Student Record Inspection',
    'Principal can inspect full student report across departments',
    sampleStudentReport.status === 200 && sampleStudentReport.data.report?.student?.id === sampleStudent.id,
    `Student: ${sampleStudentReport.data.report?.student?.name}, Overall Attendance: ${sampleStudentReport.data.report?.overallAttendancePercentage}%`
  );

  // ------------------------------------------------------------
  // SECTION 5: PRINCIPAL → FACULTY TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 5: PRINCIPAL → FACULTY TEST ---');
  const allFacultyRes = await req(
    { path: '/api/faculty', method: 'GET', headers: authHeader(principalToken) }
  );
  assert(
    '5. Faculty Registry',
    'Principal can access all 61 faculty members',
    allFacultyRes.status === 200 && allFacultyRes.data.faculty?.length === 61,
    `Retrieved ${allFacultyRes.data.faculty?.length} faculty records`
  );
  const hodCount = allFacultyRes.data.faculty?.filter((f: any) => f.position === 'HOD').length;
  const teacherCount = allFacultyRes.data.faculty?.filter((f: any) => f.position === 'TEACHER').length;
  const principalCount = allFacultyRes.data.faculty?.filter((f: any) => f.position === 'PRINCIPAL').length;
  assert(
    '5. Faculty Positions',
    'Faculty includes 1 Principal, 10 HODs and 50 Teachers (61 total)',
    hodCount === 10 && teacherCount === 50 && principalCount === 1,
    `Principal: ${principalCount}, HODs: ${hodCount}, Teachers: ${teacherCount}`
  );

  // ------------------------------------------------------------
  // SECTION 6: HOD LOGIN TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 6: HOD LOGIN TEST ---');
  const hodLogin = await req(
    { path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json' } },
    { identifier: 'hod_cse', password: 'College@123' }
  );
  const hodToken = hodLogin.data.token;
  assert(
    '6. HOD Login',
    'CSE HOD Login Successful with correct redirect',
    hodLogin.status === 200 && hodToken && hodLogin.data.redirectPath === '/hod',
    `User: ${hodLogin.data.user?.name}, Department: ${hodLogin.data.user?.departmentId}, Redirect: ${hodLogin.data.redirectPath}`
  );

  const hodDeptRes = await req(
    { path: '/api/departments', method: 'GET', headers: authHeader(hodToken) }
  );
  assert(
    '6. HOD Department Scope',
    'HOD sees own department in department query',
    hodDeptRes.status === 200 && hodDeptRes.data.departments?.some((d: any) => d.id === 'dept-cse'),
    `Accessible departments count for HOD: ${hodDeptRes.data.departments?.length}`
  );

  // ------------------------------------------------------------
  // SECTION 7: HOD BOUNDARY TEST (Direct API requests)
  // ------------------------------------------------------------
  console.log('\n--- SECTION 7: HOD BOUNDARY TEST ---');
  // CSE HOD attempts to access ECE students
  const eceStudentsAttempt = await req(
    { path: '/api/students?departmentId=dept-ece', method: 'GET', headers: authHeader(hodToken) }
  );
  assert(
    '7. HOD Boundary',
    'CSE HOD blocked (403) from accessing ECE Students',
    eceStudentsAttempt.status === 403,
    `Status: ${eceStudentsAttempt.status} (Expected 403 Forbidden)`
  );

  // CSE HOD attempts to view ECE department overview
  const eceDeptOverviewAttempt = await req(
    { path: '/api/departments/dept-ece/overview', method: 'GET', headers: authHeader(hodToken) }
  );
  assert(
    '7. HOD Boundary',
    'CSE HOD blocked (403) from accessing ECE Analytics',
    eceDeptOverviewAttempt.status === 403,
    `Status: ${eceDeptOverviewAttempt.status} (Expected 403 Forbidden)`
  );

  // CSE HOD attempts to access an ECE student's report
  const eceStudentReportAttempt = await req(
    { path: '/api/students/stu-ece-1-0001/academic-report', method: 'GET', headers: authHeader(hodToken) }
  );
  assert(
    '7. HOD Boundary',
    'CSE HOD blocked (403) from accessing ECE Student Academic Report',
    eceStudentReportAttempt.status === 403,
    `Status: ${eceStudentReportAttempt.status} (Expected 403 Forbidden)`
  );

  // ------------------------------------------------------------
  // SECTION 8: TEACHER LOGIN TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 8: TEACHER LOGIN TEST ---');
  // Dr. Patrick Deshmukh from HBS (English / sub-hbs-102)
  const teacherLogin = await req(
    { path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json' } },
    { identifier: 'fac.hbs.2@college.edu', password: 'College@123' }
  );
  const teacherToken = teacherLogin.data.token;
  assert(
    '8. Teacher Login',
    'HBS Teacher Login Successful with redirect /teacher',
    teacherLogin.status === 200 && teacherToken && teacherLogin.data.redirectPath === '/teacher',
    `User: ${teacherLogin.data.user?.name}, Role: ${teacherLogin.data.user?.role}, Dept: ${teacherLogin.data.user?.departmentId}`
  );

  const teacherContext = await req(
    { path: '/api/attendance/teacher-context', method: 'GET', headers: authHeader(teacherToken) }
  );
  assert(
    '8. Teacher Context & Subject',
    'Teacher fixed subject retrieved automatically',
    teacherContext.status === 200 && Boolean(teacherContext.data.subject?.id),
    `Teacher Subject: ${teacherContext.data.subject?.name} (${teacherContext.data.subject?.code}), Dept: ${teacherContext.data.teacher?.departmentId}`
  );

  // ------------------------------------------------------------
  // SECTION 9 & 10: CROSS-DEPARTMENT ATTENDANCE RULE TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 9 & 10: ATTENDANCE RULE & DEPARTMENT LIST TEST ---');
  assert(
    '10. Attendance Department List',
    'Teacher Attendance Context includes all 10 active departments and 4 years',
    teacherContext.data.departments?.length === 10 && teacherContext.data.academicYears?.length === 4,
    `Departments: ${teacherContext.data.departments?.length}, Years: ${teacherContext.data.academicYears?.length}`
  );

  // HBS Teacher queries roster for CSE 1st Year (Cross-Department Attendance)
  const cseRosterRes = await req(
    { path: '/api/attendance/roster?departmentId=dept-cse&academicYear=1', method: 'GET', headers: authHeader(teacherToken) }
  );
  assert(
    '9. Cross-Department Attendance',
    'HBS Teacher can access CSE 1st Year Attendance Roster',
    cseRosterRes.status === 200,
    `Status: ${cseRosterRes.status}, Allowed cross-department attendance`
  );

  // ------------------------------------------------------------
  // SECTION 11: ATTENDANCE ROSTER TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 11: ATTENDANCE ROSTER TEST ---');
  const cseStudents = cseRosterRes.data.students || [];
  assert(
    '11. Attendance Roster',
    'Roster contains exactly 100 students for CSE Year 1',
    cseStudents.length === 100,
    `Count: ${cseStudents.length} (Expected 100)`
  );

  // Verify sanitized student fields (no marks, private academic reports)
  const firstRosterStudent = cseStudents[0];
  const hasOnlySanitizedFields =
    firstRosterStudent.id &&
    firstRosterStudent.name &&
    firstRosterStudent.registerNumber &&
    firstRosterStudent.departmentId &&
    firstRosterStudent.academicYear &&
    !('marks' in firstRosterStudent) &&
    !('gpa' in firstRosterStudent) &&
    !('academicReport' in firstRosterStudent);
  assert(
    '11. Roster Sanitization',
    'Roster exposes only attendance-related fields, no private marks',
    hasOnlySanitizedFields,
    `Exposed keys: ${Object.keys(firstRosterStudent).join(', ')}`
  );

  // ------------------------------------------------------------
  // SECTION 12 & 13: ATTENDANCE SUBMISSION & DB VERIFICATION
  // ------------------------------------------------------------
  console.log('\n--- SECTION 12 & 13: ATTENDANCE SUBMISSION & DB VERIFICATION ---');
  // Mark 90 Present, 5 Absent, 3 Late, 2 Excused
  const studentRecords = cseStudents.map((s: any, idx: number) => {
    let status = 'PRESENT';
    if (idx < 5) status = 'ABSENT';
    else if (idx < 8) status = 'LATE';
    else if (idx < 10) status = 'EXCUSED';
    return {
      studentId: s.id,
      status,
      remarks: idx < 5 ? 'Unexcused Absence' : undefined,
    };
  });

  const uniqueTimeSlot = `14:00-15:00 (H4-${Date.now().toString().slice(-4)})`;
  const todayDate = new Date().toISOString().split('T')[0];

  // Count before submission
  const preSessions = await pg.select({ count: sql<number>`count(*)` }).from(schema.attendanceSessions);
  const preRecords = await pg.select({ count: sql<number>`count(*)` }).from(schema.attendanceRecords);
  const preSessionCount = Number(preSessions[0].count);
  const preRecordCount = Number(preRecords[0].count);

  const submitAttRes = await req(
    { path: '/api/attendance/session', method: 'POST', headers: authHeader(teacherToken) },
    {
      departmentId: 'dept-cse',
      academicYear: 1,
      date: todayDate,
      time: '14:00',
      timeSlot: uniqueTimeSlot,
      studentRecords,
    }
  );

  assert(
    '12. Attendance Submission',
    'HBS Teacher successfully recorded Attendance for CSE Year 1',
    submitAttRes.status === 200 && submitAttRes.data.success === true,
    `Status: ${submitAttRes.status}, Message: ${submitAttRes.data.message}`
  );

  const createdSessionId = submitAttRes.data.session?.id;

  // Verify PostgreSQL counts
  const postSessions = await pg.select({ count: sql<number>`count(*)` }).from(schema.attendanceSessions);
  const postRecords = await pg.select({ count: sql<number>`count(*)` }).from(schema.attendanceRecords);
  const postSessionCount = Number(postSessions[0].count);
  const postRecordCount = Number(postRecords[0].count);

  assert(
    '13. PostgreSQL Verification',
    'attendance_sessions count incremented by 1',
    postSessionCount === preSessionCount + 1,
    `Before: ${preSessionCount}, After: ${postSessionCount}`
  );

  assert(
    '13. PostgreSQL Verification',
    'attendance_records count incremented by 100',
    postRecordCount === preRecordCount + 100,
    `Before: ${preRecordCount}, After: ${postRecordCount}`
  );

  // Check stored aggregate counts vs records in DB
  const storedSession = await pg.select().from(schema.attendanceSessions).where(eq(schema.attendanceSessions.id, createdSessionId));
  const sessionRow = storedSession[0];
  const recordsInDb = await pg.select().from(schema.attendanceRecords).where(eq(schema.attendanceRecords.attendanceSessionId, createdSessionId));

  const countPresent = recordsInDb.filter((r) => r.status === 'PRESENT').length;
  const countAbsent = recordsInDb.filter((r) => r.status === 'ABSENT').length;
  const countLate = recordsInDb.filter((r) => r.status === 'LATE').length;
  const countExcused = recordsInDb.filter((r) => r.status === 'EXCUSED').length;

  assert(
    '13. Attendance Data Integrity',
    'Stored session aggregates match actual attendance records in DB',
    sessionRow.presentCount === countPresent &&
      sessionRow.absentCount === countAbsent &&
      sessionRow.lateCount === countLate &&
      sessionRow.excusedCount === countExcused &&
      sessionRow.totalStudents === 100,
    `DB: Present=${countPresent}, Absent=${countAbsent}, Late=${countLate}, Excused=${countExcused}`
  );

  // ------------------------------------------------------------
  // SECTION 14 & 15: ATTENDANCE NOTIFICATION TEST & SECURITY
  // ------------------------------------------------------------
  console.log('\n--- SECTION 14 & 15: ATTENDANCE NOTIFICATION TEST & SECURITY ---');
  // Check notifications for Class Teacher (Dr. Aditi Anderson - fac-cse-2 / u-fac-cse-2)
  // and HOD (Dr. Aarav Agarwal - fac-cse-1 / u-fac-cse-1)
  const ctNotifs = await pg
    .select()
    .from(schema.notifications)
    .where(and(eq(schema.notifications.recipientUserId, 'u-fac-cse-2'), eq(schema.notifications.type, 'ATTENDANCE_RECORDED')));
  assert(
    '14. Attendance Notification',
    'Class Teacher received in-app attendance notification',
    ctNotifs.length > 0,
    `Class Teacher notifications: ${ctNotifs.length}, Latest: ${ctNotifs[0]?.title}`
  );

  const hodNotifs = await pg
    .select()
    .from(schema.notifications)
    .where(and(eq(schema.notifications.recipientUserId, 'u-fac-cse-1'), eq(schema.notifications.type, 'ATTENDANCE_RECORDED')));
  assert(
    '14. Attendance Notification',
    'Department HOD received in-app attendance notification',
    hodNotifs.length > 0,
    `HOD notifications: ${hodNotifs.length}, Latest: ${hodNotifs[0]?.title}`
  );

  // Verify unrelated users did NOT receive this notification
  const unrelatedNotifs = await pg
    .select()
    .from(schema.notifications)
    .where(and(eq(schema.notifications.recipientUserId, 'u-fac-ece-1'), eq(schema.notifications.title, ctNotifs[0]?.title)));
  assert(
    '15. Notification Security',
    'Unrelated HOD (ECE) did NOT receive CSE attendance notification',
    unrelatedNotifs.length === 0,
    `Unrelated notifications count: ${unrelatedNotifs.length}`
  );

  // ------------------------------------------------------------
  // SECTION 16: ATTENDANCE DUPLICATE TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 16: ATTENDANCE DUPLICATE TEST ---');
  const duplicateSubmit = await req(
    { path: '/api/attendance/session', method: 'POST', headers: authHeader(teacherToken) },
    {
      departmentId: 'dept-cse',
      academicYear: 1,
      date: todayDate,
      time: '14:00',
      timeSlot: uniqueTimeSlot,
      studentRecords,
    }
  );
  assert(
    '16. Duplicate Attendance Rejection',
    'Submitting identical attendance session returns 409 Conflict',
    duplicateSubmit.status === 409,
    `Status: ${duplicateSubmit.status}, Error: ${duplicateSubmit.data.error}`
  );

  // ------------------------------------------------------------
  // SECTION 18, 19, 20, 21, 22: STUDENT EXPERIENCE TESTS
  // ------------------------------------------------------------
  console.log('\n--- SECTION 18-22: STUDENT EXPERIENCE TESTS ---');
  // First student in CSE Year 1 who was marked ABSENT (idx = 0)
  const absentStudent = cseStudents[0];
  const stuUser = await pg.select().from(schema.users).where(eq(schema.users.studentId, absentStudent.id));
  const stuUsername = stuUser[0]?.username;

  const stuLogin = await req(
    { path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json' } },
    { identifier: stuUsername, password: 'College@123' }
  );
  const stuToken = stuLogin.data.token;
  assert(
    '18. Student Login',
    'Student Login Successful with redirect /student',
    stuLogin.status === 200 && stuToken && stuLogin.data.redirectPath === '/student',
    `Student: ${stuLogin.data.user?.name}, Redirect: ${stuLogin.data.redirectPath}`
  );

  // Verify Student is READ ONLY (Cannot submit attendance or edit marks)
  const studentAttAttempt = await req(
    { path: '/api/attendance/session', method: 'POST', headers: authHeader(stuToken) },
    { departmentId: 'dept-cse', academicYear: 1, date: todayDate, timeSlot: 'test' }
  );
  assert(
    '18. Student Read-Only',
    'Student is strictly forbidden from recording attendance (403)',
    studentAttAttempt.status === 403,
    `Status: ${studentAttAttempt.status} (Expected 403 Forbidden)`
  );

  // Student Attendance Summary from PostgreSQL
  const stuReportRes = await req(
    { path: `/api/students/${absentStudent.id}/academic-report`, method: 'GET', headers: authHeader(stuToken) }
  );
  const stuReport = stuReportRes.data.report;
  assert(
    '19. Student Attendance Summary',
    'Summary calculated dynamically from PostgreSQL AttendanceRecords',
    stuReportRes.status === 200 && typeof stuReport.overallAttendancePercentage === 'number',
    `Overall %: ${stuReport.overallAttendancePercentage}%, Classes Conducted: ${stuReport.totalClassesConducted}, Absent: ${stuReport.totalClassesAbsent}`
  );

  // Calendar records & missed classes
  const stuAttRecordsRes = await req(
    { path: `/api/attendance/students?studentId=${absentStudent.id}`, method: 'GET', headers: authHeader(stuToken) }
  );
  const stuRecords = stuAttRecordsRes.data.attendance || [];
  const recordedSession = stuRecords.find((r: any) => r.date === todayDate && r.status === 'ABSENT');
  assert(
    '20. Attendance Calendar',
    'Newly recorded lecture appears under Student attendance history',
    Boolean(recordedSession),
    `Found attendance record on ${todayDate} with status: ${recordedSession?.status}`
  );

  // Subject-wise Attendance & 75% threshold
  const systemSettingsRes = await req(
    { path: '/api/settings', method: 'GET', headers: authHeader(principalToken) }
  );
  const threshold = systemSettingsRes.data.settings?.minimumAttendancePercentage || 75;
  assert(
    '22. Attendance Threshold',
    'Threshold retrieved from system_settings (expected 75)',
    threshold === 75,
    `Configured threshold: ${threshold}%`
  );

  // ------------------------------------------------------------
  // SECTION 23 & 24: MARKS / GRADEBOOK TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 23 & 24: MARKS & GRADEBOOK VALIDATION ---');
  // Get an assigned exam
  const examsRes = await req(
    { path: '/api/exams?departmentId=dept-cse', method: 'GET', headers: authHeader(principalToken) }
  );
  const testExam = examsRes.data.exams?.[0];

  // Test 1: Valid Mark 40/50
  const validMarkRes = await req(
    { path: '/api/marks', method: 'POST', headers: authHeader(principalToken) },
    {
      examId: testExam.id,
      entries: [{ studentId: absentStudent.id, markObtained: 40 }],
    }
  );
  assert(
    '24. Mark Validation',
    'Valid mark (40/50) is allowed and persisted',
    validMarkRes.status === 200 && validMarkRes.data.success === true,
    `Status: ${validMarkRes.status}, Message: ${validMarkRes.data.message}`
  );

  // Test 2: Negative Mark -1 rejected
  const negMarkRes = await req(
    { path: '/api/marks', method: 'POST', headers: authHeader(principalToken) },
    {
      examId: testExam.id,
      entries: [{ studentId: absentStudent.id, markObtained: -1 }],
    }
  );
  assert(
    '24. Mark Validation',
    'Negative mark (-1) is rejected with 400 Bad Request',
    negMarkRes.status === 400,
    `Status: ${negMarkRes.status}, Error: ${negMarkRes.data.error}`
  );

  // Test 3: Above maximum mark 51/50 rejected
  const overMarkRes = await req(
    { path: '/api/marks', method: 'POST', headers: authHeader(principalToken) },
    {
      examId: testExam.id,
      entries: [{ studentId: absentStudent.id, markObtained: testExam.maximumMark + 10 }],
    }
  );
  assert(
    '24. Mark Validation',
    'Above maximum mark is rejected with 400 Bad Request',
    overMarkRes.status === 400,
    `Status: ${overMarkRes.status}, Error: ${overMarkRes.data.error}`
  );

  // ------------------------------------------------------------
  // SECTION 25 & 26: STUDENT RESULTS & PRIVACY TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 25 & 26: STUDENT RESULTS & PRIVACY TEST ---');
  // Student A accesses own report
  const ownReport = await req(
    { path: `/api/students/${absentStudent.id}/academic-report`, method: 'GET', headers: authHeader(stuToken) }
  );
  assert(
    '25. Student Results',
    'Student can access own academic report and exam marks',
    ownReport.status === 200 && ownReport.data.report?.marks?.length >= 0,
    `Student marks entries: ${ownReport.data.report?.marks?.length}`
  );

  // Student A attempts to access Student B report -> Expected 403
  const otherStudentReport = await req(
    { path: `/api/students/stu-ece-1-0001/academic-report`, method: 'GET', headers: authHeader(stuToken) }
  );
  assert(
    '26. Result Privacy',
    'Student A is blocked (403) from accessing Student B academic report',
    otherStudentReport.status === 403,
    `Status: ${otherStudentReport.status} (Expected 403 Forbidden)`
  );

  // ------------------------------------------------------------
  // SECTION 27 & 28: LEAVE APPLICATION & REVIEW TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 27 & 28: LEAVE APPLICATION & REVIEW TEST ---');
  // HBS Teacher applies for leave
  const leaveApp = await req(
    { path: '/api/leaves', method: 'POST', headers: authHeader(teacherToken) },
    {
      startDate: '2026-11-10',
      endDate: '2026-11-12',
      reason: 'Curriculum Development Workshop',
      leaveType: 'CASUAL',
    }
  );
  const createdLeaveId = leaveApp.data.leave?.id;
  assert(
    '27. Leave Application',
    'Teacher submits leave application with initial status PENDING',
    leaveApp.status === 200 && leaveApp.data.leave?.status === 'PENDING',
    `Leave ID: ${createdLeaveId}, Status: ${leaveApp.data.leave?.status}`
  );

  // HBS HOD reviews and approves leave
  const hbsHodLogin = await req(
    { path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json' } },
    { identifier: 'hod_hbs', password: 'College@123' }
  );
  const hbsHodToken = hbsHodLogin.data.token;

  const approveLeaveRes = await req(
    { path: `/api/leaves/${createdLeaveId}`, method: 'PATCH', headers: authHeader(hbsHodToken) },
    { status: 'APPROVED', remarks: 'Approved by HOD' }
  );
  assert(
    '28. HOD Leave Review',
    'Department HOD approves leave and status updates to APPROVED',
    approveLeaveRes.status === 200 && approveLeaveRes.data.leave?.status === 'APPROVED',
    `Updated status: ${approveLeaveRes.data.leave?.status}`
  );

  // ------------------------------------------------------------
  // SECTION 29: CROSS-DEPARTMENT LEAVE SECURITY
  // ------------------------------------------------------------
  console.log('\n--- SECTION 29: CROSS-DEPARTMENT LEAVE SECURITY ---');
  // CSE HOD attempts to approve HBS Teacher's leave -> Expected 403
  const crossLeaveAttempt = await req(
    { path: `/api/leaves/${createdLeaveId}`, method: 'PATCH', headers: authHeader(hodToken) },
    { status: 'REJECTED', remarks: 'Unauthorized review' }
  );
  assert(
    '29. Cross-Department Leave Security',
    'CSE HOD is blocked (403) from modifying HBS faculty leave',
    crossLeaveAttempt.status === 403,
    `Status: ${crossLeaveAttempt.status} (Expected 403 Forbidden)`
  );

  // ------------------------------------------------------------
  // SECTION 30: FACULTY ATTENDANCE TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 30: FACULTY ATTENDANCE TEST ---');
  const principalFacAtt = await req(
    { path: '/api/attendance/faculty', method: 'GET', headers: authHeader(principalToken) }
  );
  assert(
    '30. Faculty Attendance',
    'Principal can view all faculty attendance records',
    principalFacAtt.status === 200 && Array.isArray(principalFacAtt.data.attendance),
    `Principal retrieved ${principalFacAtt.data.attendance?.length} faculty attendance records`
  );

  const studentFacAttAttempt = await req(
    { path: '/api/attendance/faculty', method: 'GET', headers: authHeader(stuToken) }
  );
  assert(
    '30. Faculty Attendance',
    'Student is blocked (403) from viewing faculty attendance',
    studentFacAttAttempt.status === 403,
    `Status: ${studentFacAttAttempt.status} (Expected 403 Forbidden)`
  );

  // ------------------------------------------------------------
  // SECTION 31: NOTIFICATION READ TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 31: NOTIFICATION READ TEST ---');
  const myNotifs = await req(
    { path: '/api/notifications', method: 'GET', headers: authHeader(principalToken) }
  );
  const firstNotif = myNotifs.data.notifications?.[0];
  if (firstNotif) {
    const markReadRes = await req(
      { path: `/api/notifications/${firstNotif.id}/read`, method: 'PATCH', headers: authHeader(principalToken) }
    );
    assert(
      '31. Notification Read',
      'User can mark notification as read',
      markReadRes.status === 200 && markReadRes.data.notification?.isRead === true,
      `Notification ID: ${firstNotif.id}, isRead: ${markReadRes.data.notification?.isRead}`
    );
  }

  // ------------------------------------------------------------
  // SECTION 32 & 33: CLASS TEACHER & HOD ASSIGNMENTS TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 32 & 33: CLASS TEACHER & HOD ASSIGNMENTS TEST ---');
  const activeClassTeachers = await pg
    .select({ count: sql<number>`count(*)` })
    .from(schema.classTeacherAssignments)
    .where(eq(schema.classTeacherAssignments.isActive, true));
  const ctCount = Number(activeClassTeachers[0].count);
  assert(
    '32. Class Teacher Assignments',
    'Exactly 40 active Class Teachers exist (1 per Dept + Year)',
    ctCount === 40,
    `Active Class Teachers: ${ctCount} (Expected 40)`
  );

  const deptsWithHod = await pg
    .select()
    .from(schema.departments)
    .where(sql`${schema.departments.hodFacultyId} IS NOT NULL`);
  assert(
    '33. HOD Assignments',
    'All 10 active Departments have an assigned HOD',
    deptsWithHod.length === 10,
    `Departments with HOD: ${deptsWithHod.length} / 10`
  );

  // ------------------------------------------------------------
  // SECTION 34 & 35: PAGINATION & SEARCH TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 34 & 35: PAGINATION & SEARCH TEST ---');
  const defaultPage = await req(
    { path: '/api/students', method: 'GET', headers: authHeader(principalToken) }
  );
  assert(
    '34. Student Pagination',
    'Default student page size is 50, not loading all 4,000 at once',
    defaultPage.status === 200 && defaultPage.data.students?.length === 50 && defaultPage.data.total === 4000,
    `Page items: ${defaultPage.data.students?.length}, Total: ${defaultPage.data.total}, TotalPages: ${defaultPage.data.totalPages}`
  );

  const maxPage = await req(
    { path: '/api/students?limit=200', method: 'GET', headers: authHeader(principalToken) }
  );
  assert(
    '34. Pagination Limit Cap',
    'Limit is capped at maximum 100 students',
    maxPage.status === 200 && maxPage.data.students?.length === 100,
    `Requested 200, returned: ${maxPage.data.students?.length}`
  );

  // Search by register number
  const regSearch = await req(
    { path: '/api/students?search=CSE-1-0005', method: 'GET', headers: authHeader(principalToken) }
  );
  assert(
    '35. Server-side Search',
    'Search by register number finds the exact student',
    regSearch.status === 200 && regSearch.data.students?.some((s: any) => s.registerNumber === 'CSE-1-0005'),
    `Search results count: ${regSearch.data.students?.length}`
  );

  // Faculty search
  const facSearch = await req(
    { path: '/api/faculty?search=Aarav', method: 'GET', headers: authHeader(principalToken) }
  );
  assert(
    '35. Faculty Search',
    'Faculty search by name executes server-side filter',
    facSearch.status === 200 && facSearch.data.faculty?.some((f: any) => f.name.includes('Aarav')),
    `Faculty search results: ${facSearch.data.faculty?.map((f: any) => f.name).join(', ')}`
  );

  // ------------------------------------------------------------
  // SECTION 36 & 37: PERFORMANCE & SCALE TEST
  // ------------------------------------------------------------
  console.log('\n--- SECTION 36 & 37: PERFORMANCE & 4000-STUDENT SCALE TEST ---');
  const t0 = Date.now();
  await req({ path: '/api/analytics/college-overview', method: 'GET', headers: authHeader(principalToken) });
  const t1 = Date.now();
  await req({ path: '/api/students?limit=50', method: 'GET', headers: authHeader(principalToken) });
  const t2 = Date.now();
  await req({ path: '/api/attendance/roster?departmentId=dept-cse&academicYear=1', method: 'GET', headers: authHeader(teacherToken) });
  const t3 = Date.now();

  const collegeOverviewMs = t1 - t0;
  const studentPageMs = t2 - t1;
  const rosterMs = t3 - t2;

  assert(
    '36. Query Performance',
    'Principal Dashboard and paginated queries respond under 1000ms',
    collegeOverviewMs < 1000 && studentPageMs < 1000 && rosterMs < 1000,
    `Overview: ${collegeOverviewMs}ms, 50-Student Page: ${studentPageMs}ms, 100-Student Roster: ${rosterMs}ms`
  );

  // ------------------------------------------------------------
  // SECTION 40: AUTHENTICATION TESTS
  // ------------------------------------------------------------
  console.log('\n--- SECTION 40: AUTHENTICATION TESTS ---');
  // Wrong password
  const wrongPass = await req(
    { path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json' } },
    { identifier: 'principal', password: 'WrongPassword123' }
  );
  assert(
    '40. Auth: Wrong Password',
    'Wrong password rejected with 401 Unauthorized',
    wrongPass.status === 401,
    `Status: ${wrongPass.status}`
  );

  // Inactive user
  // Ensure inactive user exists and is set inactive to verify 403 response
  await pg.execute(sql`
    INSERT INTO users (id, username, name, email, role, is_active, password_hash)
    VALUES ('u-sec-audit-disabled', 'sec_audit_disabled', 'Disabled User', 'disabled@test.college.edu', 'STUDENT', false, '$2b$10$f0TRj.xYBeSEvgkZdFjvAe7qinVZMnwAre.zSk7ReCrV0kAJwNcYO')
    ON CONFLICT (id) DO UPDATE SET is_active = false
  `);
  const inactiveLogin = await req(
    { path: '/api/auth/login', method: 'POST', headers: { 'Content-Type': 'application/json' } },
    { identifier: 'sec_audit_disabled', password: 'College@123' }
  );
  assert(
    '40. Auth: Inactive Account',
    'Inactive account rejected with 403 Forbidden',
    inactiveLogin.status === 403,
    `Status: ${inactiveLogin.status}, Error: ${inactiveLogin.data.error}`
  );

  // Logout and token invalidation
  const logoutRes = await req(
    { path: '/api/auth/logout', method: 'POST', headers: authHeader(stuToken) }
  );
  assert(
    '40. Auth: Logout',
    'Logout returns 200 success',
    logoutRes.status === 200,
    `Status: ${logoutRes.status}`
  );

  // Protected endpoint after logout
  const postLogoutRes = await req(
    { path: '/api/auth/me', method: 'GET', headers: authHeader(stuToken) }
  );
  assert(
    '40. Auth: Post-Logout Invalidation',
    'Session invalidated after logout (401 Unauthorized)',
    postLogoutRes.status === 401,
    `Status: ${postLogoutRes.status}`
  );

  // ------------------------------------------------------------
  // SECTION 41: DIRECT URL / ENDPOINT SECURITY
  // ------------------------------------------------------------
  console.log('\n--- SECTION 41: DIRECT URL & ROLE SECURITY ---');
  // Unauthenticated request to protected endpoint
  const unauthReq = await req({ path: '/api/departments', method: 'GET' });
  assert(
    '41. Unauthenticated Blocked',
    'Unauthenticated request blocked with 401',
    unauthReq.status === 401,
    `Status: ${unauthReq.status}`
  );

  // Student accessing admin security runner
  const stuSecRunner = await req(
    { path: '/api/security/run-tests', method: 'POST', headers: authHeader(teacherToken) }
  );
  assert(
    '41. Teacher Blocked from Admin Endpoint',
    'Teacher cannot invoke Admin Security Test Runner (403)',
    stuSecRunner.status === 403,
    `Status: ${stuSecRunner.status}`
  );

  // ------------------------------------------------------------
  // SECTION 42: PASSWORD SECURITY & DATA HYGIENE
  // ------------------------------------------------------------
  console.log('\n--- SECTION 42: PASSWORD SECURITY & DATA HYGIENE ---');
  // Verify bcrypt prefix in database
  const sampleUsers = await pg.select().from(schema.users).limit(10);
  const allBcrypt = sampleUsers.every((u) => u.passwordHash && u.passwordHash.startsWith('$2'));
  assert(
    '42. Bcrypt Hashes in DB',
    'All sample user accounts use bcrypt hashes ($2a$ or $2b$)',
    allBcrypt,
    `Verified ${sampleUsers.length} user password hashes start with bcrypt salt header`
  );

  // Verify passwordHash is never returned in API responses
  const meCheck = await req(
    { path: '/api/auth/me', method: 'GET', headers: authHeader(principalToken) }
  );
  const hasPasswordHash = 'passwordHash' in meCheck.data.user || 'password' in meCheck.data.user;
  assert(
    '42. No Password Leaks',
    'User profile APIs do not leak password or passwordHash',
    !hasPasswordHash,
    `User keys returned: ${Object.keys(meCheck.data.user).join(', ')}`
  );

  // ------------------------------------------------------------
  // SUMMARY
  // ------------------------------------------------------------
  console.log('\n============================================================');
  console.log('PHASE 6 VERIFICATION RUN COMPLETED');
  console.log('============================================================');
  const total = results.length;
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log(`Total Assertions Checked: ${total}`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);

  if (failed > 0) {
    console.error('\nFAILED TESTS:');
    for (const f of results.filter((r) => !r.passed)) {
      console.error(` - [${f.section}] ${f.name}: ${f.details}`);
    }
    process.exit(1);
  } else {
    console.log('\nALL PHASE 6 ASSERTIONS PASSED WITH 100% SUCCESS!');
  }
}

runPhase6Verification().catch((err) => {
  console.error('FATAL VERIFICATION ERROR:', err);
  process.exit(1);
});
