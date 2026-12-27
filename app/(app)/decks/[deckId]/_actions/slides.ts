'use server';

import { revalidatePath } from 'next/cache';
import type { ActionResult } from '@/app/(app)/_actions/result';
import { runWorkspaceAction } from '@/app/(app)/_actions/run';
import {
  addUserSlide,
  deleteUserSlide,
  reorderUserSlides,
  setUserSlideHidden,
  setUserSlideLocked,
} from '@/domain/decks';
import { deckHref } from '@/domain/decks/keys';
import type { AddSlideResult, DeleteSlideResult } from '@/domain/decks/types';

const DECK_NOT_FOUND_MESSAGE = '找不到这个演示文稿。';
const SLIDE_NOT_FOUND_MESSAGE = '找不到这张幻灯片。';

function revalidateEditor(deckId: string, includeLibrary = false) {
  revalidatePath(deckHref(deckId));
  if (includeLibrary) {
    revalidatePath('/');
  }
}

export async function addSlideAction(
  deckId: string,
  afterSlideId: string,
): Promise<ActionResult<AddSlideResult>> {
  const result = await runWorkspaceAction(
    (userId) => addUserSlide(userId, deckId, afterSlideId),
    SLIDE_NOT_FOUND_MESSAGE,
  );

  if (result.ok) {
    revalidateEditor(deckId, true);
  }

  return result;
}

export async function deleteSlideAction(
  deckId: string,
  slideId: string,
): Promise<ActionResult<DeleteSlideResult>> {
  const result = await runWorkspaceAction(
    (userId) => deleteUserSlide(userId, deckId, slideId),
    SLIDE_NOT_FOUND_MESSAGE,
  );

  if (result.ok) {
    revalidateEditor(deckId, true);
  }

  return result;
}

export async function reorderSlidesAction(
  deckId: string,
  slideIds: string[],
): Promise<ActionResult> {
  const result = await runWorkspaceAction(async (userId) => {
    await reorderUserSlides(userId, deckId, slideIds);
    return undefined;
  }, DECK_NOT_FOUND_MESSAGE);

  if (result.ok) {
    revalidateEditor(deckId);
  }

  return result;
}

export async function setSlideLockedAction(
  deckId: string,
  slideId: string,
  locked: boolean,
): Promise<ActionResult> {
  const result = await runWorkspaceAction(async (userId) => {
    await setUserSlideLocked(userId, deckId, slideId, locked);
    return undefined;
  }, SLIDE_NOT_FOUND_MESSAGE);

  if (result.ok) {
    revalidateEditor(deckId);
  }

  return result;
}

export async function setSlideHiddenAction(
  deckId: string,
  slideId: string,
  hidden: boolean,
): Promise<ActionResult> {
  const result = await runWorkspaceAction(async (userId) => {
    await setUserSlideHidden(userId, deckId, slideId, hidden);
    return undefined;
  }, SLIDE_NOT_FOUND_MESSAGE);

  if (result.ok) {
    revalidateEditor(deckId);
  }

  return result;
}
