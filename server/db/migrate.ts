import 'dotenv/config';
import { initDatabaseConnection, closeDatabaseConnection } from './connection.ts';

async function main() {
  console.log('[MIGRATION] Checking and applying pending database migrations...');
  try {
    await initDatabaseConnection();
    console.log('[MIGRATION] Database migrations verified successfully.');
    await closeDatabaseConnection();
    process.exit(0);
  } catch (err: any) {
    console.error('[MIGRATION] Migration error:', err.message);
    process.exit(1);
  }
}

main();
