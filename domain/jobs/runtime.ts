import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from '@/lib/db';
import { type JobPayload, job } from '@/lib/db/schema';
import { createLogger } from '@/lib/logger';
import {
  JOB_INTERRUPTED_MESSAGE,
  JOB_STUB_FAILED_MESSAGE,
  JOB_UNIMPLEMENTED_MESSAGE,
  STUB_JOB_STEP_MS,
  STUB_JOB_STEPS,
} from './types';

const log = createLogger('jobs');

function sleep(ms: number) {
  return Bun.sleep(ms);
}

async function readJob(jobId: string) {
  const [row] = await db.select().from(job).where(eq(job.id, jobId)).limit(1);
  return row ?? null;
}

async function updateRunningJob(
  jobId: string,
  values: Partial<typeof job.$inferInsert>,
) {
  const [row] = await db
    .update(job)
    .set(values)
    .where(and(eq(job.id, jobId), eq(job.status, 'running')))
    .returning();

  return row ?? null;
}

export async function failInterruptedJobs() {
  const now = new Date();
  await db
    .update(job)
    .set({
      status: 'failed',
      error: JOB_INTERRUPTED_MESSAGE,
      finishedAt: now,
    })
    .where(eq(job.status, 'running'));
}

export async function claimNextQueuedJob() {
  return db.transaction(async (tx) => {
    const [queued] = await tx
      .select()
      .from(job)
      .where(eq(job.status, 'queued'))
      .orderBy(asc(job.createdAt), asc(job.id))
      .limit(1)
      .for('update', { skipLocked: true });

    if (!queued) {
      return null;
    }

    const now = new Date();
    const [claimed] = await tx
      .update(job)
      .set({
        status: 'running',
        startedAt: now,
        finishedAt: null,
        error: null,
      })
      .where(and(eq(job.id, queued.id), eq(job.status, 'queued')))
      .returning();

    return claimed ?? null;
  });
}

async function finishJob(
  jobId: string,
  status: 'succeeded' | 'failed',
  error: string | null,
) {
  await updateRunningJob(jobId, {
    status,
    error,
    finishedAt: new Date(),
  });
}

async function runStubJob(jobId: string, payload: JobPayload) {
  const total = STUB_JOB_STEPS;
  const started = await updateRunningJob(jobId, {
    progressCurrent: 0,
    progressTotal: total,
  });

  if (!started) {
    return;
  }

  for (let step = 1; step <= total; step += 1) {
    await sleep(STUB_JOB_STEP_MS);

    const current = await readJob(jobId);
    if (!current || current.status !== 'running') {
      return;
    }

    if (payload.failAt === step) {
      await finishJob(jobId, 'failed', JOB_STUB_FAILED_MESSAGE);
      return;
    }

    const updated = await updateRunningJob(jobId, {
      progressCurrent: step,
      progressTotal: total,
    });

    if (!updated) {
      return;
    }
  }

  await finishJob(jobId, 'succeeded', null);
}

export async function runClaimedJob(claimed: typeof job.$inferSelect) {
  try {
    if (claimed.payload.stub) {
      await runStubJob(claimed.id, claimed.payload);
      return;
    }

    await finishJob(claimed.id, 'failed', JOB_UNIMPLEMENTED_MESSAGE);
  } catch (error) {
    log.error({ err: error, jobId: claimed.id }, 'job handler failed');
    await finishJob(
      claimed.id,
      'failed',
      error instanceof Error ? error.message : '任务执行失败。',
    );
  }
}

export async function processQueuedJobs() {
  for (;;) {
    const claimed = await claimNextQueuedJob();
    if (!claimed) {
      return;
    }

    await runClaimedJob(claimed);
  }
}

export async function findCurrentDeckJob(deckId: string) {
  const [active] = await db
    .select()
    .from(job)
    .where(
      and(eq(job.deckId, deckId), inArray(job.status, ['queued', 'running'])),
    )
    .orderBy(desc(job.createdAt), desc(job.id))
    .limit(1);

  if (active) {
    return active;
  }

  const [failed] = await db
    .select()
    .from(job)
    .where(and(eq(job.deckId, deckId), eq(job.status, 'failed')))
    .orderBy(desc(job.createdAt), desc(job.id))
    .limit(1);

  return failed ?? null;
}
