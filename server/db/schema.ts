import {
  pgTable,
  text,
  varchar,
  integer,
  numeric,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
  unique,
} from 'drizzle-orm/pg-core';
import { relations, sql } from 'drizzle-orm';

// 1. Users
export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    username: varchar('username', { length: 100 }).notNull().unique(),
    name: text('name').notNull(),
    email: varchar('email', { length: 255 }).notNull().unique(),
    role: varchar('role', { length: 20 }).notNull(), // 'ADMIN' | 'FACULTY' | 'STUDENT'
    facultyPosition: varchar('faculty_position', { length: 20 }), // 'PRINCIPAL' | 'HOD' | 'TEACHER'
    departmentId: text('department_id'),
    facultyId: text('faculty_id'),
    studentId: text('student_id'),
    isActive: boolean('is_active').notNull().default(true),
    accountStatus: varchar('account_status', { length: 20 }).notNull().default('ACTIVE'), // 'PENDING' | 'APPROVED' | 'ACTIVE' | 'INACTIVE' | 'REJECTED'
    mustChangePassword: boolean('must_change_password').notNull().default(false),
    credentialsIssuedAt: timestamp('credentials_issued_at'),
    credentialsIssuedBy: text('credentials_issued_by'),
    passwordChangedAt: timestamp('password_changed_at'),
    lastLoginAt: timestamp('last_login_at'),
    passwordHash: text('password_hash').notNull(),
    additionalPasswordHashes: jsonb('additional_password_hashes'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_users_role').on(table.role),
    index('idx_users_dept').on(table.departmentId),
    index('idx_users_account_status').on(table.accountStatus),
  ]
);

// 2. Sessions
export const sessions = pgTable(
  'sessions',
  {
    token: text('token').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    expiresAt: timestamp('expires_at').notNull(),
    rememberMe: boolean('remember_me').notNull().default(false),
  },
  (table) => [
    index('idx_sessions_user_expires').on(table.userId, table.expiresAt),
  ]
);

