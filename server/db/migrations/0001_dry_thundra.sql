CREATE TABLE "system_settings" (
	"key" varchar(100) PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"description" text,
	"category" varchar(50) DEFAULT 'GENERAL' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"updated_by" text
);
--> statement-breakpoint
ALTER TABLE "attendance_records" DROP CONSTRAINT IF EXISTS "unq_session_student";--> statement-breakpoint
ALTER TABLE "attendance_records" ALTER COLUMN "attendance_session_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "faculty" ALTER COLUMN "department_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD COLUMN "class_id" text;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD COLUMN "subject_id" text;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD COLUMN "date" text;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD COLUMN "time_slot" text;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD COLUMN "marked_by_faculty_id" text;--> statement-breakpoint
CREATE INDEX "idx_sys_settings_category" ON "system_settings" USING btree ("category");--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_marked_by_faculty_id_faculty_id_fk" FOREIGN KEY ("marked_by_faculty_id") REFERENCES "public"."faculty"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_att_rec_date" ON "attendance_records" USING btree ("date");--> statement-breakpoint
CREATE INDEX "idx_att_rec_class" ON "attendance_records" USING btree ("class_id");--> statement-breakpoint
CREATE INDEX "idx_att_rec_subject" ON "attendance_records" USING btree ("subject_id");--> statement-breakpoint
ALTER TABLE "attendance_records" ADD CONSTRAINT "unq_att_session_student" UNIQUE("attendance_session_id","student_id");