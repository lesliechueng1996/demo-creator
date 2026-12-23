import { ensureSeedUser } from '../lib/auth/ensure-user';
import { db } from '../lib/db';

try {
  await ensureSeedUser();
} finally {
  await db.$client.end();
}
