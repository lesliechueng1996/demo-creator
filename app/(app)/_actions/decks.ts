'use server';

import { revalidatePath } from 'next/cache';
import { createUserDeck, deleteUserDeck, updateUserDeck } from '@/domain/decks';
import { deckHref } from '@/domain/decks/keys';
import type { CreateDeckInput, DeckDto } from '@/domain/decks/types';
import type { ActionResult } from './result';
import { runWorkspaceAction } from './run';

const DECK_NOT_FOUND_MESSAGE = '找不到这个演示文稿。';
const FOLDER_NOT_FOUND_MESSAGE = '找不到这个文件夹。';

export async function createDeckAction(
  input: CreateDeckInput,
): Promise<ActionResult<DeckDto>> {
  return runWorkspaceAction(
    (userId) => createUserDeck(userId, input),
    FOLDER_NOT_FOUND_MESSAGE,
  );
}

export async function renameDeckAction(
  deckId: string,
  title: string,
): Promise<ActionResult<DeckDto>> {
  const result = await runWorkspaceAction(
    (userId) => updateUserDeck(userId, deckId, { title }),
    DECK_NOT_FOUND_MESSAGE,
  );

  if (result.ok) {
    revalidatePath('/');
    revalidatePath(deckHref(deckId));
  }

  return result;
}

export async function moveDeckAction(
  deckId: string,
  folderId: string | null,
): Promise<ActionResult<DeckDto>> {
  const result = await runWorkspaceAction(
    (userId) => updateUserDeck(userId, deckId, { folderId }),
    '找不到这个演示文稿或文件夹。',
  );

  if (result.ok) {
    revalidatePath(deckHref(deckId));
  }

  return result;
}

export async function deleteDeckAction(deckId: string): Promise<ActionResult> {
  const result = await runWorkspaceAction(async (userId) => {
    await deleteUserDeck(userId, deckId);
    return undefined;
  }, DECK_NOT_FOUND_MESSAGE);

  if (result.ok) {
    revalidatePath(deckHref(deckId));
  }

  return result;
}
