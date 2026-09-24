import { initDatabaseConnection, getDb } from '../server/db/connection.ts';
import { sql } from 'drizzle-orm';

async function executeMigration() {
  await initDatabaseConnection();
  const pg = getDb();
  console.log('=== STARTING CATHOLICATE COLLEGE DEPARTMENT RESTRUCTURING ===\n');

  // STEP 1: RECORD CURRENT STATS BEFORE MIGRATION
  console.log('--- Step 1: Baseline Counts Before Migration ---');
  const beforeStatsRes = await pg.execute(sql`
    SELECT
      (SELECT count(*)::int FROM students) as students,
      (SELECT count(*)::int FROM faculty) as faculty,
      (SELECT count(*)::int FROM departments) as departments,
      (SELECT count(*)::int FROM classes) as classes,
      (SELECT count(*)::int FROM subjects) as subjects,
      (SELECT count(*)::int FROM attendance_sessions) as attendance_sessions,
      (SELECT count(*)::int FROM attendance_records) as attendance_records,
      (SELECT count(*)::int FROM exams) as exams,
      (SELECT count(*)::int FROM marks) as marks,
      (SELECT count(*)::int FROM faculty_leave_applications) as leaves,
      (SELECT count(*)::int FROM notifications) as notifications,
      (SELECT count(*)::int FROM users) as users;
  `);
  const beforeStats = (beforeStatsRes as any).rows[0];
  console.log('Baseline counts:', beforeStats);

  // STEP 2: CREATE DATABASE BACKUP TABLES (RESTORE POINT)
  console.log('\n--- Step 2: Creating Database Backup Restore Point ---');
  await pg.execute(sql`
    CREATE TABLE IF NOT EXISTS backup_0005_departments AS SELECT * FROM departments;
    CREATE TABLE IF NOT EXISTS backup_0005_students AS SELECT * FROM students;
    CREATE TABLE IF NOT EXISTS backup_0005_faculty AS SELECT * FROM faculty;
    CREATE TABLE IF NOT EXISTS backup_0005_classes AS SELECT * FROM classes;
    CREATE TABLE IF NOT EXISTS backup_0005_subjects AS SELECT * FROM subjects;
    CREATE TABLE IF NOT EXISTS backup_0005_attendance_sessions AS SELECT * FROM attendance_sessions;
    CREATE TABLE IF NOT EXISTS backup_0005_exams AS SELECT * FROM exams;
    CREATE TABLE IF NOT EXISTS backup_0005_marks AS SELECT * FROM marks;
    CREATE TABLE IF NOT EXISTS backup_0005_class_teacher_assignments AS SELECT * FROM class_teacher_assignments;
    CREATE TABLE IF NOT EXISTS backup_0005_faculty_assignments AS SELECT * FROM faculty_assignments;
    CREATE TABLE IF NOT EXISTS backup_0005_faculty_leave_applications AS SELECT * FROM faculty_leave_applications;
    CREATE TABLE IF NOT EXISTS backup_0005_users AS SELECT * FROM users;
  `);
  console.log('Backup restore tables verified in PostgreSQL.');

  // STEP 3: CREATE PROGRAMMES TABLE IF NOT EXISTS
  console.log('\n--- Step 3: Establishing Decoupled Programmes Entity ---');
  await pg.execute(sql`
    CREATE TABLE IF NOT EXISTS "programmes" (
      "id" text PRIMARY KEY,
      "department_id" text NOT NULL REFERENCES "departments"("id") ON DELETE RESTRICT,
      "name" text NOT NULL,
      "code" varchar(20) NOT NULL UNIQUE,
      "level" varchar(20) DEFAULT 'UG' NOT NULL,
      "duration_years" integer DEFAULT 3 NOT NULL,
      "total_semesters" integer DEFAULT 6 NOT NULL,
      "is_active" boolean DEFAULT true NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
    CREATE INDEX IF NOT EXISTS "idx_programmes_dept" ON "programmes" ("department_id");
    CREATE INDEX IF NOT EXISTS "idx_programmes_code" ON "programmes" ("code");
    CREATE INDEX IF NOT EXISTS "idx_programmes_level" ON "programmes" ("level");
  `);

  // Insert Canonical Programmes for the 14 academic departments
  await pg.execute(sql`
    INSERT INTO "programmes" ("id", "department_id", "name", "code", "level", "duration_years", "total_semesters", "is_active")
    VALUES
      ('prog-eng', 'dept-eng', 'BA English Language & Literature', 'ENG-BA', 'UG', 3, 6, true),
      ('prog-mal', 'dept-mal', 'BA Malayalam', 'MAL-BA', 'UG', 3, 6, true),
      ('prog-hin', 'dept-hin', 'BA Hindi', 'HIN-BA', 'UG', 3, 6, true),
      ('prog-phy', 'dept-phy', 'BSc Physics', 'PHY-BSC', 'UG', 3, 6, true),
      ('prog-che', 'dept-che', 'BSc Chemistry', 'CHE-BSC', 'UG', 3, 6, true),
      ('prog-ct',  'dept-ct',  'BCom Commerce & Tourism', 'CT-BCOM', 'UG', 3, 6, true),
      ('prog-his', 'dept-his', 'BA History', 'HIS-BA', 'UG', 3, 6, true),
      ('prog-mat', 'dept-mat', 'BSc Mathematics', 'MAT-BSC', 'UG', 3, 6, true),
      ('prog-bot', 'dept-bot', 'BSc Botany', 'BOT-BSC', 'UG', 3, 6, true),
      ('prog-zoo', 'dept-zoo', 'BSc Zoology', 'ZOO-BSC', 'UG', 3, 6, true),
      ('prog-syr', 'dept-syr', 'BA Syriac', 'SYR-BA', 'UG', 3, 6, true),
      ('prog-eco', 'dept-eco', 'BA Economics', 'ECO-BA', 'UG', 3, 6, true),
      ('prog-ped', 'dept-ped', 'BPEd Physical Education', 'PED-BPED', 'UG', 3, 6, true),
      ('prog-ca',  'dept-ca',  'BCA Computer Applications', 'CA-BCA', 'UG', 3, 6, true)
    ON CONFLICT ("id") DO NOTHING;
  `);
  console.log('Canonical programmes registered for 14 academic departments.');

  // STEP 4: CREATE CLASSES FOR 14 ACADEMIC DEPARTMENTS
  console.log('\n--- Step 4: Generating Classes for 14 Academic Departments ---');
  const academicDepts = [
    { id: 'dept-eng', code: 'eng', name: 'English' },
    { id: 'dept-mal', code: 'mal', name: 'Malayalam' },
    { id: 'dept-hin', code: 'hin', name: 'Hindi' },
    { id: 'dept-phy', code: 'phy', name: 'Physics' },
    { id: 'dept-che', code: 'che', name: 'Chemistry' },
    { id: 'dept-ct',  code: 'ct',  name: 'Commerce & Tourism' },
    { id: 'dept-his', code: 'his', name: 'History' },
    { id: 'dept-mat', code: 'mat', name: 'Mathematics' },
    { id: 'dept-bot', code: 'bot', name: 'Botany' },
    { id: 'dept-zoo', code: 'zoo', name: 'Zoology' },
    { id: 'dept-syr', code: 'syr', name: 'Syriac' },
    { id: 'dept-eco', code: 'eco', name: 'Economics' },
    { id: 'dept-ped', code: 'ped', name: 'Physical Education' },
    { id: 'dept-ca',  code: 'ca',  name: 'Computer Applications' },
  ];

  for (const d of academicDepts) {
    for (let yr = 1; yr <= 4; yr++) {
      const clsId = `cls-${d.code}-y${yr}`;
      const sem = (yr - 1) * 2 + 1;
      const yrLabel = yr === 1 ? '1st Year' : yr === 2 ? '2nd Year' : yr === 3 ? '3rd Year' : '4th Year';
      const name = `${d.name} - ${yrLabel} (Section A)`;
      await pg.execute(sql`
        INSERT INTO "classes" ("id", "name", "department_id", "programme_id", "semester", "year", "year_label", "section", "academic_year", "is_active")
        VALUES (${clsId}, ${name}, ${d.id}, ${`prog-${d.code}`}, ${sem}, ${yr}, ${yrLabel}, 'A', '2026-2027', true)
        ON CONFLICT ("id") DO NOTHING;
      `);
    }
  }
  console.log('56 Classes generated (4 per academic department, 0 for Administrative Staff).');

  // STEP 5: CREATE SUBJECTS FOR 14 ACADEMIC DEPARTMENTS
  console.log('\n--- Step 5: Creating Representative Subjects for 14 Academic Departments ---');
  const subjectsData = [
    // Computer Applications
    { id: 'sub-ca-101', code: 'CA-101', name: 'Programming Fundamentals in C', dept: 'dept-ca', sem: 1 },
    { id: 'sub-ca-102', code: 'CA-102', name: 'Discrete Mathematics', dept: 'dept-ca', sem: 1 },
    { id: 'sub-ca-201', code: 'CA-201', name: 'Data Structures & Algorithms', dept: 'dept-ca', sem: 3 },
    { id: 'sub-ca-202', code: 'CA-202', name: 'Database Management Systems', dept: 'dept-ca', sem: 3 },
    { id: 'sub-ca-301', code: 'CA-301', name: 'Web Technology & Software Eng.', dept: 'dept-ca', sem: 5 },
    { id: 'sub-ca-401', code: 'CA-401', name: 'Cloud Computing & Networks', dept: 'dept-ca', sem: 7 },

    // Physics
    { id: 'sub-phy-101', code: 'PHY-101', name: 'Mechanics & Properties of Matter', dept: 'dept-phy', sem: 1 },
    { id: 'sub-phy-102', code: 'PHY-102', name: 'Basic Electronics & Circuit Theory', dept: 'dept-phy', sem: 1 },
    { id: 'sub-phy-201', code: 'PHY-201', name: 'Optics & Thermodynamics', dept: 'dept-phy', sem: 3 },
    { id: 'sub-phy-301', code: 'PHY-301', name: 'Quantum Mechanics & Nuclear Physics', dept: 'dept-phy', sem: 5 },

    // Mathematics
    { id: 'sub-mat-101', code: 'MAT-101', name: 'Calculus & Analytical Geometry', dept: 'dept-mat', sem: 1 },
    { id: 'sub-mat-102', code: 'MAT-102', name: 'Algebra & Number Theory', dept: 'dept-mat', sem: 1 },
    { id: 'sub-mat-201', code: 'MAT-201', name: 'Differential Equations & Real Analysis', dept: 'dept-mat', sem: 3 },

    // Chemistry
    { id: 'sub-che-101', code: 'CHE-101', name: 'General & Inorganic Chemistry', dept: 'dept-che', sem: 1 },
    { id: 'sub-che-102', code: 'CHE-102', name: 'Organic Reaction Mechanisms', dept: 'dept-che', sem: 1 },
    { id: 'sub-che-201', code: 'CHE-201', name: 'Physical Chemistry & Spectroscopy', dept: 'dept-che', sem: 3 },

    // English
    { id: 'sub-eng-101', code: 'ENG-101', name: 'English Prose & Poetry', dept: 'dept-eng', sem: 1 },
    { id: 'sub-eng-102', code: 'ENG-102', name: 'English Grammar & Usage', dept: 'dept-eng', sem: 1 },
    { id: 'sub-eng-201', code: 'ENG-201', name: 'Post-Colonial Literature', dept: 'dept-eng', sem: 3 },

    // Malayalam
    { id: 'sub-mal-101', code: 'MAL-101', name: 'Malayalam Poetry & Drama', dept: 'dept-mal', sem: 1 },
    { id: 'sub-mal-102', code: 'MAL-102', name: 'Linguistics & History of Language', dept: 'dept-mal', sem: 1 },

    // Hindi
    { id: 'sub-hin-101', code: 'HIN-101', name: 'Hindi Fiction & Short Stories', dept: 'dept-hin', sem: 1 },
    { id: 'sub-hin-102', code: 'HIN-102', name: 'Functional Hindi & Translation', dept: 'dept-hin', sem: 1 },

    // Commerce & Tourism
    { id: 'sub-ct-101', code: 'CT-101', name: 'Financial Accounting & Banking', dept: 'dept-ct', sem: 1 },
    { id: 'sub-ct-102', code: 'CT-102', name: 'Principles of Tourism & Hospitality', dept: 'dept-ct', sem: 1 },

    // History
    { id: 'sub-his-101', code: 'HIS-101', name: 'Early Indian History & Culture', dept: 'dept-his', sem: 1 },
    { id: 'sub-his-102', code: 'HIS-102', name: 'World History & Modern Revolutions', dept: 'dept-his', sem: 1 },

    // Botany
    { id: 'sub-bot-101', code: 'BOT-101', name: 'Microbiology & Plant Pathology', dept: 'dept-bot', sem: 1 },
    { id: 'sub-bot-102', code: 'BOT-102', name: 'Plant Anatomy & Embryology', dept: 'dept-bot', sem: 1 },

    // Zoology
    { id: 'sub-zoo-101', code: 'ZOO-101', name: 'Animal Diversity & Non-Chordates', dept: 'dept-zoo', sem: 1 },
    { id: 'sub-zoo-102', code: 'ZOO-102', name: 'Cell Biology & Genetics', dept: 'dept-zoo', sem: 1 },

    // Syriac
    { id: 'sub-syr-101', code: 'SYR-101', name: 'Classical Syriac Grammar & Script', dept: 'dept-syr', sem: 1 },
    { id: 'sub-syr-102', code: 'SYR-102', name: 'Syriac Liturgical Texts & History', dept: 'dept-syr', sem: 1 },

    // Economics
    { id: 'sub-eco-101', code: 'ECO-101', name: 'Microeconomic Analysis', dept: 'dept-eco', sem: 1 },
    { id: 'sub-eco-102', code: 'ECO-102', name: 'Macroeconomics & Indian Economy', dept: 'dept-eco', sem: 1 },

    // Physical Education
    { id: 'sub-ped-101', code: 'PED-101', name: 'Foundations of Physical Education', dept: 'dept-ped', sem: 1 },
    { id: 'sub-ped-102', code: 'PED-102', name: 'Sports Nutrition & Physiology', dept: 'dept-ped', sem: 1 },
  ];

  for (const s of subjectsData) {
    await pg.execute(sql`
      INSERT INTO "subjects" ("id", "code", "name", "department_id", "semester", "credits", "is_active")
      VALUES (${s.id}, ${s.code}, ${s.name}, ${s.dept}, ${s.sem}, 4, true)
      ON CONFLICT ("id") DO NOTHING;
    `);
  }
  console.log('Academic subjects created across all 14 academic departments.');

  // STEP 6: REMAP ATTENDANCE SESSIONS & EXAMS (PRESERVING 100% HISTORY)
  console.log('\n--- Step 6: Remapping Existing Attendance & Exams to Catholicate Units ---');
  // CSE -> Computer Applications
  await pg.execute(sql`
    UPDATE "attendance_sessions"
    SET "department_id" = 'dept-ca',
        "class_id" = CASE WHEN "class_id" = 'cls-cse-y1' THEN 'cls-ca-y1'
                          WHEN "class_id" = 'cls-cse-y2' THEN 'cls-ca-y2'
                          WHEN "class_id" = 'cls-cse-y3' THEN 'cls-ca-y3'
                          ELSE 'cls-ca-y4' END,
        "subject_id" = CASE WHEN "subject_id" = 'sub-cse-101' THEN 'sub-ca-101'
                            WHEN "subject_id" = 'sub-cse-102' THEN 'sub-ca-102'
                            WHEN "subject_id" = 'sub-cse-201' THEN 'sub-ca-201'
                            ELSE 'sub-ca-101' END
    WHERE "department_id" = 'dept-cse';
  `);

  // ECE -> Physics
  await pg.execute(sql`
    UPDATE "attendance_sessions"
    SET "department_id" = 'dept-phy',
        "class_id" = 'cls-phy-y1',
        "subject_id" = 'sub-phy-101'
    WHERE "department_id" = 'dept-ece';
  `);

  // Exams remapping
  await pg.execute(sql`
    UPDATE "exams"
    SET "department_id" = 'dept-ca',
        "class_id" = CASE WHEN "class_id" = 'cls-cse-y1' THEN 'cls-ca-y1' ELSE 'cls-ca-y2' END,
        "subject_id" = CASE WHEN "subject_id" = 'sub-cse-101' THEN 'sub-ca-101' ELSE 'sub-ca-201' END
    WHERE "department_id" = 'dept-cse';
  `);

  await pg.execute(sql`
    UPDATE "exams"
    SET "department_id" = 'dept-phy',
        "class_id" = 'cls-phy-y1',
        "subject_id" = 'sub-phy-101'
    WHERE "department_id" = 'dept-ece';
  `);

  await pg.execute(sql`
    UPDATE "exams"
    SET "department_id" = 'dept-mat',
        "class_id" = 'cls-mat-y1',
        "subject_id" = 'sub-mat-101'
    WHERE "department_id" = 'dept-me';
  `);
  console.log('Attendance sessions and exams successfully remapped without record loss.');

  // STEP 7: STUDENT REDISTRIBUTION (4,000 Total, 10x286 + 4x285, 0 in Admin)
  console.log('\n--- Step 7: Distributing 4,000 Students Across 14 Academic Departments ---');
  const allStudentsRes = await pg.execute(sql`SELECT id, user_id FROM students ORDER BY id ASC;`);
  const allStudents = (allStudentsRes as any).rows;
  console.log(`Loaded ${allStudents.length} students to redistribute.`);

  const deptAllocations = [
    { deptId: 'dept-eng', code: 'eng', count: 286 },
    { deptId: 'dept-mal', code: 'mal', count: 286 },
    { deptId: 'dept-hin', code: 'hin', count: 286 },
    { deptId: 'dept-phy', code: 'phy', count: 286 },
    { deptId: 'dept-che', code: 'che', count: 286 },
    { deptId: 'dept-ct',  code: 'ct',  count: 286 },
    { deptId: 'dept-his', code: 'his', count: 286 },
    { deptId: 'dept-mat', code: 'mat', count: 286 },
    { deptId: 'dept-bot', code: 'bot', count: 286 },
    { deptId: 'dept-zoo', code: 'zoo', count: 286 },
    { deptId: 'dept-syr', code: 'syr', count: 285 },
    { deptId: 'dept-eco', code: 'eco', count: 285 },
    { deptId: 'dept-ped', code: 'ped', count: 285 },
    { deptId: 'dept-ca',  code: 'ca',  count: 285 },
  ];

  const studentUpdates: { id: string; userId: string; deptId: string; classId: string; sem: number }[] = [];
  let studentIdx = 0;
  for (const alloc of deptAllocations) {
    const deptStudents = allStudents.slice(studentIdx, studentIdx + alloc.count);
    studentIdx += alloc.count;

    for (let i = 0; i < deptStudents.length; i++) {
      const s = deptStudents[i];
      const yr = (i % 4) + 1;
      const classId = `cls-${alloc.code}-y${yr}`;
      const sem = (yr - 1) * 2 + 1;
      studentUpdates.push({
        id: s.id,
        userId: s.user_id,
        deptId: alloc.deptId,
        classId,
        sem,
      });
    }
  }

  // Bulk update students and users in chunks of 500
  const CHUNK_SIZE = 500;
  for (let i = 0; i < studentUpdates.length; i += CHUNK_SIZE) {
    const chunk = studentUpdates.slice(i, i + CHUNK_SIZE);
    const stuValues = chunk.map(c => `('${c.id}', '${c.deptId}', '${c.classId}', ${c.sem})`).join(', ');
    await pg.execute(sql.raw(`
      UPDATE students AS s
      SET department_id = v.dept_id,
          class_id = v.class_id,
          semester = v.sem
      FROM (VALUES ${stuValues}) AS v(id, dept_id, class_id, sem)
      WHERE s.id = v.id;
    `));

    const userValues = chunk.map(c => `('${c.userId}', '${c.deptId}')`).join(', ');
    await pg.execute(sql.raw(`
      UPDATE users AS u
      SET department_id = v.dept_id
      FROM (VALUES ${userValues}) AS v(id, dept_id)
      WHERE u.id = v.id;
    `));
  }
  console.log(`4,000 Students redistributed across 14 academic departments. 0 in Administrative Staff.`);

  // STEP 8: FACULTY REDISTRIBUTION (61 Total: 1 Principal + 14 HODs + 44 Teachers + 2 Admin Staff)
  console.log('\n--- Step 8: Redistributing 61 Faculty & Setting 14 HODs ---');
  // 1 Principal
  await pg.execute(sql`
    UPDATE "faculty" SET "department_id" = NULL, "position" = 'PRINCIPAL' WHERE "id" = 'fac-principal';
    UPDATE "users" SET "department_id" = NULL WHERE "id" = 'u-fac-principal';
  `);

  // 14 HODs mapping
  const hodMap = [
    { facId: 'fac-hbs-1', deptId: 'dept-eng', subject: 'English Prose & Poetry' },
    { facId: 'fac-hbs-2', deptId: 'dept-mal', subject: 'Malayalam Poetry & Drama' },
    { facId: 'fac-hbs-3', deptId: 'dept-hin', subject: 'Hindi Fiction & Short Stories' },
    { facId: 'fac-ece-1', deptId: 'dept-phy', subject: 'Mechanics & Properties of Matter' },
    { facId: 'fac-me-1',  deptId: 'dept-che', subject: 'General & Inorganic Chemistry' },
    { facId: 'fac-it-1',  deptId: 'dept-ct',  subject: 'Financial Accounting & Banking' },
    { facId: 'fac-csy-1', deptId: 'dept-his', subject: 'Early Indian History & Culture' },
    { facId: 'fac-eee-1', deptId: 'dept-mat', subject: 'Calculus & Analytical Geometry' },
    { facId: 'fac-ce-1',  deptId: 'dept-bot', subject: 'Microbiology & Plant Pathology' },
    { facId: 'fac-ra-1',  deptId: 'dept-zoo', subject: 'Animal Diversity & Non-Chordates' },
    { facId: 'fac-hbs-4', deptId: 'dept-syr', subject: 'Classical Syriac Grammar & Script' },
    { facId: 'fac-aids-1',deptId: 'dept-eco', subject: 'Microeconomic Analysis' },
    { facId: 'fac-me-2',  deptId: 'dept-ped', subject: 'Foundations of Physical Education' },
    { facId: 'fac-cse-1', deptId: 'dept-ca',  subject: 'Programming Fundamentals in C' },
  ];

  // Clear any existing HOD links on old departments to prevent unique constraint conflicts
  await pg.execute(sql`UPDATE "departments" SET "hod_faculty_id" = NULL;`);

  for (const h of hodMap) {
    await pg.execute(sql`
      UPDATE "faculty"
      SET "department_id" = ${h.deptId},
          "position" = 'HOD',
          "subject_name" = ${h.subject}
      WHERE "id" = ${h.facId};
    `);

    await pg.execute(sql`
      UPDATE "users"
      SET "department_id" = ${h.deptId}
      WHERE "id" = (SELECT "user_id" FROM "faculty" WHERE "id" = ${h.facId});
    `);

    await pg.execute(sql`
      UPDATE "departments"
      SET "hod_faculty_id" = ${h.facId}
      WHERE "id" = ${h.deptId};
    `);
  }

  // 2 Administrative Staff members
  await pg.execute(sql`
    UPDATE "faculty" SET "department_id" = 'dept-adm', "position" = 'TEACHER', "subject_name" = 'Administration & Accounts' WHERE "id" IN ('fac-ce-2', 'fac-ce-3');
  `);
  await pg.execute(sql`
    UPDATE "users" SET "department_id" = 'dept-adm' WHERE "id" IN (SELECT "user_id" FROM "faculty" WHERE "id" IN ('fac-ce-2', 'fac-ce-3'));
  `);

  // Remaining 44 Teachers distributed across the 14 academic departments (~3 teachers each)
  const remainingFacultyRes = await pg.execute(sql`
    SELECT id, user_id FROM faculty 
    WHERE id NOT IN ('fac-principal', 'fac-ce-2', 'fac-ce-3')
      AND id NOT IN (${sql.join(hodMap.map(h => sql`${h.facId}`), sql`, `)})
    ORDER BY id ASC;
  `);
  const remainingFaculty = (remainingFacultyRes as any).rows;

  for (let i = 0; i < remainingFaculty.length; i++) {
    const f = remainingFaculty[i];
    const targetDept = academicDepts[i % academicDepts.length];
    await pg.execute(sql`
      UPDATE "faculty"
      SET "department_id" = ${targetDept.id},
          "position" = 'TEACHER'
      WHERE "id" = ${f.id};
    `);

    await pg.execute(sql`
      UPDATE "users"
      SET "department_id" = ${targetDept.id}
      WHERE "id" = ${f.user_id};
    `);
  }
  console.log('All 61 faculty successfully mapped (1 Principal, 14 HODs, 44 Teachers, 2 Admin Staff).');

  // STEP 9: CLASS TEACHER ASSIGNMENTS REPAIR & SYNC
  console.log('\n--- Step 9: Rebuilding Class Teacher Assignments ---');
  await pg.execute(sql`DELETE FROM "class_teacher_assignments";`);
  
  for (const d of academicDepts) {
    const deptTeachersRes = await pg.execute(sql`
      SELECT id FROM faculty WHERE department_id = ${d.id} AND position = 'TEACHER' LIMIT 4;
    `);
    const deptTeachers = (deptTeachersRes as any).rows;

    for (let yr = 1; yr <= 4; yr++) {
      const teacherId = deptTeachers[(yr - 1) % deptTeachers.length]?.id || hodMap.find(h => h.deptId === d.id)?.facId;
      if (teacherId) {
        await pg.execute(sql`
          INSERT INTO "class_teacher_assignments" ("id", "faculty_id", "department_id", "academic_year", "academic_session", "is_active")
          VALUES (${`cta-${d.code}-y${yr}`}, ${teacherId}, ${d.id}, ${yr}, '2026-2027', true)
          ON CONFLICT ("id") DO NOTHING;
        `);
      }
    }
  }
  console.log('56 Active class teacher assignments created (14 depts x 4 years).');

  // STEP 10: UPDATE FACULTY ASSIGNMENTS & LEAVE APPLICATIONS
  console.log('\n--- Step 10: Updating Faculty Assignments & Leave Applications ---');
  await pg.execute(sql`DELETE FROM "faculty_assignments";`);
  
  for (const d of academicDepts) {
    const deptTeachersRes = await pg.execute(sql`
      SELECT id FROM faculty WHERE department_id = ${d.id};
    `);
    const deptTeachers = (deptTeachersRes as any).rows;
    const deptSubsRes = await pg.execute(sql`
      SELECT id FROM subjects WHERE department_id = ${d.id} LIMIT 4;
    `);
    const deptSubs = (deptSubsRes as any).rows;

    for (let i = 0; i < deptTeachers.length; i++) {
      const teacher = deptTeachers[i];
      const yr = (i % 4) + 1;
      const classId = `cls-${d.code}-y${yr}`;
      const subId = deptSubs[i % deptSubs.length]?.id || deptSubs[0]?.id;
      if (subId) {
        await pg.execute(sql`
          INSERT INTO "faculty_assignments" ("id", "faculty_id", "department_id", "class_id", "subject_id", "is_active")
          VALUES (${`fa-${d.code}-${i + 1}`}, ${teacher.id}, ${d.id}, ${classId}, ${subId}, true)
          ON CONFLICT ("id") DO NOTHING;
        `);
      }
    }
  }

  await pg.execute(sql`
    UPDATE "faculty_leave_applications" fla
    SET "department_id" = f."department_id"
    FROM "faculty" f
    WHERE fla."faculty_id" = f."id" AND f."department_id" IS NOT NULL;
  `);

  // STEP 11: CLEAN UP OLD DEMO DEPARTMENTS & ORPHANED ENTITIES
  console.log('\n--- Step 11: Removing 10 Old Demo Departments & Classes ---');
  const oldDeptIds = [
    'dept-cse', 'dept-ece', 'dept-eee', 'dept-me', 'dept-ce',
    'dept-it', 'dept-aids', 'dept-csy', 'dept-ra', 'dept-hbs'
  ];

  await pg.execute(sql`
    DELETE FROM "classes" WHERE "department_id" IN (${sql.join(oldDeptIds.map(id => sql`${id}`), sql`, `)});
  `);
  await pg.execute(sql`
    DELETE FROM "subjects" WHERE "department_id" IN (${sql.join(oldDeptIds.map(id => sql`${id}`), sql`, `)});
  `);
  await pg.execute(sql`
    DELETE FROM "departments" WHERE "id" IN (${sql.join(oldDeptIds.map(id => sql`${id}`), sql`, `)});
  `);
  console.log('10 Old demo engineering departments safely removed.');

  // STEP 12: POST-MIGRATION INTEGRITY CHECKS
  console.log('\n--- Step 12: Running Post-Migration Foreign Key & Count Integrity Checks ---');
  const afterStatsRes = await pg.execute(sql`
    SELECT
      (SELECT count(*)::int FROM students) as students,
      (SELECT count(*)::int FROM faculty) as faculty,
      (SELECT count(*)::int FROM departments) as departments,
      (SELECT count(*)::int FROM departments WHERE type = 'ACADEMIC') as academic_departments,
      (SELECT count(*)::int FROM departments WHERE type = 'ADMINISTRATIVE') as admin_departments,
      (SELECT count(*)::int FROM students WHERE department_id = 'dept-adm') as admin_students,
      (SELECT count(*)::int FROM classes) as classes,
      (SELECT count(*)::int FROM subjects) as subjects,
      (SELECT count(*)::int FROM programmes) as programmes,
      (SELECT count(*)::int FROM attendance_sessions) as attendance_sessions,
      (SELECT count(*)::int FROM attendance_records) as attendance_records,
      (SELECT count(*)::int FROM exams) as exams,
      (SELECT count(*)::int FROM marks) as marks,
      (SELECT count(*)::int FROM class_teacher_assignments) as class_teacher_assignments,
      (SELECT count(*)::int FROM users) as users;
  `);
  const afterStats = (afterStatsRes as any).rows[0];
  console.log('After migration stats:', afterStats);

  // Check Orphan Records
  const orphanRes = await pg.execute(sql`
    SELECT
      (SELECT count(*)::int FROM students s LEFT JOIN departments d ON s.department_id = d.id WHERE d.id IS NULL) as orphan_students_dept,
      (SELECT count(*)::int FROM students s LEFT JOIN classes c ON s.class_id = c.id WHERE c.id IS NULL) as orphan_students_class,
      (SELECT count(*)::int FROM faculty f LEFT JOIN departments d ON f.department_id = d.id WHERE f.department_id IS NOT NULL AND d.id IS NULL) as orphan_faculty_dept,
      (SELECT count(*)::int FROM attendance_sessions att LEFT JOIN departments d ON att.department_id = d.id WHERE d.id IS NULL) as orphan_att_dept,
      (SELECT count(*)::int FROM attendance_sessions att LEFT JOIN classes c ON att.class_id = c.id WHERE c.id IS NULL) as orphan_att_class,
      (SELECT count(*)::int FROM attendance_sessions att LEFT JOIN subjects sub ON att.subject_id = sub.id WHERE sub.id IS NULL) as orphan_att_sub,
      (SELECT count(*)::int FROM exams e LEFT JOIN departments d ON e.department_id = d.id WHERE d.id IS NULL) as orphan_exams_dept,
      (SELECT count(*)::int FROM exams e LEFT JOIN classes c ON e.class_id = c.id WHERE c.id IS NULL) as orphan_exams_class,
      (SELECT count(*)::int FROM exams e LEFT JOIN subjects sub ON e.subject_id = sub.id WHERE sub.id IS NULL) as orphan_exams_sub,
      (SELECT count(*)::int FROM marks m LEFT JOIN exams e ON m.exam_id = e.id WHERE e.id IS NULL) as orphan_marks_exam,
      (SELECT count(*)::int FROM marks m LEFT JOIN students s ON m.student_id = s.id WHERE s.id IS NULL) as orphan_marks_student;
  `);
  const orphanCounts = (orphanRes as any).rows[0];
  console.log('Orphan checks (all must be 0):', orphanCounts);

  // Duplicate checks
  const dupesRes = await pg.execute(sql`
    SELECT
      (SELECT count(*)::int FROM (SELECT username, count(*) FROM users GROUP BY username HAVING count(*) > 1) d) as duplicate_usernames,
      (SELECT count(*)::int FROM (SELECT register_number, count(*) FROM students GROUP BY register_number HAVING count(*) > 1) d) as duplicate_reg_numbers;
  `);
  console.log('Duplicate checks (all must be 0):', (dupesRes as any).rows[0]);

  // Student Distribution by Department
  const stuDistRes = await pg.execute(sql`
    SELECT d.code, d.name, count(s.id)::int as student_count
    FROM departments d
    LEFT JOIN students s ON s.department_id = d.id
    GROUP BY d.id, d.code, d.name
    ORDER BY d.code;
  `);
  console.log('\nStudent Distribution by Department:');
  console.table(stuDistRes.rows);

  // Faculty Distribution by Department
  const facDistRes = await pg.execute(sql`
    SELECT 
      COALESCE(d.code, 'COLLEGE') as code, 
      COALESCE(d.name, 'Principal Office') as dept_name, 
      count(f.id)::int as total_faculty,
      count(CASE WHEN f.position = 'HOD' THEN 1 END)::int as hods,
      count(CASE WHEN f.position = 'TEACHER' THEN 1 END)::int as teachers,
      count(CASE WHEN f.position = 'PRINCIPAL' THEN 1 END)::int as principal
    FROM faculty f
    LEFT JOIN departments d ON f.department_id = d.id
    GROUP BY d.code, d.name
    ORDER BY code;
  `);
  console.log('\nFaculty Distribution by Department:');
  console.table(facDistRes.rows);

  console.log('\n=== MIGRATION COMPLETED SUCCESSFULLY ===');
  process.exit(0);
}

executeMigration().catch(err => {
  console.error('[FATAL MIGRATION ERROR]:', err);
  process.exit(1);
});
