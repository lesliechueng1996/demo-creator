import 'server-only';

import { and, eq, inArray } from 'drizzle-orm';
import { deckIdSchema } from '@/domain/decks/schema';
import { requireOwnedDeck, requireOwnedJob } from '@/lib/access';
import { db } from '@/lib/db';
import { type JobPayload, job } from '@/lib/db/schema';
import { BadRequestException, ConflictException } from '@/lib/http/errors';
import { wakeJobWorker } from './host';
import { findCurrentDeckJob } from './runtime';
import {
  jobIdSchema,
  parseWithSchema,
  startDeckJobInputSchema,
} from './schema';
import type { JobDto, StartDeckJobInput } from './types';
import {
  CONTENT_MUTATING_JOB_TYPES,
  isContentMutatingJobType,
  JOB_MUTEX_MESSAGE,
  STUB_JOB_STEPS,
} from './types';

function toJobDto(row: typeof job.$inferSelect): JobDto {
  return {
    id: row.id,
    deckId: row.deckId,
    type: row.type,
    status: row.status,
    progressCurrent: row.progressCurrent,
    progressTotal: row.progressTotal,
    error: row.error,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function isUniqueViolation(error: unknown) {
  let current: unknown = error;

  while (current && typeof current === 'object') {
    if ('code' in current && current.code === '23505') {
      return true;
    }

    current = 'cause' in current ? current.cause : undefined;
  }

  return false;
}

async function requireNoMutatingJob(deckId: string, type: JobDto['type']) {
  if (!isContentMutatingJobType(type)) {
    return;
  }

  const [active] = await db
    .select({ id: job.id })
    .from(job)
    .where(
      and(
        eq(job.deckId, deckId),
        inArray(job.status, ['queued', 'running']),
        inArray(job.type, [...CONTENT_MUTATING_JOB_TYPES]),
      ),
    )
    .limit(1);

  if (active) {
    throw new ConflictException(JOB_MUTEX_MESSAGE);
  }
}

export async function getCurrentDeckJob(userId: string, deckId: string) {
  const ownedDeckId = parseWithSchema(deckIdSchema, deckId);
  await requireOwnedDeck(userId, ownedDeckId);
  const current = await findCurrentDeckJob(ownedDeckId);
  return current ? toJobDto(current) : null;
}

export async function startDeckJob(
  userId: string,
  deckId: string,
  input: StartDeckJobInput,
) {
  const ownedDeckId = parseWithSchema(deckIdSchema, deckId);
  const parsed = parseWithSchema(startDeckJobInputSchema, input);
  await requireOwnedDeck(userId, ownedDeckId);
  await requireNoMutatingJob(ownedDeckId, parsed.type);

  const payload: JobPayload = parsed.stub
    ? {
        stub: true,
        ...(parsed.failAt ? { failAt: parsed.failAt } : {}),
      }
    : {};

  try {
    const [row] = await db
      .insert(job)
      .values({
        id: crypto.randomUUID(),
        deckId: ownedDeckId,
        type: parsed.type,
        status: 'queued',
        progressCurrent: 0,
        progressTotal: parsed.stub ? STUB_JOB_STEPS : 0,
        payload,
      })
      .returning();

    wakeJobWorker();
    return toJobDto(row);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictException(JOB_MUTEX_MESSAGE);
    }

    throw error;
  }
}

export async function cancelDeckJob(
  userId: string,
  deckId: string,
  jobId: string,
) {
  const ownedDeckId = parseWithSchema(deckIdSchema, deckId);
  const ownedJobId = parseWithSchema(jobIdSchema, jobId);
  await requireOwnedDeck(userId, ownedDeckId);
  const current = await requireOwnedJob(userId, ownedJobId);

  if (current.deckId !== ownedDeckId) {
    throw new BadRequestException('找不到这个任务。');
  }

  if (current.status !== 'queued' && current.status !== 'running') {
    throw new BadRequestException('只能取消排队中或进行中的任务。');
  }

  const [row] = await db
    .update(job)
    .set({
      status: 'cancelled',
      finishedAt: new Date(),
    })
    .where(
      and(eq(job.id, ownedJobId), inArray(job.status, ['queued', 'running'])),
    )
    .returning();

  if (!row) {
    throw new BadRequestException('只能取消排队中或进行中的任务。');
  }

  return toJobDto(row);
}

export async function retryDeckJob(
  userId: string,
  deckId: string,
  jobId: string,
) {
  const ownedDeckId = parseWithSchema(deckIdSchema, deckId);
  const ownedJobId = parseWithSchema(jobIdSchema, jobId);
  await requireOwnedDeck(userId, ownedDeckId);
  const current = await requireOwnedJob(userId, ownedJobId);

  if (current.deckId !== ownedDeckId) {
    throw new BadRequestException('找不到这个任务。');
  }

  if (current.status !== 'failed') {
    throw new BadRequestException('只能重试失败的任务。');
  }

  await requireNoMutatingJob(ownedDeckId, current.type);

  try {
    const [row] = await db
      .update(job)
      .set({
        status: 'queued',
        progressCurrent: 0,
        error: null,
        startedAt: null,
        finishedAt: null,
      })
      .where(and(eq(job.id, ownedJobId), eq(job.status, 'failed')))
      .returning();

    if (!row) {
      throw new BadRequestException('只能重试失败的任务。');
    }

    wakeJobWorker();
    return toJobDto(row);
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ConflictException(JOB_MUTEX_MESSAGE);
    }

    throw error;
  }
}