// 3. Departments
export const departments = pgTable(
  'departments',
  {
    id: text('id').primaryKey(),
    code: varchar('code', { length: 20 }).notNull().unique(),
    name: text('name').notNull(),
    type: varchar('type', { length: 30 }).notNull().default('ACADEMIC'), // 'ACADEMIC' | 'ADMINISTRATIVE'
    hodFacultyId: text('hod_faculty_id'),
    established: integer('established').notNull().default(2000),
    location: text('location').notNull().default('Main Campus'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_departments_code').on(table.code),
    index('idx_departments_type').on(table.type),
    uniqueIndex('unq_dept_active_hod')
      .on(table.hodFacultyId)
      .where(sql`"hod_faculty_id" IS NOT NULL AND "is_active" = true`),
  ]
);

// 3b. Programmes (Decoupled Programme/Course entity)
export const programmes = pgTable(
  'programmes',
  {
    id: text('id').primaryKey(),
    departmentId: text('department_id')
      .notNull()
      .references(() => departments.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    code: varchar('code', { length: 20 }).notNull().unique(),
    level: varchar('level', { length: 20 }).notNull().default('UG'), // 'UG' | 'PG' | 'DIPLOMA'
    durationYears: integer('duration_years').notNull().default(3),
    totalSemesters: integer('total_semesters').notNull().default(6),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_programmes_dept').on(table.departmentId),
    index('idx_programmes_code').on(table.code),
    index('idx_programmes_level').on(table.level),
  ]
);

// 4. Classes
export const classes = pgTable(
  'classes',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    departmentId: text('department_id')
      .notNull()
      .references(() => departments.id, { onDelete: 'restrict' }),
    programmeId: text('programme_id'), // Decoupling Department and Programme/Course
    semester: integer('semester').notNull(),
    year: integer('year').notNull(),
    yearLabel: text('year_label').notNull(),
    section: varchar('section', { length: 10 }).notNull(),
    academicYear: varchar('academic_year', { length: 20 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_classes_dept').on(table.departmentId),
    index('idx_classes_programme').on(table.programmeId),
    index('idx_classes_year').on(table.year),
    index('idx_classes_academic_year').on(table.academicYear),
  ]
);

// 5. Subjects
export const subjects = pgTable(
  'subjects',
  {
    id: text('id').primaryKey(),
    code: varchar('code', { length: 20 }).notNull().unique(),
    name: text('name').notNull(),
    departmentId: text('department_id')
      .notNull()
      .references(() => departments.id, { onDelete: 'restrict' }),
    semester: integer('semester').notNull(),
    credits: integer('credits').notNull().default(4),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_subjects_dept').on(table.departmentId),
    index('idx_subjects_semester').on(table.semester),
  ]
);

// 6. Faculty
export const faculty = pgTable(
  'faculty',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'restrict' }),
    employeeId: varchar('employee_id', { length: 50 }).notNull().unique(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    phone: text('phone').notNull().default(''),
    departmentId: text('department_id').references(() => departments.id, { onDelete: 'restrict' }),
    position: varchar('position', { length: 20 }).notNull(), // 'PRINCIPAL' | 'HOD' | 'TEACHER'
    qualification: text('qualification').notNull().default('M.Tech'),
    designation: text('designation').notNull().default('Assistant Professor'),
    joiningDate: text('joining_date').notNull().default('2020-01-01'),
    subjectId: text('subject_id').references(() => subjects.id, { onDelete: 'set null' }),
    subjectName: text('subject_name').notNull().default(''),
    subjectCode: text('subject_code').notNull().default(''),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_faculty_dept').on(table.departmentId),
    index('idx_faculty_employee_id').on(table.employeeId),
    index('idx_faculty_subject').on(table.subjectId),
  ]
);

// 7. Students
export const students = pgTable(
  'students',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'restrict' }),
    registerNumber: varchar('register_number', { length: 50 }).notNull().unique(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    phone: text('phone').notNull().default(''),
    departmentId: text('department_id')
      .notNull()
      .references(() => departments.id, { onDelete: 'restrict' }),
    classId: text('class_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'restrict' }),
    semester: integer('semester').notNull(),
    enrollmentYear: integer('enrollment_year').notNull(),
    dateOfBirth: text('date_of_birth').notNull().default('2004-01-01'),
    bloodGroup: varchar('blood_group', { length: 10 }).notNull().default('O+'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_students_reg_no').on(table.registerNumber),
    index('idx_students_dept').on(table.departmentId),
    index('idx_students_class').on(table.classId),
    index('idx_students_semester').on(table.semester),
  ]
);

// 8. Faculty Assignments
export const facultyAssignments = pgTable(
  'faculty_assignments',
  {
    id: text('id').primaryKey(),
    facultyId: text('faculty_id')
      .notNull()
      .references(() => faculty.id, { onDelete: 'restrict' }),
    departmentId: text('department_id')
      .notNull()
      .references(() => departments.id, { onDelete: 'restrict' }),
    classId: text('class_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'restrict' }),
    subjectId: text('subject_id')
      .notNull()
      .references(() => subjects.id, { onDelete: 'restrict' }),
    programmeId: text('programme_id'),
    semester: integer('semester'),
    academicSession: varchar('academic_session', { length: 20 }).default('2026-2027'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_faculty_assignments_faculty').on(table.facultyId),
    index('idx_faculty_assignments_class').on(table.classId),
  ]
);

// Alias / View table reference for faculty_subject_assignments
export const facultySubjectAssignments = facultyAssignments;

// 9. Class Teacher Assignments
export const classTeacherAssignments = pgTable(
  'class_teacher_assignments',
  {
    id: text('id').primaryKey(),
    facultyId: text('faculty_id')
      .notNull()
      .references(() => faculty.id, { onDelete: 'restrict' }),
    departmentId: text('department_id')
      .notNull()
      .references(() => departments.id, { onDelete: 'restrict' }),
    classId: text('class_id').references(() => classes.id, { onDelete: 'restrict' }),
    academicYear: integer('academic_year').notNull(),
    academicSession: varchar('academic_session', { length: 20 }).notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_class_teacher_dept_year').on(
      table.departmentId,
      table.academicYear,
      table.academicSession
    ),
    uniqueIndex('unq_active_class_teacher')
      .on(table.departmentId, table.academicYear, table.academicSession)
      .where(sql`"is_active" = true`),
  ]
);

// 9b. Temporary Substitute Teaching Assignments
export const temporarySubstituteAssignments = pgTable(
  'temporary_substitute_assignments',
  {
    id: text('id').primaryKey(),
    substituteFacultyId: text('substitute_faculty_id')
      .notNull()
      .references(() => faculty.id, { onDelete: 'restrict' }),
    classId: text('class_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'restrict' }),
    subjectId: text('subject_id')
      .notNull()
      .references(() => subjects.id, { onDelete: 'restrict' }),
    validFrom: timestamp('valid_from').notNull(),
    validUntil: timestamp('valid_until').notNull(),
    authorizedBy: text('authorized_by').notNull(),
    reason: text('reason'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_temp_sub_faculty').on(table.substituteFacultyId),
    index('idx_temp_sub_class').on(table.classId),
    index('idx_temp_sub_validity').on(table.validFrom, table.validUntil),
  ]
);

// 9c. Mark Audit Logs
export const markAuditLogs = pgTable(
  'mark_audit_logs',
  {
    id: text('id').primaryKey(),
    actorUserId: text('actor_user_id').notNull(),
    actorFacultyId: text('actor_faculty_id'),
    classId: text('class_id').notNull(),
    studentId: text('student_id').notNull(),
    subjectId: text('subject_id').notNull(),
    examId: text('exam_id').notNull(),
    previousMark: numeric('previous_mark', { precision: 5, scale: 2 }),
    newMark: numeric('new_mark', { precision: 5, scale: 2 }),
    action: text('action').notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_mark_audit_exam').on(table.examId),
    index('idx_mark_audit_student').on(table.studentId),
    index('idx_mark_audit_actor').on(table.actorUserId),
    index('idx_mark_audit_class').on(table.classId),
  ]
);

// 10. Attendance Sessions
export const attendanceSessions = pgTable(
  'attendance_sessions',
  {
    id: text('id').primaryKey(),
    facultyId: text('faculty_id')
      .notNull()
      .references(() => faculty.id, { onDelete: 'restrict' }),
    departmentId: text('department_id')
      .notNull()
      .references(() => departments.id, { onDelete: 'restrict' }),
    classId: text('class_id').references(() => classes.id, { onDelete: 'set null' }),
    academicYear: integer('academic_year').notNull(),
    subjectId: text('subject_id')
      .notNull()
      .references(() => subjects.id, { onDelete: 'restrict' }),
    attendanceDate: text('attendance_date').notNull(),
    attendanceTime: text('attendance_time').notNull(),
    timeSlot: text('time_slot'),
    totalStudents: integer('total_students').notNull().default(0),
    presentCount: integer('present_count').notNull().default(0),
    absentCount: integer('absent_count').notNull().default(0),
    lateCount: integer('late_count').notNull().default(0),
    excusedCount: integer('excused_count').notNull().default(0),
    createdBy: text('created_by').notNull(),
    lastModifiedBy: text('last_modified_by'),
    lastModifiedAt: text('last_modified_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_att_sess_date').on(table.attendanceDate),
    index('idx_att_sess_dept').on(table.departmentId),
    index('idx_att_sess_class').on(table.classId),
    index('idx_att_sess_academic_year').on(table.academicYear),
    index('idx_att_sess_faculty').on(table.facultyId),
    index('idx_att_sess_subject').on(table.subjectId),
    uniqueIndex('unq_att_sess_class_slot')
      .on(table.classId, table.subjectId, table.attendanceDate, table.timeSlot)
      .where(sql`"class_id" IS NOT NULL AND "time_slot" IS NOT NULL AND "time_slot" != ''`),
    uniqueIndex('unq_att_sess_dept_year_slot')
      .on(table.departmentId, table.academicYear, table.subjectId, table.attendanceDate, table.timeSlot)
      .where(sql`"class_id" IS NULL AND "time_slot" IS NOT NULL AND "time_slot" != ''`),
  ]
);

// 11. Attendance Records (Normalized)
export const attendanceRecords = pgTable(
  'attendance_records',
  {
    id: text('id').primaryKey(),
    attendanceSessionId: text('attendance_session_id')
      .notNull()
      .references(() => attendanceSessions.id, { onDelete: 'restrict' }),
    studentId: text('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'restrict' }),
    status: varchar('status', { length: 20 }).notNull(), // 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED'
    markedAt: timestamp('marked_at').notNull().defaultNow(),
    remarks: text('remarks'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    unique('unq_att_session_student').on(table.attendanceSessionId, table.studentId),
    index('idx_att_rec_session').on(table.attendanceSessionId),
    index('idx_att_rec_student').on(table.studentId),
  ]
);

// 12. Faculty Attendance
export const facultyAttendance = pgTable(
  'faculty_attendance',
  {
    id: text('id').primaryKey(),
    facultyId: text('faculty_id')
      .notNull()
      .references(() => faculty.id, { onDelete: 'restrict' }),
    date: text('date').notNull(),
    status: varchar('status', { length: 20 }).notNull(), // 'PRESENT' | 'ABSENT' | 'LEAVE'
    remarks: text('remarks'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    unique('unq_faculty_date').on(table.facultyId, table.date),
    index('idx_fac_att_faculty').on(table.facultyId),
    index('idx_fac_att_date').on(table.date),
  ]
);

// 13. Exams
export const exams = pgTable(
  'exams',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    subjectId: text('subject_id')
      .notNull()
      .references(() => subjects.id, { onDelete: 'restrict' }),
    classId: text('class_id')
      .notNull()
      .references(() => classes.id, { onDelete: 'restrict' }),
    departmentId: text('department_id')
      .notNull()
      .references(() => departments.id, { onDelete: 'restrict' }),
    maximumMark: integer('maximum_mark').notNull().default(100),
    examDate: text('exam_date').notNull(),
    createdByFacultyId: text('created_by_faculty_id')
      .notNull()
      .references(() => faculty.id, { onDelete: 'restrict' }),
    isPublished: boolean('is_published').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_exams_dept').on(table.departmentId),
    index('idx_exams_class').on(table.classId),
    index('idx_exams_subject').on(table.subjectId),
  ]
);

// 14. Marks
export const marks = pgTable(
  'marks',
  {
    id: text('id').primaryKey(),
    studentId: text('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'restrict' }),
    examId: text('exam_id')
      .notNull()
      .references(() => exams.id, { onDelete: 'restrict' }),
    markObtained: integer('mark_obtained').notNull(),
    enteredByFacultyId: text('entered_by_faculty_id').references(() => faculty.id, { onDelete: 'set null' }),
    enteredAt: timestamp('entered_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    unique('unq_student_exam').on(table.studentId, table.examId),
    index('idx_marks_student').on(table.studentId),
    index('idx_marks_exam').on(table.examId),
  ]
);

// 15. Faculty Leave Applications
export const facultyLeaveApplications = pgTable(
  'faculty_leave_applications',
  {
    id: text('id').primaryKey(),
    facultyId: text('faculty_id')
      .notNull()
      .references(() => faculty.id, { onDelete: 'restrict' }),
    departmentId: text('department_id')
      .notNull()
      .references(() => departments.id, { onDelete: 'restrict' }),
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    reason: text('reason').notNull(),
    leaveType: varchar('leave_type', { length: 50 }).notNull().default('CASUAL'),
    status: varchar('status', { length: 20 }).notNull().default('PENDING'), // 'PENDING' | 'APPROVED' | 'REJECTED'
    reviewedByFacultyId: text('reviewed_by_faculty_id').references(() => faculty.id, { onDelete: 'set null' }),
    reviewRemarks: text('review_remarks'),
    appliedAt: timestamp('applied_at').notNull().defaultNow(),
    reviewedAt: timestamp('reviewed_at'),
  },
  (table) => [
    index('idx_leaves_dept').on(table.departmentId),
    index('idx_leaves_faculty').on(table.facultyId),
    index('idx_leaves_status').on(table.status),
  ]
);

// 16. Notifications
export const notifications = pgTable(
  'notifications',
  {
    id: text('id').primaryKey(),
    recipientUserId: text('recipient_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    recipientFacultyId: text('recipient_faculty_id').references(() => faculty.id, { onDelete: 'set null' }),
    type: varchar('type', { length: 50 }).notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    attendanceSessionId: text('attendance_session_id').references(() => attendanceSessions.id, { onDelete: 'set null' }),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    metadata: jsonb('metadata'),
  },
  (table) => [
    index('idx_notif_recipient').on(table.recipientUserId),
    index('idx_notif_is_read').on(table.isRead),
    index('idx_notif_created').on(table.createdAt),
  ]
);

// 17. Roster Change Requests
export const rosterChangeRequests = pgTable(
  'roster_change_requests',
  {
    id: text('id').primaryKey(),
    targetType: varchar('target_type', { length: 20 }).notNull(), // 'STUDENT' | 'TEACHER'
    actionType: varchar('action_type', { length: 20 }).notNull(), // 'ADD' | 'TERMINATE'
    departmentId: text('department_id')
      .notNull()
      .references(() => departments.id, { onDelete: 'restrict' }),
    requestedByFacultyId: text('requested_by_faculty_id')
      .notNull()
      .references(() => faculty.id, { onDelete: 'restrict' }),
    requestedByName: text('requested_by_name').notNull(),
    requestedAt: timestamp('requested_at').notNull().defaultNow(),
    status: varchar('status', { length: 20 }).notNull().default('PENDING'),
    reviewedByFacultyId: text('reviewed_by_faculty_id').references(() => faculty.id, { onDelete: 'set null' }),
    reviewedByName: text('reviewed_by_name'),
    reviewedAt: timestamp('reviewed_at'),
    reviewRemarks: text('review_remarks'),
    targetId: text('target_id'),
    targetName: text('target_name'),
    targetIdentifier: text('target_identifier'),
    details: jsonb('details'),
    reason: text('reason').notNull(),
  },
  (table) => [
    index('idx_roster_req_dept').on(table.departmentId),
    index('idx_roster_req_status').on(table.status),
  ]
);

// 18. System Settings
export const systemSettings = pgTable(
  'system_settings',
  {
    key: varchar('key', { length: 100 }).primaryKey(),
    value: text('value').notNull(),
    description: text('description'),
    category: varchar('category', { length: 50 }).notNull().default('GENERAL'),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
    updatedBy: text('updated_by'),
  },
  (table) => [
    index('idx_sys_settings_category').on(table.category),
  ]
);

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  faculty: one(faculty, { fields: [users.facultyId], references: [faculty.id] }),
  student: one(students, { fields: [users.studentId], references: [students.id] }),
  sessions: many(sessions),
  notifications: many(notifications),
}));

export const departmentsRelations = relations(departments, ({ many, one }) => ({
  classes: many(classes),
  subjects: many(subjects),
  faculty: many(faculty),
  students: many(students),
  hod: one(faculty, { fields: [departments.hodFacultyId], references: [faculty.id] }),
}));

export const classesRelations = relations(classes, ({ one, many }) => ({
  department: one(departments, { fields: [classes.departmentId], references: [departments.id] }),
  students: many(students),
  exams: many(exams),
}));

export const subjectsRelations = relations(subjects, ({ one }) => ({
  department: one(departments, { fields: [subjects.departmentId], references: [departments.id] }),
}));

export const facultyRelations = relations(faculty, ({ one, many }) => ({
  user: one(users, { fields: [faculty.userId], references: [users.id] }),
  department: one(departments, { fields: [faculty.departmentId], references: [departments.id] }),
  subject: one(subjects, { fields: [faculty.subjectId], references: [subjects.id] }),
  assignments: many(facultyAssignments),
  classTeacherAssignments: many(classTeacherAssignments),
  attendanceSessions: many(attendanceSessions),
  leaveApplications: many(facultyLeaveApplications),
}));

export const studentsRelations = relations(students, ({ one, many }) => ({
  user: one(users, { fields: [students.userId], references: [users.id] }),
  department: one(departments, { fields: [students.departmentId], references: [departments.id] }),
  class: one(classes, { fields: [students.classId], references: [classes.id] }),
  attendanceRecords: many(attendanceRecords),
  marks: many(marks),
}));

export const attendanceSessionsRelations = relations(attendanceSessions, ({ one, many }) => ({
  faculty: one(faculty, { fields: [attendanceSessions.facultyId], references: [faculty.id] }),
  department: one(departments, { fields: [attendanceSessions.departmentId], references: [departments.id] }),
  class: one(classes, { fields: [attendanceSessions.classId], references: [classes.id] }),
  subject: one(subjects, { fields: [attendanceSessions.subjectId], references: [subjects.id] }),
  records: many(attendanceRecords),
}));

export const attendanceRecordsRelations = relations(attendanceRecords, ({ one }) => ({
  session: one(attendanceSessions, { fields: [attendanceRecords.attendanceSessionId], references: [attendanceSessions.id] }),
  student: one(students, { fields: [attendanceRecords.studentId], references: [students.id] }),
}));

export const examsRelations = relations(exams, ({ one, many }) => ({
  subject: one(subjects, { fields: [exams.subjectId], references: [subjects.id] }),
  class: one(classes, { fields: [exams.classId], references: [classes.id] }),
  department: one(departments, { fields: [exams.departmentId], references: [departments.id] }),
  marks: many(marks),
}));

export const marksRelations = relations(marks, ({ one }) => ({
  student: one(students, { fields: [marks.studentId], references: [students.id] }),
  exam: one(exams, { fields: [marks.examId], references: [exams.id] }),
}));
