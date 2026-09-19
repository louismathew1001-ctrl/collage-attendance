import 'dotenv/config';
import { sql } from 'drizzle-orm';
import { initDatabaseConnection, closeDatabaseConnection, getDb } from './connection.ts';
import * as schema from './schema.ts';
import { buildDemoCollegeDataset } from './demoDataset.ts';

async function chunkInsert<T>(
  items: T[],
  chunkSize: number,
  label: string,
  insertFn: (chunk: T[]) => Promise<any>
) {
  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    await insertFn(chunk);
  }
  console.log(`  ✓ Inserted ${items.length} ${label}`);
}

export async function runDatabaseSeed(options: { force?: boolean } = {}) {
  const startTime = Date.now();
  console.log('====================================================');
  console.log('[SEED] Starting PostgreSQL Demo College Dataset Seeding');
  console.log('====================================================');

  await initDatabaseConnection();
  const db = getDb();

  // 1. SAFETY & IDEMPOTENCY CHECK
  console.log('[1/4] Checking existing database population...');
  const [existingStudents] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.students);
  const [existingUsers] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.users);

  const studentCount = Number(existingStudents?.count || 0);
  const userCount = Number(existingUsers?.count || 0);

  if (studentCount > 0 || userCount > 0) {
    if (!options.force) {
      console.log('----------------------------------------------------');
      console.log(`[SEED] SAFETY ABORT: Database is already seeded!`);
      console.log(`Current counts: ${studentCount} Students, ${userCount} Users.`);
      console.log(`To prevent accidental duplication, seeding was NOT executed.`);
      console.log(`(Pass --force or --reset in development to override.)`);
      console.log('----------------------------------------------------');
      return {
        alreadySeeded: true,
        studentCount,
        userCount,
        durationMs: Date.now() - startTime,
      };
    }

    console.warn(`[SEED] Force/Reset specified. Cleaning existing tables for clean seed...`);
    await db.delete(schema.notifications);
    await db.delete(schema.rosterChangeRequests);
    await db.delete(schema.facultyLeaveApplications);
    await db.delete(schema.marks);
    await db.delete(schema.exams);
    await db.delete(schema.facultyAttendance);
    await db.delete(schema.attendanceRecords);
    await db.delete(schema.attendanceSessions);
    await db.delete(schema.classTeacherAssignments);
    await db.delete(schema.facultyAssignments);
    await db.delete(schema.students);
    await db.delete(schema.faculty);
    await db.delete(schema.sessions);
    await db.delete(schema.users);
    await db.delete(schema.subjects);
    await db.delete(schema.classes);
    // Break HOD circular reference before deleting departments
    await db.update(schema.departments).set({ hodFacultyId: null });
    await db.delete(schema.departments);
    console.log('  ✓ Cleaned all domain tables.');
  }

  // 2. GENERATE DEMO DATASET
  console.log('[2/4] Generating institutional demo dataset in memory...');
  const data = buildDemoCollegeDataset();
  console.log(`  - Departments: ${data.departments.length}`);
  console.log(`  - Classes: ${data.classes.length}`);
  console.log(`  - Subjects: ${data.subjects.length}`);
  console.log(`  - Faculty: ${data.faculty.length} (including Principal)`);
  console.log(`  - Students: ${data.students.length}`);
  console.log(`  - Users: ${data.users.length}`);

  // 3. EXECUTE BATCH INSERTS IN DEPENDENCY-SAFE ORDER
  console.log('[3/4] Inserting records into PostgreSQL...');

  // 3.1 System Settings Baseline
  await db
    .insert(schema.systemSettings)
    .values({
      key: 'minimum_attendance_percentage',
      value: '75',
      description: 'Minimum required student attendance percentage threshold',
      category: 'ATTENDANCE',
    })
    .onConflictDoNothing();
  console.log('  ✓ System setting minimum_attendance_percentage = 75 verified.');

  // 3.2 Departments (insert without HOD initially)
  await chunkInsert(data.departments, 50, 'departments', async (chunk) => {
    await db.insert(schema.departments).values(
      chunk.map((d) => ({
        id: d.id,
        code: d.code,
        name: d.name,
        hodFacultyId: null,
        established: d.established,
        location: d.location,
        isActive: d.isActive,
      }))
    );
  });

  // 3.3 Classes (40 classes)
  await chunkInsert(data.classes, 50, 'classes', async (chunk) => {
    await db.insert(schema.classes).values(
      chunk.map((c) => ({
        id: c.id,
        name: c.name,
        departmentId: c.departmentId,
        semester: c.semester,
        year: c.year,
        yearLabel: c.yearLabel,
        section: c.section,
        academicYear: c.academicYear,
        isActive: c.isActive,
      }))
    );
  });

  // 3.4 Subjects (60 subjects)
  await chunkInsert(data.subjects, 50, 'subjects', async (chunk) => {
    await db.insert(schema.subjects).values(
      chunk.map((s) => ({
        id: s.id,
        code: s.code,
        name: s.name,
        departmentId: s.departmentId,
        semester: s.semester,
        credits: s.credits,
        isActive: s.isActive,
      }))
    );
  });

  // 3.5 Staff Users (Principal + 60 Faculty = 61 users)
  const staffUsers = data.users.filter((u) => u.role !== 'STUDENT');
  await chunkInsert(staffUsers, 50, 'staff user accounts', async (chunk) => {
    await db.insert(schema.users).values(
      chunk.map((u) => ({
        id: u.id,
        username: u.username,
        name: u.name,
        email: u.email,
        role: u.role,
        facultyPosition: u.facultyPosition || null,
        departmentId: u.departmentId || null,
        facultyId: u.facultyId || null,
        studentId: null,
        isActive: u.isActive,
        passwordHash: u.passwordHash,
        additionalPasswordHashes: u.additionalPasswordHashes || null,
      }))
    );
  });

  // 3.6 Faculty Profiles (61 faculty)
  await chunkInsert(data.faculty, 50, 'faculty profiles', async (chunk) => {
    await db.insert(schema.faculty).values(
      chunk.map((f) => ({
        id: f.id,
        userId: f.userId,
        employeeId: f.employeeId,
        name: f.name,
        email: f.email,
        phone: f.phone,
        departmentId: f.departmentId,
        position: f.position,
        qualification: f.qualification,
        designation: f.designation,
        joiningDate: f.joiningDate,
        subjectId: f.subjectId,
        subjectName: f.subjectName,
        subjectCode: f.subjectCode,
        isActive: f.isActive,
      }))
    );
  });

  // 3.7 Update Departments with HOD IDs
  for (const h of data.hodUpdates) {
    await db
      .update(schema.departments)
      .set({ hodFacultyId: h.hodFacultyId })
      .where(sql`${schema.departments.id} = ${h.departmentId}`);
  }
  console.log(`  ✓ Updated ${data.hodUpdates.length} active department HOD references.`);

  // 3.8 Class Teacher Assignments (40 active assignments)
  await chunkInsert(data.classTeacherAssignments, 50, 'class teacher assignments', async (chunk) => {
    await db.insert(schema.classTeacherAssignments).values(
      chunk.map((ct) => ({
        id: ct.id,
        facultyId: ct.facultyId,
        departmentId: ct.departmentId,
        academicYear: ct.academicYear,
        academicSession: ct.academicSession,
        isActive: ct.isActive,
      }))
    );
  });

  // 3.9 Faculty Assignments (Teaching load & marks authorization)
  await chunkInsert(data.facultyAssignments, 50, 'faculty assignments', async (chunk) => {
    await db.insert(schema.facultyAssignments).values(
      chunk.map((fa) => ({
        id: fa.id,
        facultyId: fa.facultyId,
        departmentId: fa.departmentId,
        classId: fa.classId,
        subjectId: fa.subjectId,
        isActive: fa.isActive,
      }))
    );
  });

  // 3.10 Student User Accounts (4,000 users in batches of 250)
  const studentUsers = data.users.filter((u) => u.role === 'STUDENT');
  await chunkInsert(studentUsers, 250, 'student user accounts', async (chunk) => {
    await db.insert(schema.users).values(
      chunk.map((u) => ({
        id: u.id,
        username: u.username,
        name: u.name,
        email: u.email,
        role: u.role,
        facultyPosition: null,
        departmentId: u.departmentId || null,
        facultyId: null,
        studentId: u.studentId || null,
        isActive: u.isActive,
        passwordHash: u.passwordHash,
        additionalPasswordHashes: u.additionalPasswordHashes || null,
      }))
    );
  });

  // 3.11 Student Profiles (4,000 students in batches of 250)
  await chunkInsert(data.students, 250, 'student profiles', async (chunk) => {
    await db.insert(schema.students).values(
      chunk.map((s) => ({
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
        isActive: s.isActive,
      }))
    );
  });

  // 3.12 Exams (4 representative exams)
  await chunkInsert(data.exams, 50, 'exams', async (chunk) => {
    await db.insert(schema.exams).values(
      chunk.map((e) => ({
        id: e.id,
        name: e.name,
        subjectId: e.subjectId,
        classId: e.classId,
        departmentId: e.departmentId,
        maximumMark: e.maximumMark,
        examDate: e.examDate,
        createdByFacultyId: e.createdByFacultyId,
        isPublished: e.isPublished,
      }))
    );
  });

  // 3.13 Marks (100 representative student marks)
  await chunkInsert(data.marks, 100, 'marks', async (chunk) => {
    await db.insert(schema.marks).values(
      chunk.map((m) => ({
        id: m.id,
        studentId: m.studentId,
        examId: m.examId,
        markObtained: m.markObtained,
        enteredByFacultyId: m.enteredByFacultyId,
      }))
    );
  });

  // 3.14 Attendance Sessions (4 representative sessions with non-empty time slots)
  await chunkInsert(data.attendanceSessions, 50, 'attendance sessions', async (chunk) => {
    await db.insert(schema.attendanceSessions).values(
      chunk.map((s) => ({
        id: s.id,
        facultyId: s.facultyId,
        departmentId: s.departmentId,
        classId: s.classId,
        academicYear: s.academicYear,
        subjectId: s.subjectId,
        attendanceDate: s.attendanceDate,
        attendanceTime: s.attendanceTime,
        timeSlot: s.timeSlot,
        totalStudents: s.totalStudents,
        presentCount: s.presentCount,
        absentCount: s.absentCount,
        lateCount: s.lateCount,
        excusedCount: s.excusedCount,
        createdBy: s.createdBy,
      }))
    );
  });

  // 3.15 Attendance Records (Normalized: 400 records)
  await chunkInsert(data.attendanceRecords, 100, 'attendance records', async (chunk) => {
    await db.insert(schema.attendanceRecords).values(
      chunk.map((r) => ({
        id: r.id,
        attendanceSessionId: r.attendanceSessionId,
        studentId: r.studentId,
        status: r.status,
        markedAt: r.markedAt,
        remarks: r.remarks || null,
      }))
    );
  });

  // 3.16 Faculty Attendance (20 records)
  await chunkInsert(data.facultyAttendance, 50, 'faculty attendance records', async (chunk) => {
    await db.insert(schema.facultyAttendance).values(
      chunk.map((fa) => ({
        id: fa.id,
        facultyId: fa.facultyId,
        date: fa.date,
        status: fa.status,
        remarks: fa.remarks || null,
      }))
    );
  });

  // 3.17 Leave Applications (6 records)
  await chunkInsert(data.leaveApplications, 50, 'faculty leave applications', async (chunk) => {
    await db.insert(schema.facultyLeaveApplications).values(
      chunk.map((l) => ({
        id: l.id,
        facultyId: l.facultyId,
        departmentId: l.departmentId,
        startDate: l.startDate,
        endDate: l.endDate,
        reason: l.reason,
        leaveType: l.leaveType,
        status: l.status,
        reviewedByFacultyId: l.reviewedByFacultyId || null,
        reviewRemarks: l.reviewRemarks || null,
      }))
    );
  });

  // 3.18 Notifications (8 records)
  await chunkInsert(data.notifications, 50, 'notifications', async (chunk) => {
    await db.insert(schema.notifications).values(
      chunk.map((n) => ({
        id: n.id,
        recipientUserId: n.recipientUserId,
        recipientFacultyId: n.recipientFacultyId,
        type: n.type,
        title: n.title,
        message: n.message,
        attendanceSessionId: n.attendanceSessionId || null,
        isRead: n.isRead,
      }))
    );
  });

  const durationMs = Date.now() - startTime;
  console.log('====================================================');
  console.log(`[SEED] Insertion completed in ${(durationMs / 1000).toFixed(2)}s`);
  console.log('====================================================');

  return {
    alreadySeeded: false,
    durationMs,
    data,
  };
}

export const seedDatabase = runDatabaseSeed;

// Standalone execution handler
if (process.argv[1]?.endsWith('seed.ts')) {
  const force = process.argv.includes('--force') || process.argv.includes('--reset');
  runDatabaseSeed({ force })
    .then(async () => {
      await closeDatabaseConnection();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[SEED] Fatal error seeding PostgreSQL database:', err);
      await closeDatabaseConnection();
      process.exit(1);
    });
}
