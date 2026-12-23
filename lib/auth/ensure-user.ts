import { isAPIError } from 'better-auth/api';
import { eq } from 'drizzle-orm';
import { config } from '../config';
import { db } from '../db';
import { user } from '../db/schema';
import { auth } from './index';

export async function ensureSeedUser() {
  const email = config.seedUser.email.trim().toLowerCase();
  const password = config.seedUser.password;

  if (!email || !password) {
    console.info(
      '[seed] skipped: SEED_USER_EMAIL or SEED_USER_PASSWORD is not set',
    );
    return;
  }

  const existing = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email))
    .limit(1);

  if (existing.length > 0) {
    console.info(`[seed] user ${email} already exists`);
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
    console.info(`[seed] created user ${email}`);
  } catch (error) {
    if (isAPIError(error) && error.status === 400) {
      console.info(`[seed] user ${email} already exists`);
      return;
    }
    throw error;
  }
}
