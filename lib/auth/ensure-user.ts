import { isAPIError } from 'better-auth/api';
import { eq } from 'drizzle-orm';
import { config } from '../config';
import { db } from '../db';
import { user } from '../db/schema';
import { createLogger } from '../logger';
import { auth } from './index';

const log = createLogger('seed');

export async function ensureSeedUser() {
  const email = config.seedUser.email.trim().toLowerCase();
  const password = config.seedUser.password;

  if (!email || !password) {
    log.info('skipped: SEED_USER_EMAIL or SEED_USER_PASSWORD is not set');
    return;
  }

  const existing = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email))
    .limit(1);

  if (existing.length > 0) {
    log.info({ email }, 'user already exists');
    return;
  }

  try {
    await auth.api.createUser({
      body: {
        email,
        password,
        name: config.seedUser.name,
        role: config.seedUser.role,
        data: {
          emailVerified: true,
        },
      },
    });
    log.info({ email, role: config.seedUser.role }, 'created user');
  } catch (error) {
    if (isAPIError(error) && error.status === 400) {
      log.info({ email }, 'user already exists');
      return;
    }
    log.error({ err: error, email }, 'failed to create user');
    throw error;
  }
}
