'use server';

import { revalidatePath } from 'next/cache';
import type { ActionResult } from '@/app/(app)/_actions/result';
import { runWorkspaceAction } from '@/app/(app)/_actions/run';
import { deckHref } from '@/domain/decks/keys';
import { cancelDeckJob, retryDeckJob, startDeckJob } from '@/domain/jobs';
import type { JobDto, StartDeckJobInput } from '@/domain/jobs/types';

const DECK_NOT_FOUND_MESSAGE = '找不到这个演示文稿。';
const JOB_NOT_FOUND_MESSAGE = '找不到这个任务。';

function revalidateEditor(deckId: string) {
  revalidatePath(deckHref(deckId));
}

export async function startDeckJobAction(
  deckId: string,
  input: StartDeckJobInput,
): Promise<ActionResult<JobDto>> {
  const result = await runWorkspaceAction(
    (userId) => startDeckJob(userId, deckId, input),
    DECK_NOT_FOUND_MESSAGE,
  );

  if (result.ok) {
    revalidateEditor(deckId);
  }

  return result;
}

export async function cancelDeckJobAction(
  deckId: string,
  jobId: string,
): Promise<ActionResult<JobDto>> {
  const result = await runWorkspaceAction(
    (userId) => cancelDeckJob(userId, deckId, jobId),
    JOB_NOT_FOUND_MESSAGE,
  );

  if (result.ok) {
    revalidateEditor(deckId);
  }

  return result;
}

export async function retryDeckJobAction(
  deckId: string,
  jobId: string,
): Promise<ActionResult<JobDto>> {
  const result = await runWorkspaceAction(
    (userId) => retryDeckJob(userId, deckId, jobId),
    JOB_NOT_FOUND_MESSAGE,
  );

  if (result.ok) {
    revalidateEditor(deckId);
  }

  return result;
}
