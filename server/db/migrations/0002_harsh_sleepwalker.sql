ALTER TABLE "attendance_records" DROP CONSTRAINT "attendance_records_class_id_classes_id_fk";
--> statement-breakpoint
ALTER TABLE "attendance_records" DROP CONSTRAINT "attendance_records_subject_id_subjects_id_fk";
--> statement-breakpoint
ALTER TABLE "attendance_records" DROP CONSTRAINT "attendance_records_marked_by_faculty_id_faculty_id_fk";
--> statement-breakpoint
ALTER TABLE "attendance_records" DROP CONSTRAINT "attendance_records_attendance_session_id_attendance_sessions_id_fk";
--> statement-breakpoint
ALTER TABLE "attendance_records" DROP CONSTRAINT "attendance_records_student_id_students_id_fk";
--> statement-breakpoint
ALTER TABLE "attendance_sessions" DROP CONSTRAINT "attendance_sessions_faculty_id_faculty_id_fk";
--> statement-breakpoint
ALTER TABLE "attendance_sessions" DROP CONSTRAINT "attendance_sessions_department_id_departments_id_fk";
--> statement-breakpoint
ALTER TABLE "attendance_sessions" DROP CONSTRAINT "attendance_sessions_class_id_classes_id_fk";
--> statement-breakpoint
ALTER TABLE "attendance_sessions" DROP CONSTRAINT "attendance_sessions_subject_id_subjects_id_fk";
--> statement-breakpoint
ALTER TABLE "class_teacher_assignments" DROP CONSTRAINT "class_teacher_assignments_faculty_id_faculty_id_fk";
--> statement-breakpoint
ALTER TABLE "class_teacher_assignments" DROP CONSTRAINT "class_teacher_assignments_department_id_departments_id_fk";
--> statement-breakpoint
ALTER TABLE "classes" DROP CONSTRAINT "classes_department_id_departments_id_fk";
--> statement-breakpoint
ALTER TABLE "exams" DROP CONSTRAINT "exams_subject_id_subjects_id_fk";
--> statement-breakpoint
ALTER TABLE "exams" DROP CONSTRAINT "exams_class_id_classes_id_fk";
--> statement-breakpoint
ALTER TABLE "exams" DROP CONSTRAINT "exams_department_id_departments_id_fk";
--> statement-breakpoint
ALTER TABLE "exams" DROP CONSTRAINT "exams_created_by_faculty_id_faculty_id_fk";
--> statement-breakpoint
ALTER TABLE "faculty" DROP CONSTRAINT "faculty_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "faculty" DROP CONSTRAINT "faculty_department_id_departments_id_fk";
--> statement-breakpoint
ALTER TABLE "faculty" DROP CONSTRAINT "faculty_subject_id_subjects_id_fk";
--> statement-breakpoint
ALTER TABLE "faculty_assignments" DROP CONSTRAINT "faculty_assignments_faculty_id_faculty_id_fk";
--> statement-breakpoint
ALTER TABLE "faculty_assignments" DROP CONSTRAINT "faculty_assignments_department_id_departments_id_fk";
--> statement-breakpoint
ALTER TABLE "faculty_assignments" DROP CONSTRAINT "faculty_assignments_class_id_classes_id_fk";
--> statement-breakpoint
ALTER TABLE "faculty_assignments" DROP CONSTRAINT "faculty_assignments_subject_id_subjects_id_fk";
--> statement-breakpoint
ALTER TABLE "faculty_attendance" DROP CONSTRAINT "faculty_attendance_faculty_id_faculty_id_fk";
--> statement-breakpoint
ALTER TABLE "faculty_leave_applications" DROP CONSTRAINT "faculty_leave_applications_faculty_id_faculty_id_fk";
--> statement-breakpoint
ALTER TABLE "faculty_leave_applications" DROP CONSTRAINT "faculty_leave_applications_department_id_departments_id_fk";
--> statement-breakpoint
ALTER TABLE "faculty_leave_applications" DROP CONSTRAINT "faculty_leave_applications_reviewed_by_faculty_id_faculty_id_fk";
--> statement-breakpoint
ALTER TABLE "marks" DROP CONSTRAINT "marks_student_id_students_id_fk";
--> statement-breakpoint
ALTER TABLE "marks" DROP CONSTRAINT "marks_exam_id_exams_id_fk";
--> statement-breakpoint
ALTER TABLE "marks" DROP CONSTRAINT "marks_entered_by_faculty_id_faculty_id_fk";
--> statement-breakpoint
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_recipient_faculty_id_faculty_id_fk";
--> statement-breakpoint
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_attendance_session_id_attendance_sessions_id_fk";
--> statement-breakpoint
ALTER TABLE "roster_change_requests" DROP CONSTRAINT "roster_change_requests_department_id_departments_id_fk";
--> statement-breakpoint
ALTER TABLE "roster_change_requests" DROP CONSTRAINT "roster_change_requests_requested_by_faculty_id_faculty_id_fk";
--> statement-breakpoint
ALTER TABLE "roster_change_requests" DROP CONSTRAINT "roster_change_requests_reviewed_by_faculty_id_faculty_id_fk";
--> statement-breakpoint
ALTER TABLE "students" DROP CONSTRAINT "students_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "students" DROP CONSTRAINT "students_department_id_departments_id_fk";
--> statement-breakpoint
ALTER TABLE "students" DROP CONSTRAINT "students_class_id_classes_id_fk";
--> statement-breakpoint
ALTER TABLE "subjects" DROP CONSTRAINT "subjects_department_id_departments_id_fk";
--> statement-breakpoint
DROP INDEX "idx_att_rec_date";--> statement-breakpoint
DROP INDEX "idx_att_rec_class";--> statement-breakpoint
DROP INDEX "idx_att_rec_subject";--> statement-breakpoint
ALTER TABLE "attendance_records" ALTER COLUMN "attendance_session_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_attendance_session_id_attendance_sessions_id_fk" FOREIGN KEY ("attendance_session_id") REFERENCES "public"."attendance_sessions"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_faculty_id_faculty_id_fk" FOREIGN KEY ("faculty_id") REFERENCES "public"."faculty"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_sessions" ADD CONSTRAINT "attendance_sessions_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_teacher_assignments" ADD CONSTRAINT "class_teacher_assignments_faculty_id_faculty_id_fk" FOREIGN KEY ("faculty_id") REFERENCES "public"."faculty"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_teacher_assignments" ADD CONSTRAINT "class_teacher_assignments_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "classes" ADD CONSTRAINT "classes_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exams" ADD CONSTRAINT "exams_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exams" ADD CONSTRAINT "exams_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exams" ADD CONSTRAINT "exams_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exams" ADD CONSTRAINT "exams_created_by_faculty_id_faculty_id_fk" FOREIGN KEY ("created_by_faculty_id") REFERENCES "public"."faculty"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty" ADD CONSTRAINT "faculty_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty" ADD CONSTRAINT "faculty_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty" ADD CONSTRAINT "faculty_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty_assignments" ADD CONSTRAINT "faculty_assignments_faculty_id_faculty_id_fk" FOREIGN KEY ("faculty_id") REFERENCES "public"."faculty"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty_assignments" ADD CONSTRAINT "faculty_assignments_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty_assignments" ADD CONSTRAINT "faculty_assignments_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty_assignments" ADD CONSTRAINT "faculty_assignments_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty_attendance" ADD CONSTRAINT "faculty_attendance_faculty_id_faculty_id_fk" FOREIGN KEY ("faculty_id") REFERENCES "public"."faculty"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty_leave_applications" ADD CONSTRAINT "faculty_leave_applications_faculty_id_faculty_id_fk" FOREIGN KEY ("faculty_id") REFERENCES "public"."faculty"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty_leave_applications" ADD CONSTRAINT "faculty_leave_applications_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "faculty_leave_applications" ADD CONSTRAINT "faculty_leave_applications_reviewed_by_faculty_id_faculty_id_fk" FOREIGN KEY ("reviewed_by_faculty_id") REFERENCES "public"."faculty"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marks" ADD CONSTRAINT "marks_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marks" ADD CONSTRAINT "marks_exam_id_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."exams"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marks" ADD CONSTRAINT "marks_entered_by_faculty_id_faculty_id_fk" FOREIGN KEY ("entered_by_faculty_id") REFERENCES "public"."faculty"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_faculty_id_faculty_id_fk" FOREIGN KEY ("recipient_faculty_id") REFERENCES "public"."faculty"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_attendance_session_id_attendance_sessions_id_fk" FOREIGN KEY ("attendance_session_id") REFERENCES "public"."attendance_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_change_requests" ADD CONSTRAINT "roster_change_requests_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_change_requests" ADD CONSTRAINT "roster_change_requests_requested_by_faculty_id_faculty_id_fk" FOREIGN KEY ("requested_by_faculty_id") REFERENCES "public"."faculty"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_change_requests" ADD CONSTRAINT "roster_change_requests_reviewed_by_faculty_id_faculty_id_fk" FOREIGN KEY ("reviewed_by_faculty_id") REFERENCES "public"."faculty"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "unq_att_sess_class_slot" ON "attendance_sessions" USING btree ("class_id","subject_id","attendance_date","time_slot") WHERE "class_id" IS NOT NULL AND "time_slot" IS NOT NULL AND "time_slot" != '';--> statement-breakpoint
CREATE UNIQUE INDEX "unq_att_sess_dept_year_slot" ON "attendance_sessions" USING btree ("department_id","academic_year","subject_id","attendance_date","time_slot") WHERE "class_id" IS NULL AND "time_slot" IS NOT NULL AND "time_slot" != '';--> statement-breakpoint
CREATE UNIQUE INDEX "unq_active_class_teacher" ON "class_teacher_assignments" USING btree ("department_id","academic_year","academic_session") WHERE "is_active" = true;--> statement-breakpoint
CREATE UNIQUE INDEX "unq_dept_active_hod" ON "departments" USING btree ("hod_faculty_id") WHERE "hod_faculty_id" IS NOT NULL AND "is_active" = true;--> statement-breakpoint
ALTER TABLE "attendance_records" DROP COLUMN "class_id";--> statement-breakpoint
ALTER TABLE "attendance_records" DROP COLUMN "subject_id";--> statement-breakpoint
ALTER TABLE "attendance_records" DROP COLUMN "date";--> statement-breakpoint
ALTER TABLE "attendance_records" DROP COLUMN "time_slot";--> statement-breakpoint
ALTER TABLE "attendance_records" DROP COLUMN "marked_by_faculty_id";