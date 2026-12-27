'use server';

import { revalidatePath } from 'next/cache';
import type { ActionResult } from '@/app/(app)/_actions/result';
import { runWorkspaceAction } from '@/app/(app)/_actions/run';
import { updateDeckSystemPrompt } from '@/domain/decks';
import { deckHref } from '@/domain/decks/keys';
import type { DeckDto } from '@/domain/decks/types';

const DECK_NOT_FOUND_MESSAGE = '找不到这个演示文稿。';

export async function saveDeckSystemPromptAction(
  deckId: string,
  systemPrompt: string,
): Promise<ActionResult<DeckDto>> {
  const result = await runWorkspaceAction(
    (userId) => updateDeckSystemPrompt(userId, deckId, systemPrompt),
    DECK_NOT_FOUND_MESSAGE,
  );

  if (result.ok) {
    revalidatePath(deckHref(deckId));
  }

  return result;
}
