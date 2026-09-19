CREATE TABLE "attendance_records" (
	"id" text PRIMARY KEY NOT NULL,
	"attendance_session_id" text,
	"student_id" text NOT NULL,
	"class_id" text,
	"subject_id" text,
	"date" text,
	"time_slot" text,
	"status" varchar(20) NOT NULL,
	"marked_by_faculty_id" text,
	"marked_at" timestamp DEFAULT now() NOT NULL,
	"remarks" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"faculty_id" text NOT NULL,
	"department_id" text NOT NULL,
	"class_id" text,
	"academic_year" integer NOT NULL,
	"subject_id" text NOT NULL,
	"attendance_date" text NOT NULL,
	"attendance_time" text NOT NULL,
	"time_slot" text,
	"total_students" integer DEFAULT 0 NOT NULL,
	"present_count" integer DEFAULT 0 NOT NULL,
	"absent_count" integer DEFAULT 0 NOT NULL,
	"late_count" integer DEFAULT 0 NOT NULL,
	"excused_count" integer DEFAULT 0 NOT NULL,
	"created_by" text NOT NULL,
	"last_modified_by" text,
	"last_modified_at" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "class_teacher_assignments" (
	"id" text PRIMARY KEY NOT NULL,
	"faculty_id" text NOT NULL,
	"department_id" text NOT NULL,
	"academic_year" integer NOT NULL,
	"academic_session" varchar(20) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "classes" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"department_id" text NOT NULL,
	"semester" integer NOT NULL,
	"year" integer NOT NULL,
	"year_label" text NOT NULL,
	"section" varchar(10) NOT NULL,
	"academic_year" varchar(20) NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "departments" (
	"id" text PRIMARY KEY NOT NULL,
	"code" varchar(20) NOT NULL,
	"name" text NOT NULL,
	"hod_faculty_id" text,
	"established" integer DEFAULT 2000 NOT NULL,
	"location" text DEFAULT 'Main Campus' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "departments_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "exams" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"subject_id" text NOT NULL,
	"class_id" text NOT NULL,
	"department_id" text NOT NULL,
	"maximum_mark" integer DEFAULT 100 NOT NULL,
	"exam_date" text NOT NULL,
	"created_by_faculty_id" text NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "faculty" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"employee_id" varchar(50) NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"department_id" text,
	"position" varchar(20) NOT NULL,
	"qualification" text DEFAULT 'M.Tech' NOT NULL,
	"designation" text DEFAULT 'Assistant Professor' NOT NULL,
	"joining_date" text DEFAULT '2020-01-01' NOT NULL,
	"subject_id" text,
	"subject_name" text DEFAULT '' NOT NULL,
	"subject_code" text DEFAULT '' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "faculty_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "faculty_employee_id_unique" UNIQUE("employee_id")
);
--> statement-breakpoint
CREATE TABLE "faculty_assignments" (
	"id" text PRIMARY KEY NOT NULL,
	"faculty_id" text NOT NULL,
	"department_id" text NOT NULL,
	"class_id" text NOT NULL,
	"subject_id" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "faculty_attendance" (
	"id" text PRIMARY KEY NOT NULL,
	"faculty_id" text NOT NULL,
	"date" text NOT NULL,
	"status" varchar(20) NOT NULL,
	"remarks" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "unq_faculty_date" UNIQUE("faculty_id","date")
);
--> statement-breakpoint
CREATE TABLE "faculty_leave_applications" (
	"id" text PRIMARY KEY NOT NULL,
	"faculty_id" text NOT NULL,
	"department_id" text NOT NULL,
	"start_date" text NOT NULL,
	"end_date" text NOT NULL,
	"reason" text NOT NULL,
	"leave_type" varchar(50) DEFAULT 'CASUAL' NOT NULL,
	"status" varchar(20) DEFAULT 'PENDING' NOT NULL,
	"reviewed_by_faculty_id" text,
	"review_remarks" text,
	"applied_at" timestamp DEFAULT now() NOT NULL,
	"reviewed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "marks" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"exam_id" text NOT NULL,
	"mark_obtained" integer NOT NULL,
	"entered_by_faculty_id" text,
	"entered_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "unq_student_exam" UNIQUE("student_id","exam_id")
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"recipient_user_id" text NOT NULL,
	"recipient_faculty_id" text,
	"type" varchar(50) NOT NULL,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"attendance_session_id" text,
	"is_read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"metadata" jsonb
);
--> statement-breakpoint
CREATE TABLE "roster_change_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"target_type" varchar(20) NOT NULL,
	"action_type" varchar(20) NOT NULL,
	"department_id" text NOT NULL,
	"requested_by_faculty_id" text NOT NULL,
	"requested_by_name" text NOT NULL,
	"requested_at" timestamp DEFAULT now() NOT NULL,
	"status" varchar(20) DEFAULT 'PENDING' NOT NULL,
	"reviewed_by_faculty_id" text,
	"reviewed_by_name" text,
	"reviewed_at" timestamp,
	"review_remarks" text,
	"target_id" text,
	"target_name" text,
	"target_identifier" text,
	"details" jsonb,
	"reason" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"token" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL,
	"remember_me" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "students" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"register_number" varchar(50) NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"department_id" text NOT NULL,
	"class_id" text NOT NULL,
	"semester" integer NOT NULL,
	"enrollment_year" integer NOT NULL,
	"date_of_birth" text DEFAULT '2004-01-01' NOT NULL,
	"blood_group" varchar(10) DEFAULT 'O+' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "students_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "students_register_number_unique" UNIQUE("register_number")
);
--> statement-breakpoint
CREATE TABLE "subjects" (
	"id" text PRIMARY KEY NOT NULL,
	"code" varchar(20) NOT NULL,
	"name" text NOT NULL,
	"department_id" text NOT NULL,
	"semester" integer NOT NULL,
	"credits" integer DEFAULT 4 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "subjects_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"username" varchar(100) NOT NULL,
	"name" text NOT NULL,
	"email" varchar(255) NOT NULL,
	"role" varchar(20) NOT NULL,
	"faculty_position" varchar(20),
	"department_id" text,
	"faculty_id" text,
	"student_id" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"password_hash" text NOT NULL,
	"additional_password_hashes" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_attendance_session_id_attendance_sessions_id_fk" FOREIGN KEY ("attendance_session_id") REFERENCES "public"."attendance_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_faculty_id_faculty_id_fk" FOREIGN KEY ("faculty_id") REFERENCES "public"."faculty"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_teacher_assignments" ADD CONSTRAINT "class_teacher_assignments_faculty_id_faculty_id_fk" FOREIGN KEY ("faculty_id") REFERENCES "public"."faculty"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_teacher_assignments" ADD CONSTRAINT "class_teacher_assignments_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exams" ADD CONSTRAINT "exams_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exams" ADD CONSTRAINT "exams_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exams" ADD CONSTRAINT "exams_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exams" ADD CONSTRAINT "exams_created_by_faculty_id_faculty_id_fk" FOREIGN KEY ("created_by_faculty_id") REFERENCES "public"."faculty"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty" ADD CONSTRAINT "faculty_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty" ADD CONSTRAINT "faculty_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty" ADD CONSTRAINT "faculty_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty_assignments" ADD CONSTRAINT "faculty_assignments_faculty_id_faculty_id_fk" FOREIGN KEY ("faculty_id") REFERENCES "public"."faculty"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty_assignments" ADD CONSTRAINT "faculty_assignments_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty_assignments" ADD CONSTRAINT "faculty_assignments_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty_assignments" ADD CONSTRAINT "faculty_assignments_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty_attendance" ADD CONSTRAINT "faculty_attendance_faculty_id_faculty_id_fk" FOREIGN KEY ("faculty_id") REFERENCES "public"."faculty"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty_leave_applications" ADD CONSTRAINT "faculty_leave_applications_faculty_id_faculty_id_fk" FOREIGN KEY ("faculty_id") REFERENCES "public"."faculty"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty_leave_applications" ADD CONSTRAINT "faculty_leave_applications_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty_leave_applications" ADD CONSTRAINT "faculty_leave_applications_reviewed_by_faculty_id_faculty_id_fk" FOREIGN KEY ("reviewed_by_faculty_id") REFERENCES "public"."faculty"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marks" ADD CONSTRAINT "marks_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marks" ADD CONSTRAINT "marks_exam_id_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."exams"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marks" ADD CONSTRAINT "marks_entered_by_faculty_id_faculty_id_fk" FOREIGN KEY ("entered_by_faculty_id") REFERENCES "public"."faculty"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_user_id_users_id_fk" FOREIGN KEY ("recipient_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_faculty_id_faculty_id_fk" FOREIGN KEY ("recipient_faculty_id") REFERENCES "public"."faculty"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_attendance_session_id_attendance_sessions_id_fk" FOREIGN KEY ("attendance_session_id") REFERENCES "public"."attendance_sessions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_change_requests" ADD CONSTRAINT "roster_change_requests_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_change_requests" ADD CONSTRAINT "roster_change_requests_requested_by_faculty_id_faculty_id_fk" FOREIGN KEY ("requested_by_faculty_id") REFERENCES "public"."faculty"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_change_requests" ADD CONSTRAINT "roster_change_requests_reviewed_by_faculty_id_faculty_id_fk" FOREIGN KEY ("reviewed_by_faculty_id") REFERENCES "public"."faculty"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_att_rec_session" ON "attendance_records" USING btree ("attendance_session_id");--> statement-breakpoint
CREATE INDEX "idx_att_rec_student" ON "attendance_records" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "idx_att_sess_date" ON "attendance_sessions" USING btree ("attendance_date");--> statement-breakpoint
CREATE INDEX "idx_att_sess_dept" ON "attendance_sessions" USING btree ("department_id");--> statement-breakpoint
CREATE INDEX "idx_att_sess_class" ON "attendance_sessions" USING btree ("class_id");--> statement-breakpoint
CREATE INDEX "idx_att_sess_academic_year" ON "attendance_sessions" USING btree ("academic_year");--> statement-breakpoint
CREATE INDEX "idx_att_sess_faculty" ON "attendance_sessions" USING btree ("faculty_id");--> statement-breakpoint
CREATE INDEX "idx_att_sess_subject" ON "attendance_sessions" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "idx_class_teacher_dept_year" ON "class_teacher_assignments" USING btree ("department_id","academic_year","academic_session");--> statement-breakpoint
CREATE INDEX "idx_classes_dept" ON "classes" USING btree ("department_id");--> statement-breakpoint
CREATE INDEX "idx_classes_year" ON "classes" USING btree ("year");--> statement-breakpoint
CREATE INDEX "idx_classes_academic_year" ON "classes" USING btree ("academic_year");--> statement-breakpoint
CREATE INDEX "idx_departments_code" ON "departments" USING btree ("code");--> statement-breakpoint
CREATE INDEX "idx_exams_dept" ON "exams" USING btree ("department_id");--> statement-breakpoint
CREATE INDEX "idx_exams_class" ON "exams" USING btree ("class_id");--> statement-breakpoint
CREATE INDEX "idx_exams_subject" ON "exams" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "idx_faculty_dept" ON "faculty" USING btree ("department_id");--> statement-breakpoint
CREATE INDEX "idx_faculty_employee_id" ON "faculty" USING btree ("employee_id");--> statement-breakpoint
CREATE INDEX "idx_faculty_subject" ON "faculty" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "idx_faculty_assignments_faculty" ON "faculty_assignments" USING btree ("faculty_id");--> statement-breakpoint
CREATE INDEX "idx_faculty_assignments_class" ON "faculty_assignments" USING btree ("class_id");--> statement-breakpoint
CREATE INDEX "idx_fac_att_faculty" ON "faculty_attendance" USING btree ("faculty_id");--> statement-breakpoint
CREATE INDEX "idx_fac_att_date" ON "faculty_attendance" USING btree ("date");--> statement-breakpoint
CREATE INDEX "idx_leaves_dept" ON "faculty_leave_applications" USING btree ("department_id");--> statement-breakpoint
CREATE INDEX "idx_leaves_faculty" ON "faculty_leave_applications" USING btree ("faculty_id");--> statement-breakpoint
CREATE INDEX "idx_leaves_status" ON "faculty_leave_applications" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_marks_student" ON "marks" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "idx_marks_exam" ON "marks" USING btree ("exam_id");--> statement-breakpoint
CREATE INDEX "idx_notif_recipient" ON "notifications" USING btree ("recipient_user_id");--> statement-breakpoint
CREATE INDEX "idx_notif_is_read" ON "notifications" USING btree ("is_read");--> statement-breakpoint
CREATE INDEX "idx_notif_created" ON "notifications" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_roster_req_dept" ON "roster_change_requests" USING btree ("department_id");--> statement-breakpoint
CREATE INDEX "idx_roster_req_status" ON "roster_change_requests" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_sessions_user_expires" ON "sessions" USING btree ("user_id","expires_at");--> statement-breakpoint
CREATE INDEX "idx_students_reg_no" ON "students" USING btree ("register_number");--> statement-breakpoint
CREATE INDEX "idx_students_dept" ON "students" USING btree ("department_id");--> statement-breakpoint
CREATE INDEX "idx_students_class" ON "students" USING btree ("class_id");--> statement-breakpoint
CREATE INDEX "idx_students_semester" ON "students" USING btree ("semester");--> statement-breakpoint
CREATE INDEX "idx_subjects_dept" ON "subjects" USING btree ("department_id");--> statement-breakpoint
CREATE INDEX "idx_subjects_semester" ON "subjects" USING btree ("semester");--> statement-breakpoint
CREATE INDEX "idx_users_role" ON "users" USING btree ("role");--> statement-breakpoint
CREATE INDEX "idx_users_dept" ON "users" USING btree ("department_id");