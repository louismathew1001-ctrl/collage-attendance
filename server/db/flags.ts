import { db } from '../db.ts';

/**
 * Global database backend mode.
 * In FINAL PostgreSQL mode (DATA_BACKEND=postgres, default true):
 * All Auth, Sessions, Reads, and Writes strictly use PostgreSQL.
 * Silent fallback to memory is disabled.
 */
export function isPostgresMode(): boolean {
  if (
    process.env.DATA_BACKEND === 'memory' ||
    process.env.DATABASE_MODE === 'memory' ||
    process.env.USE_POSTGRES === 'false'
  ) {
    return false;
  }
  // When DATA_BACKEND is set to postgres, strictly enforce PostgreSQL mode
  if (process.env.DATA_BACKEND === 'postgres') {
    return true;
  }
  return db.isPostgresReady();
}

/**
 * Migration flag: determines whether academic READ operations
 * query the PostgreSQL database.
 */
export function isPostgresReadsEnabled(): boolean {
  return isPostgresMode();
}
