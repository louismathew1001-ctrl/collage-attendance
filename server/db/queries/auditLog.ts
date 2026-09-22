import crypto from 'crypto';
import { getDb } from '../connection.ts';
import { sql } from 'drizzle-orm';

export interface AuditLogEntry {
  id?: string;
  actorId?: string;
  actorName?: string;
  actorRole?: string;
  action: string;
  targetType: string;
  targetId?: string;
  departmentId?: string;
  details?: Record<string, any>;
  timestamp?: string;
}

let tableEnsured = false;

/**
 * Ensures the audit_logs table exists in PostgreSQL without altering or truncating any existing tables.
 */
export async function ensureAuditLogTable(): Promise<void> {
  if (tableEnsured) return;
  const pg = getDb();
  try {
    await pg.execute(sql`
      CREATE TABLE IF NOT EXISTS "audit_logs" (
        "id" text PRIMARY KEY,
        "actor_id" text,
        "actor_name" text,
        "actor_role" text,
        "action" varchar(100) NOT NULL,
        "target_type" varchar(100) NOT NULL,
        "target_id" text,
        "department_id" text,
        "details" jsonb,
        "timestamp" timestamp with time zone NOT NULL DEFAULT now()
      );
      ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "department_id" text;
      CREATE INDEX IF NOT EXISTS "idx_audit_logs_action" ON "audit_logs" ("action");
      CREATE INDEX IF NOT EXISTS "idx_audit_logs_actor" ON "audit_logs" ("actor_id");
      CREATE INDEX IF NOT EXISTS "idx_audit_logs_timestamp" ON "audit_logs" ("timestamp");
      CREATE INDEX IF NOT EXISTS "idx_audit_logs_dept" ON "audit_logs" ("department_id");
    `);
    tableEnsured = true;
  } catch (err: any) {
    console.warn('[AUDIT] Note on audit table initialization:', err.message);
  }
}

/**
 * Recursively removes any keys containing password, token, hash, or secret from audit details.
 * Strictly guarantees that temporary passwords, current passwords, hashes, or session tokens are NEVER logged.
 */
export function sanitizeAuditDetails(details: any): any {
  if (!details || typeof details !== 'object') return details;
  if (Array.isArray(details)) {
    return details.map(sanitizeAuditDetails);
  }
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(details)) {
    const lowerKey = key.toLowerCase();
    if (
      lowerKey.includes('password') ||
      lowerKey.includes('token') ||
      lowerKey.includes('hash') ||
      lowerKey.includes('secret') ||
      lowerKey.includes('credential') && (lowerKey.includes('temp') || lowerKey.includes('pass'))
    ) {
      continue;
    }
    if (typeof value === 'object' && value !== null) {
      clean[key] = sanitizeAuditDetails(value);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

/**
 * Safely records an audit log entry in PostgreSQL.
 * Never throws an unhandled error to prevent disrupting caller operations.
 */
export async function recordAuditLog(entry: AuditLogEntry): Promise<void> {
  try {
    await ensureAuditLogTable();
    const pg = getDb();
    const id = entry.id || `audit-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const sanitizedDetails = sanitizeAuditDetails(entry.details || {});

    const deptId = entry.departmentId || sanitizedDetails.departmentId || null;

    await pg.execute(sql`
      INSERT INTO "audit_logs" ("id", "actor_id", "actor_name", "actor_role", "action", "target_type", "target_id", "department_id", "details", "timestamp")
      VALUES (
        ${id},
        ${entry.actorId || 'system'},
        ${entry.actorName || 'System'},
        ${entry.actorRole || 'SYSTEM'},
        ${entry.action},
        ${entry.targetType},
        ${entry.targetId || null},
        ${deptId},
        ${JSON.stringify(sanitizedDetails)}::jsonb,
        now()
      )
    `);
  } catch (err: any) {
    console.error('[AUDIT] Failed to record audit log:', err.message);
  }
}

/**
 * Retrieves recent audit log entries (restricted to Principal and HOD for own department).
 */
export async function getRecentAuditLogs(limit = 100, departmentId?: string): Promise<any[]> {
  try {
    await ensureAuditLogTable();
    const pg = getDb();
    if (departmentId) {
      const result = await pg.execute(sql`
        SELECT "id", "actor_id", "actor_name", "actor_role", "action", "target_type", "target_id", "department_id", "details", "timestamp"
        FROM "audit_logs"
        WHERE "department_id" = ${departmentId} OR ("details"->>'departmentId') = ${departmentId}
        ORDER BY "timestamp" DESC
        LIMIT ${limit}
      `);
      return (result as any).rows || [];
    }

    const result = await pg.execute(sql`
      SELECT "id", "actor_id", "actor_name", "actor_role", "action", "target_type", "target_id", "department_id", "details", "timestamp"
      FROM "audit_logs"
      ORDER BY "timestamp" DESC
      LIMIT ${limit}
    `);
    return (result as any).rows || [];
  } catch (err: any) {
    console.error('[AUDIT] Failed to retrieve audit logs:', err.message);
    return [];
  }
}
