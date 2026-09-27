import { initDatabaseConnection, getDb } from '../server/db/connection.ts';
import * as schema from '../server/db/schema.ts';
import { sql, eq } from 'drizzle-orm';

export async function seedRichNotifications() {
  await initDatabaseConnection();
  const db = getDb();

  console.log('[SEED-NOTIFS] Finding target users in database...');
  const users = await db.select().from(schema.users).where(
    sql`${schema.users.username} IN ('principal', 'hod', 'fac_cse_2', 'teacher', 'student', 'cse_1_0001', 'classteacher')`
  );

  const userMap = new Map<string, typeof users[0]>();
  for (const u of users) {
    userMap.set(u.username, u);
  }

  const studentUser = userMap.get('student') || userMap.get('cse_1_0001');
  const student2 = userMap.get('cse_1_0001');
  const classTeacher = userMap.get('fac_cse_2') || userMap.get('classteacher');
  const teacher = userMap.get('teacher');
  const hod = userMap.get('hod');
  const principal = userMap.get('principal');

  const now = new Date();
  const m15Ago = new Date(now.getTime() - 15 * 60 * 1000);
  const h1Ago = new Date(now.getTime() - 60 * 60 * 1000);
  const h3Ago = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  const d1Ago = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const d2Ago = new Date(now.getTime() - 48 * 60 * 60 * 1000);

  const notificationsToInsert: (typeof schema.notifications.$inferInsert)[] = [];

  // 1. Student notifications (Benjamin Williams & Ravi Kapoor)
  const targetStudents = [studentUser, student2].filter(Boolean) as typeof users;
  for (const s of targetStudents) {
    notificationsToInsert.push(
      // Mark Distribution
      {
        id: `notif-mark-${s.id}-1`,
        recipientUserId: s.id,
        type: 'MARK_DISTRIBUTION',
        title: 'New Mark Distribution: Series Exam I',
        message: 'Series Exam I marks for Database Management Systems (CS201) have been published. Your score: 44/50 (88.0%). Class average: 73.5%.',
        isRead: false,
        createdAt: m15Ago,
        metadata: {
          examName: 'Series Exam I',
          subjectName: 'Database Management Systems',
          marksObtained: 44,
          maximumMark: 50,
          classAverage: 73.5,
        },
      },
      {
        id: `notif-mark-${s.id}-2`,
        recipientUserId: s.id,
        type: 'MARK_DISTRIBUTION',
        title: 'Internal Assessment Marks Uploaded',
        message: 'Internal Assessment II marks for Operating Systems (CS202) have been uploaded: 46/50 (92.0%). Class average: 76.2%.',
        isRead: false,
        createdAt: h3Ago,
        metadata: {
          examName: 'Internal Assessment II',
          subjectName: 'Operating Systems',
          marksObtained: 46,
          maximumMark: 50,
          classAverage: 76.2,
        },
      },
      // Attendance Warning (< 75%)
      {
        id: `notif-attwarn-${s.id}-1`,
        recipientUserId: s.id,
        type: 'ATTENDANCE_WARNING',
        title: 'Attendance Shortage Warning (< 75% Threshold)',
        message: 'Critical Warning: Your cumulative attendance in Discrete Mathematics (MAT201) has dropped to 71.4% (25/35 lectures). Minimum 75% attendance is required under college regulations to appear for university semester examinations.',
        isRead: false,
        createdAt: h1Ago,
        metadata: {
          subjectName: 'Discrete Mathematics',
          attendancePercentage: 71.4,
          requiredPercentage: 75.0,
          classesAttended: 25,
          classesTotal: 35,
        },
      },
      {
        id: `notif-attwarn-${s.id}-2`,
        recipientUserId: s.id,
        type: 'ATTENDANCE_WARNING',
        title: 'Attendance Shortage Alert: Formal Languages',
        message: 'Attendance Alert: Your attendance in Formal Languages & Automata Theory is currently 74.2%, which is below the mandatory 75% condonation cutoff.',
        isRead: true,
        createdAt: d1Ago,
        metadata: {
          subjectName: 'Formal Languages & Automata Theory',
          attendancePercentage: 74.2,
          requiredPercentage: 75.0,
          classesAttended: 23,
          classesTotal: 31,
        },
      },
      // Leave Approval Update
      {
        id: `notif-leave-${s.id}-1`,
        recipientUserId: s.id,
        type: 'LEAVE_APPROVAL',
        title: 'Duty Leave Approved',
        message: 'Your duty leave request for Inter-Collegiate Smart India Hackathon (20-Sep-2026) has been approved by HOD Dr. Aarav Agarwal. 4 lecture attendance credits applied.',
        isRead: false,
        createdAt: d1Ago,
        metadata: {
          leaveType: 'Duty Leave',
          leaveStatus: 'APPROVED',
          reviewedBy: 'Dr. Aarav Agarwal (HOD)',
          remarks: 'Approved for state level hackathon participation.',
        },
      }
    );
  }

  // 2. Class Teacher notifications (Dr. Aditi Anderson)
  if (classTeacher) {
    notificationsToInsert.push(
      {
        id: `notif-mark-ct-1`,
        recipientUserId: classTeacher.id,
        recipientFacultyId: classTeacher.facultyId || undefined,
        type: 'MARK_DISTRIBUTION',
        title: 'Mark Distribution Upload Verified',
        message: 'Series Exam I marks for S4 CSE-A have been recorded and compiled. 48 student results are now accessible in student gradebooks.',
        isRead: false,
        createdAt: m15Ago,
        metadata: {
          examName: 'Series Exam I',
          subjectName: 'Database Management Systems',
          totalCount: 48,
          classAverage: 73.5,
        },
      },
      {
        id: `notif-attwarn-ct-1`,
        recipientUserId: classTeacher.id,
        recipientFacultyId: classTeacher.facultyId || undefined,
        type: 'ATTENDANCE_WARNING',
        title: 'Class Attendance Shortage Alert',
        message: '3 students in your assigned class S4 CSE-A have fallen below the mandatory 75% attendance threshold in Discrete Mathematics. Action required before monthly consolidation.',
        isRead: false,
        createdAt: h1Ago,
        metadata: {
          className: 'S4 CSE-A',
          subjectName: 'Discrete Mathematics',
          studentsAtRisk: 3,
          requiredPercentage: 75,
        },
      },
      {
        id: `notif-leave-ct-1`,
        recipientUserId: classTeacher.id,
        recipientFacultyId: classTeacher.facultyId || undefined,
        type: 'LEAVE_APPROVAL',
        title: 'Faculty Duty Leave Sanctioned',
        message: 'Your duty leave application #LV-2026-088 for University Valuation Camp (28-Sep-2026 to 29-Sep-2026) has been approved by Principal Dr. Robert Sterling.',
        isRead: false,
        createdAt: d1Ago,
        metadata: {
          leaveType: 'Duty Leave',
          leaveStatus: 'APPROVED',
          reviewedBy: 'Dr. Robert Sterling (Principal)',
          remarks: 'Approved for official university examination evaluation duty.',
        },
      }
    );
  }

  // 3. Subject Teacher notifications (Prof. Nikhil Chopra)
  if (teacher) {
    notificationsToInsert.push(
      {
        id: `notif-mark-teach-1`,
        recipientUserId: teacher.id,
        recipientFacultyId: teacher.facultyId || undefined,
        type: 'MARK_DISTRIBUTION',
        title: 'Mark Distribution Verified: S4 Robotics',
        message: 'Class Teacher finalized mark distributions for Robotics & Automation (RA401). Subject average: 81.2%.',
        isRead: false,
        createdAt: h3Ago,
        metadata: {
          subjectName: 'Robotics & Automation',
          classAverage: 81.2,
        },
      },
      {
        id: `notif-attwarn-teach-1`,
        recipientUserId: teacher.id,
        recipientFacultyId: teacher.facultyId || undefined,
        type: 'ATTENDANCE_WARNING',
        title: 'Subject Attendance Shortage Notification',
        message: 'Notice: 4 students in S4 CSE-B have attendance below 75% in your lecture course Computer Architecture.',
        isRead: false,
        createdAt: h1Ago,
        metadata: {
          subjectName: 'Computer Architecture',
          studentsAtRisk: 4,
          requiredPercentage: 75,
        },
      },
      {
        id: `notif-leave-teach-1`,
        recipientUserId: teacher.id,
        recipientFacultyId: teacher.facultyId || undefined,
        type: 'LEAVE_APPROVAL',
        title: 'Casual Leave Application Approved',
        message: 'Your casual leave request for 30-Sep-2026 has been approved by HOD Dr. Aarav Agarwal.',
        isRead: false,
        createdAt: d1Ago,
        metadata: {
          leaveType: 'Casual Leave',
          leaveStatus: 'APPROVED',
          reviewedBy: 'Dr. Aarav Agarwal (HOD)',
        },
      }
    );
  }

  // 4. HOD notifications (Dr. Aarav Agarwal)
  if (hod) {
    notificationsToInsert.push(
      {
        id: `notif-mark-hod-1`,
        recipientUserId: hod.id,
        recipientFacultyId: hod.facultyId || undefined,
        type: 'MARK_DISTRIBUTION',
        title: 'Department Mark Distribution Review',
        message: 'Class Teacher Dr. Aditi Anderson submitted Series Exam I mark distributions for S4 Computer Science & Engineering. Department pass percentage: 92.4%.',
        isRead: false,
        createdAt: m15Ago,
        metadata: {
          departmentCode: 'CSE',
          examName: 'Series Exam I',
          passPercentage: 92.4,
        },
      },
      {
        id: `notif-attwarn-hod-1`,
        recipientUserId: hod.id,
        recipientFacultyId: hod.facultyId || undefined,
        type: 'ATTENDANCE_WARNING',
        title: 'Department Attendance Shortage Summary',
        message: 'Bi-weekly department analysis: 5 students across Year 1 and Year 2 CSE require attendance counseling (< 75% cutoff).',
        isRead: false,
        createdAt: h1Ago,
        metadata: {
          departmentCode: 'CSE',
          atRiskCount: 5,
        },
      },
      {
        id: `notif-leave-hod-1`,
        recipientUserId: hod.id,
        recipientFacultyId: hod.facultyId || undefined,
        type: 'LEAVE_APPROVAL',
        title: 'Faculty Duty Leave Forwarded',
        message: 'Prof. Nikhil Chopra submitted a Casual Leave application for 30-Sep-2026. Approved and registered in departmental calendar.',
        isRead: false,
        createdAt: d1Ago,
        metadata: {
          applicantName: 'Prof. Nikhil Chopra',
          leaveType: 'Casual Leave',
          leaveStatus: 'APPROVED',
        },
      }
    );
  }

  // 5. Principal notifications (Dr. Robert Sterling)
  if (principal) {
    notificationsToInsert.push(
      {
        id: `notif-mark-prin-1`,
        recipientUserId: principal.id,
        recipientFacultyId: principal.facultyId || undefined,
        type: 'MARK_DISTRIBUTION',
        title: 'Campus-Wide Mark Distribution Consolidated',
        message: 'Semester IV Mid-Term Examination mark distributions across all 5 engineering departments have been uploaded and finalized.',
        isRead: false,
        createdAt: h3Ago,
        metadata: {
          examName: 'Mid-Term IV',
          totalSubmissions: 5,
        },
      },
      {
        id: `notif-attwarn-prin-1`,
        recipientUserId: principal.id,
        recipientFacultyId: principal.facultyId || undefined,
        type: 'ATTENDANCE_WARNING',
        title: 'Institutional Attendance Shortage Alert',
        message: 'Overall college attendance audit: 94.2% student attendance rate this semester. 18 students across departments flagged with < 75% attendance warnings.',
        isRead: false,
        createdAt: h1Ago,
        metadata: {
          collegeRate: 94.2,
          flaggedStudents: 18,
        },
      },
      {
        id: `notif-leave-prin-1`,
        recipientUserId: principal.id,
        recipientFacultyId: principal.facultyId || undefined,
        type: 'LEAVE_APPROVAL',
        title: 'Faculty Duty Leave Approvals Complete',
        message: 'All 3 faculty sabbatical & duty leave applications for September 2026 have been processed and sanctioned.',
        isRead: false,
        createdAt: d1Ago,
        metadata: {
          processedCount: 3,
          leaveStatus: 'APPROVED',
        },
      }
    );
  }

  console.log(`[SEED-NOTIFS] Inserting ${notificationsToInsert.length} rich notifications...`);
  for (const notif of notificationsToInsert) {
    await db
      .insert(schema.notifications)
      .values(notif)
      .onConflictDoUpdate({
        target: [schema.notifications.id],
        set: {
          title: notif.title,
          message: notif.message,
          type: notif.type,
          metadata: notif.metadata,
          isRead: notif.isRead,
          createdAt: notif.createdAt,
        },
      });
  }

  console.log('[SEED-NOTIFS] Successfully seeded rich notifications for mark distributions, attendance warnings, and leave approvals.');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedRichNotifications()
    .then(() => {
      console.log('Seeding completed successfully.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seeding error:', err);
      process.exit(1);
    });
}
