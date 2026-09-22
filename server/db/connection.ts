import 'dotenv/config';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import pkg from 'pg';
const { Pool } = pkg;
import type { Pool as PgPool, PoolConfig } from 'pg';
import { drizzle as drizzleNode, NodePgDatabase } from 'drizzle-orm/node-postgres';
import { drizzle as drizzlePglite, PgliteDatabase } from 'drizzle-orm/pglite';
import { PGlite } from '@electric-sql/pglite';
import * as schema from './schema.ts';

export type AnyPgDatabase = NodePgDatabase<typeof schema> | PgliteDatabase<typeof schema>;

let dbInstance: AnyPgDatabase | null = null;
let pgPoolInstance: PgPool | null = null;
let pgliteClient: PGlite | null = null;
let isMigrated = false;

function maskConnectionString(url: string): string {
  try {
    return url.replace(/:\/\/([^:]+):([^@]+)@/, '://$1:***@');
  } catch {
    return '[PROTECTED DATABASE URL]';
  }
}

export function isValidPostgresUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed.startsWith('postgres://') && !trimmed.startsWith('postgresql://')) {
    return false;
  }
  if (/\s/.test(trimmed)) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return Boolean(parsed.hostname && parsed.hostname.length > 0);
  } catch {
    return false;
  }
}

export function getDatabaseUrl(): string | undefined {
  const envUrl = process.env.DATABASE_URL?.trim();
  if (envUrl && isValidPostgresUrl(envUrl)) {
    return envUrl;
  }

  // If process.env.DATABASE_URL was set to an invalid/non-URL string, inspect .env
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envPath)) {
      const parsedEnv = dotenv.parse(fs.readFileSync(envPath, 'utf-8'));
      if (parsedEnv.DATABASE_URL && isValidPostgresUrl(parsedEnv.DATABASE_URL)) {
        return parsedEnv.DATABASE_URL.trim();
      }
    }
  } catch {
    // ignore
  }

  if (envUrl && !isValidPostgresUrl(envUrl)) {
    console.warn('[DB] Configured DATABASE_URL is not a valid postgresql:// connection URL.');
  }

  return undefined;
}

export async function initDatabaseConnection(): Promise<AnyPgDatabase> {
  if (dbInstance) {
    return dbInstance;
  }

  const databaseUrl = getDatabaseUrl();

  if (databaseUrl) {
    const masked = maskConnectionString(databaseUrl);
    console.log(`[DB] Initializing PostgreSQL connection using DATABASE_URL (${masked})...`);

    const poolConfig: PoolConfig = {
      connectionString: databaseUrl,
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    };

    if (
      databaseUrl.includes('sslmode=require') ||
      databaseUrl.includes('supabase.co') ||
      databaseUrl.includes('neon.tech') ||
      databaseUrl.includes('render.com') ||
      process.env.NODE_ENV === 'production'
    ) {
      poolConfig.ssl = { rejectUnauthorized: false };
    }

    let connected = false;
    try {
      const pool = new Pool(poolConfig);
      // Test the connection
      const client = await pool.connect();
      client.release();

      pgPoolInstance = pool;
      dbInstance = drizzleNode(pool, { schema });
      console.log('[DB] PostgreSQL pool connected successfully via node-postgres.');
      connected = true;
    } catch (err: any) {
      if (process.env.NODE_ENV === 'production') {
        console.error('[DB] Failed to connect to PostgreSQL at DATABASE_URL in production:', err.message);
        throw new Error(`PostgreSQL connection failed: ${err.message}`);
      }
      console.warn(
        '[DB] Remote DATABASE_URL is unreachable in preview/development:',
        err.message
      );
      console.warn(
        '[DB] Activating local embedded PostgreSQL engine (PGlite) with persistence.'
      );
    }

    if (!connected) {
      const dataDir = path.resolve(process.cwd(), '.pgdata');
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }

      const pidFile = path.join(dataDir, 'postmaster.pid');
      if (fs.existsSync(pidFile)) {
        try {
          fs.unlinkSync(pidFile);
        } catch {
          // ignore
        }
      }

      try {
        pgliteClient = new PGlite(dataDir);
        await pgliteClient.waitReady;
      } catch (pglErr: any) {
        console.warn('[DB] Re-initializing clean PGlite storage:', pglErr.message);
        fs.rmSync(dataDir, { recursive: true, force: true });
        fs.mkdirSync(dataDir, { recursive: true });
        pgliteClient = new PGlite(dataDir);
        await pgliteClient.waitReady;
      }

      dbInstance = drizzlePglite(pgliteClient, { schema });
      console.log('[DB] Local PostgreSQL engine (PGlite) initialized successfully at', dataDir);
    }
  } else {
    // In production, strictly require DATABASE_URL
    if (process.env.NODE_ENV === 'production') {
      const errorMsg =
        'FATAL: DATABASE_URL environment variable is required to connect to PostgreSQL in production.';
      console.error(`[DB] ${errorMsg}`);
      throw new Error(errorMsg);
    }

    // In local development / preview sandbox without external PostgreSQL URL,
    // use real PostgreSQL engine via PGlite with local directory persistence
    console.warn(
      '[DB] NOTICE: DATABASE_URL is not set. Using local embedded PostgreSQL engine (PGlite) for local development/testing.'
    );
    console.warn('[DB] To connect to an external PostgreSQL instance, set DATABASE_URL in Settings.');

    const dataDir = path.resolve(process.cwd(), '.pgdata');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    const pidFile = path.join(dataDir, 'postmaster.pid');
    if (fs.existsSync(pidFile)) {
      try {
        fs.unlinkSync(pidFile);
      } catch {
        // ignore
      }
    }

    try {
      pgliteClient = new PGlite(dataDir);
      await pgliteClient.waitReady;
    } catch (pglErr: any) {
      console.warn('[DB] Re-initializing clean PGlite storage:', pglErr.message);
      fs.rmSync(dataDir, { recursive: true, force: true });
      fs.mkdirSync(dataDir, { recursive: true });
      pgliteClient = new PGlite(dataDir);
      await pgliteClient.waitReady;
    }

    dbInstance = drizzlePglite(pgliteClient, { schema });
    console.log('[DB] Local PostgreSQL engine (PGlite) initialized successfully at', dataDir);
  }

  // Run schema migrations
  await runMigrations();

  return dbInstance;
}

