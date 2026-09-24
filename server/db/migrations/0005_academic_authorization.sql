-- Migration 0005: Academic Authorization, Subject Teacher Separation, Substitute Assignments & Mark Audit Logs

-- 1. Extend class_teacher_assignments with class_id
ALTER TABLE class_teacher_assignments 
  ADD COLUMN IF NOT EXISTS class_id text REFERENCES classes(id) ON DELETE RESTRICT;

-- 2. Extend faculty_assignments with programme_id, semester, academic_session
ALTER TABLE faculty_assignments 
  ADD COLUMN IF NOT EXISTS programme_id text,
  ADD COLUMN IF NOT EXISTS semester integer,
  ADD COLUMN IF NOT EXISTS academic_session varchar(20) DEFAULT '2026-2027';

-- 3. Create view/alias faculty_subject_assignments
CREATE OR REPLACE VIEW faculty_subject_assignments AS 
  SELECT * FROM faculty_assignments;

-- 4. Create temporary_substitute_assignments table
CREATE TABLE IF NOT EXISTS temporary_substitute_assignments (
  id text PRIMARY KEY,
  substitute_faculty_id text NOT NULL REFERENCES faculty(id) ON DELETE RESTRICT,
  class_id text NOT NULL REFERENCES classes(id) ON DELETE RESTRICT,
  subject_id text NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
  valid_from timestamp NOT NULL,
  valid_until timestamp NOT NULL,
  authorized_by text NOT NULL,
  reason text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_temp_sub_faculty ON temporary_substitute_assignments(substitute_faculty_id);
CREATE INDEX IF NOT EXISTS idx_temp_sub_class ON temporary_substitute_assignments(class_id);
CREATE INDEX IF NOT EXISTS idx_temp_sub_validity ON temporary_substitute_assignments(valid_from, valid_until);

-- 5. Create mark_audit_logs table
CREATE TABLE IF NOT EXISTS mark_audit_logs (
  id text PRIMARY KEY,
  actor_user_id text NOT NULL,
  actor_faculty_id text,
  class_id text NOT NULL,
  student_id text NOT NULL,
  subject_id text NOT NULL,
  exam_id text NOT NULL,
  previous_mark numeric(5, 2),
  new_mark numeric(5, 2),
  action text NOT NULL,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mark_audit_exam ON mark_audit_logs(exam_id);
CREATE INDEX IF NOT EXISTS idx_mark_audit_student ON mark_audit_logs(student_id);
CREATE INDEX IF NOT EXISTS idx_mark_audit_actor ON mark_audit_logs(actor_user_id);
CREATE INDEX IF NOT EXISTS idx_mark_audit_class ON mark_audit_logs(class_id);

-- 6. Backfill class_id on class_teacher_assignments
UPDATE class_teacher_assignments cta
SET class_id = c.id
FROM classes c
WHERE c.department_id = cta.department_id
  AND c.year = cta.academic_year
  AND cta.class_id IS NULL;

-- 7. Backfill programme_id, semester, academic_session on faculty_assignments
UPDATE faculty_assignments fa
SET programme_id = c.programme_id,
    semester = c.semester,
    academic_session = COALESCE(c.academic_year, '2026-2027')
FROM classes c
WHERE fa.class_id = c.id
  AND (fa.programme_id IS NULL OR fa.semester IS NULL);
