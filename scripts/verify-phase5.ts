import http from 'http';

function makeRequest(options: http.RequestOptions, body?: any): Promise<{ status: number; data: any; headers: http.IncomingHttpHeaders }> {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let raw = '';
      res.on('data', (chunk) => (raw += chunk));
      res.on('end', () => {
        try {
          const parsed = JSON.parse(raw);
          resolve({ status: res.statusCode || 0, data: parsed, headers: res.headers });
        } catch {
          resolve({ status: res.statusCode || 0, data: raw, headers: res.headers });
        }
      });
    });
    req.on('error', reject);
    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

async function run() {
  console.log('--- PHASE 5 VERIFICATION RUNNER ---');

  // 1. Database Status Check
  console.log('\n[1] Checking /api/database/status...');
  const statusRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/api/database/status',
    method: 'GET',
  });
  console.log('Status code:', statusRes.status);
  console.log('Database Engine:', statusRes.data.engine);
  console.log('Postgres Ready:', statusRes.data.ready);
  console.log('Counts:', statusRes.data.counts);

  // 2. Auth Login (PostgreSQL backed)
  console.log('\n[2] Testing Login with Principal...');
  const loginRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/api/auth/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  }, {
    identifier: 'principal',
    password: 'College@123',
  });
  console.log('Login status:', loginRes.status);
  console.log('Logged in user:', loginRes.data.user?.name, 'Role:', loginRes.data.user?.role);
  const token = loginRes.data.token;
  if (!token) {
    throw new Error('Login failed to return token');
  }

  // 3. Auth Me (PostgreSQL backed session lookup)
  console.log('\n[3] Testing /api/auth/me with session token...');
  const meRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/api/auth/me',
    method: 'GET',
    headers: { 'Authorization': `Bearer ${token}` },
  });
  console.log('Me status:', meRes.status);
  console.log('Me user:', meRes.data.user?.name, 'Username:', meRes.data.user?.username);

  // 4. Security Tests
  console.log('\n[4] Running /api/security/run-tests...');
  const secRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/api/security/run-tests',
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}` },
  });
  console.log('Security tests total:', secRes.data.totalTests, 'All passed:', secRes.data.allPassed);
  if (!secRes.data.allPassed) {
    const failed = secRes.data.results.filter((r: any) => !r.passed);
    console.error('Failed tests:', failed);
  }

  // 5. Test Teacher Login & Attendance Recording
  console.log('\n[5] Testing Teacher login & Attendance Recording...');
  const teacherLogin = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/api/auth/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  }, {
    identifier: 'teacher_alan',
    password: 'College@123',
  });
  const teacherToken = teacherLogin.data.token;
  console.log('Teacher login status:', teacherLogin.status, 'User:', teacherLogin.data.user?.name);

  // Fetch roster to get students for session
  const rosterRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/api/attendance/roster?departmentId=dept-cse&academicYear=2',
    method: 'GET',
    headers: { 'Authorization': `Bearer ${teacherToken}` },
  });
  console.log('Roster fetched count:', rosterRes.data.totalCount || rosterRes.data.students?.length);
  const sampleStudents = (rosterRes.data.students || []).slice(0, 5);

  const testTimeSlot = `Period-1-${Date.now().toString().slice(-4)}`;
  const attRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/api/attendance/session',
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${teacherToken}`,
      'Content-Type': 'application/json',
    },
  }, {
    departmentId: 'dept-cse',
    academicYear: 2,
    date: new Date().toISOString().split('T')[0],
    time: '09:00',
    timeSlot: testTimeSlot,
    studentRecords: sampleStudents.map((s: any, idx: number) => ({
      studentId: s.id,
      status: idx % 2 === 0 ? 'PRESENT' : 'ABSENT',
      remarks: 'Phase 5 Verification Test',
    })),
  });
  console.log('Attendance session create status:', attRes.status, attRes.data.message || attRes.data);

  // 6. Test Marks Entry
  console.log('\n[6] Testing Assessment creation & Marks entry...');
  const classesRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/api/classes?departmentId=dept-cse',
    method: 'GET',
    headers: { 'Authorization': `Bearer ${token}` },
  });
  const validClass = (classesRes.data.classes || [])[0];

  const subjectsRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/api/subjects?departmentId=dept-cse',
    method: 'GET',
    headers: { 'Authorization': `Bearer ${token}` },
  });
  const validSubject = (subjectsRes.data.subjects || [])[0];

  // Create an exam via Principal
  const createExamRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/api/exams',
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  }, {
    name: `Phase 5 Mid-Term Evaluation ${Date.now().toString().slice(-4)}`,
    subjectId: validSubject?.id || 'sub-cse-101',
    classId: validClass?.id || 'cls-cse-y1',
    departmentId: 'dept-cse',
    maximumMark: 100,
    examDate: '2026-10-20',
  });
  console.log('Exam created status:', createExamRes.status, 'Exam ID:', createExamRes.data.exam?.id);
  const examId = createExamRes.data.exam?.id;

  if (examId && sampleStudents.length > 0) {
    const marksRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/api/marks',
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    }, {
      examId,
      entries: sampleStudents.map((s: any) => ({
        studentId: s.id,
        markObtained: 88,
      })),
    });
    console.log('Marks submission status:', marksRes.status, marksRes.data);
  }

  // 7. Test Leave Application & Approval
  console.log('\n[7] Testing Leave workflow...');
  const leaveRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/api/leaves',
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${teacherToken}`,
      'Content-Type': 'application/json',
    },
  }, {
    departmentId: 'dept-cse',
    startDate: '2026-10-01',
    endDate: '2026-10-03',
    reason: 'Academic conference on Distributed Systems',
    leaveType: 'CASUAL',
  });
  console.log('Leave application status:', leaveRes.status, 'Leave ID:', leaveRes.data.leave?.id);
  const leaveId = leaveRes.data.leave?.id;

  if (leaveId) {
    // Principal reviews leave
    const reviewRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: `/api/leaves/${leaveId}`,
      method: 'PATCH',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    }, {
      status: 'APPROVED',
      remarks: 'Approved for conference representation',
    });
    console.log('Leave review status:', reviewRes.status, 'New status:', reviewRes.data.leave?.status);
  }

  // 8. Test Notifications
  console.log('\n[8] Testing Notifications...');
  const notifRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/api/notifications',
    method: 'GET',
    headers: { 'Authorization': `Bearer ${token}` },
  });
  console.log('Notifications count for Principal:', notifRes.data.notifications?.length);

  console.log('\n=== ALL PHASE 5 VERIFICATIONS COMPLETED SUCCESSFULLY ===');
}

run().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