export async function runMigrations(): Promise<void> {
  if (isMigrated) return;

  const migrationDir = path.resolve(process.cwd(), 'server/db/migrations');
  if (!fs.existsSync(migrationDir)) {
    console.warn('[DB] Migration directory not found at', migrationDir);
    return;
  }

  // Ensure migrations tracking table exists
  const trackSql = `
    CREATE TABLE IF NOT EXISTS "__applied_migrations" (
      "id" serial PRIMARY KEY,
      "filename" varchar(255) NOT NULL UNIQUE,
      "applied_at" timestamp DEFAULT now() NOT NULL
    );
  `;
  if (pgPoolInstance) {
    await pgPoolInstance.query(trackSql);
  } else if (pgliteClient) {
    await pgliteClient.exec(trackSql);
  }

  const files = fs
    .readdirSync(migrationDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    // Check if already applied
    let alreadyApplied = false;
    if (pgPoolInstance) {
      const res = await pgPoolInstance.query(
        'SELECT 1 FROM "__applied_migrations" WHERE "filename" = $1 LIMIT 1',
        [file]
      );
      alreadyApplied = (res.rows?.length || 0) > 0;
    } else if (pgliteClient) {
      const res = await pgliteClient.query(
        'SELECT 1 FROM "__applied_migrations" WHERE "filename" = $1 LIMIT 1',
        [file]
      );
      alreadyApplied = (res.rows?.length || 0) > 0;
    }

    // If 0000 initial migration and departments table already exists, mark applied and skip
    if (!alreadyApplied && file === '0000_curved_franklin_storm.sql') {
      let deptExists = false;
      if (pgPoolInstance) {
        const check = await pgPoolInstance.query(
          "SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'departments' LIMIT 1"
        );
        deptExists = (check.rows?.length || 0) > 0;
      } else if (pgliteClient) {
        const check = await pgliteClient.query(
          "SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'departments' LIMIT 1"
        );
        deptExists = (check.rows?.length || 0) > 0;
      }
      if (deptExists) {
        alreadyApplied = true;
        if (pgPoolInstance) {
          await pgPoolInstance.query(
            'INSERT INTO "__applied_migrations" ("filename") VALUES ($1) ON CONFLICT DO NOTHING',
            [file]
          );
        } else if (pgliteClient) {
          await pgliteClient.query(
            'INSERT INTO "__applied_migrations" ("filename") VALUES ($1) ON CONFLICT DO NOTHING',
            [file]
          );
        }
      }
    }

    if (alreadyApplied) {
      continue;
    }

    const filePath = path.join(migrationDir, file);
    const sqlContent = fs.readFileSync(filePath, 'utf-8');
    const statements = sqlContent.split('--> statement-breakpoint');

    console.log(`[DB] Applying migration ${file}...`);
    for (const stmt of statements) {
      const cleanStmt = stmt.trim();
      if (!cleanStmt) continue;

      if (pgPoolInstance) {
        try {
          await pgPoolInstance.query(cleanStmt);
        } catch (err: any) {
          if (
            !err.message?.includes('already exists') &&
            !err.message?.includes('duplicate key') &&
            !err.message?.includes('does not exist')
          ) {
            console.error(`[DB] Migration statement error in ${file}:`, err.message);
          }
        }
      } else if (pgliteClient) {
        try {
          await pgliteClient.exec(cleanStmt);
        } catch (err: any) {
          if (
            !err.message?.includes('already exists') &&
            !err.message?.includes('duplicate key') &&
            !err.message?.includes('does not exist')
          ) {
            console.error(`[DB] Migration statement error in ${file}:`, err.message);
          }
        }
      }
    }

    // Record migration as applied
    if (pgPoolInstance) {
      await pgPoolInstance.query(
        'INSERT INTO "__applied_migrations" ("filename") VALUES ($1) ON CONFLICT DO NOTHING',
        [file]
      );
    } else if (pgliteClient) {
      await pgliteClient.query(
        'INSERT INTO "__applied_migrations" ("filename") VALUES ($1) ON CONFLICT DO NOTHING',
        [file]
      );
    }
  }

  isMigrated = true;
  console.log('[DB] PostgreSQL migrations applied successfully.');
}

export function getDb(): AnyPgDatabase {
  if (!dbInstance) {
    throw new Error('Database not initialized. Call initDatabaseConnection() first.');
  }
  return dbInstance;
}

export function getRawPool(): PgPool | null {
  return pgPoolInstance;
}

export function getPgliteClient(): PGlite | null {
  return pgliteClient;
}

export async function closeDatabaseConnection(): Promise<void> {
  if (pgPoolInstance) {
    await pgPoolInstance.end();
    pgPoolInstance = null;
  }
  if (pgliteClient) {
    await pgliteClient.close();
    pgliteClient = null;
  }
  dbInstance = null;
  isMigrated = false;
  console.log('[DB] Database connection closed.');
}
