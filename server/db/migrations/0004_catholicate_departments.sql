-- Migration 0004: Catholicate College Department Structure & Architectural Decoupling
-- Forward-only migration: Non-destructive, preserves all existing tables and data.

-- 1. Add Department Type ('ACADEMIC' vs 'ADMINISTRATIVE')
ALTER TABLE "departments" ADD COLUMN IF NOT EXISTS "type" varchar(30) DEFAULT 'ACADEMIC' NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_departments_type" ON "departments" ("type");

-- 2. Decouple Department and Programme/Course in classes table
ALTER TABLE "classes" ADD COLUMN IF NOT EXISTS "programme_id" text;
CREATE INDEX IF NOT EXISTS "idx_classes_programme" ON "classes" ("programme_id");

-- 3. Register Official 15 Catholicate College Departments/Units (Non-destructively)
INSERT INTO "departments" ("id", "code", "name", "type", "established", "location", "is_active")
VALUES
  ('dept-eng', 'ENG', 'English', 'ACADEMIC', 1952, 'Humanities Block', true),
  ('dept-mal', 'MAL', 'Malayalam', 'ACADEMIC', 1952, 'Humanities Block', true),
  ('dept-hin', 'HIN', 'Hindi', 'ACADEMIC', 1955, 'Humanities Block', true),
  ('dept-phy', 'PHY', 'Physics', 'ACADEMIC', 1957, 'Science Complex', true),
  ('dept-che', 'CHE', 'Chemistry', 'ACADEMIC', 1958, 'Science Complex', true),
  ('dept-ct',  'CT',  'Commerce & Tourism', 'ACADEMIC', 1968, 'Commerce Block', true),
  ('dept-his', 'HIS', 'History', 'ACADEMIC', 1964, 'Social Sciences Wing', true),
  ('dept-mat', 'MAT', 'Mathematics', 'ACADEMIC', 1956, 'Science Complex', true),
  ('dept-bot', 'BOT', 'Botany', 'ACADEMIC', 1959, 'Life Sciences Building', true),
  ('dept-zoo', 'ZOO', 'Zoology', 'ACADEMIC', 1959, 'Life Sciences Building', true),
  ('dept-syr', 'SYR', 'Syriac', 'ACADEMIC', 1953, 'Languages Pavilion', true),
  ('dept-eco', 'ECO', 'Economics', 'ACADEMIC', 1965, 'Social Sciences Wing', true),
  ('dept-ped', 'PED', 'Physical Education', 'ACADEMIC', 1954, 'Sports Complex', true),
  ('dept-ca',  'CA',  'Computer Applications', 'ACADEMIC', 1995, 'IT Tower', true),
  ('dept-adm', 'ADM', 'Administrative Staff', 'ADMINISTRATIVE', 1952, 'Central Administrative Wing', true)
ON CONFLICT ("id") DO UPDATE SET
  "name" = EXCLUDED."name",
  "type" = EXCLUDED."type",
  "location" = EXCLUDED."location";
