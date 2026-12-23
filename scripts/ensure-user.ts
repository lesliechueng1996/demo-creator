import { ensureSeedUser } from '../lib/auth/ensure-user';
import { db } from '../lib/db';
import { createLogger } from '../lib/logger';

const log = createLogger('seed');

try {
  await ensureSeedUser();
} catch (error) {
  log.error({ err: error }, 'seed failed');
  process.exitCode = 1;
} finally {
  await db.$client.end();
}
