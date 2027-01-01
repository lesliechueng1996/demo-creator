import 'server-only';

import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { asset, deck, folder, job, slide } from '@/lib/db/schema';
import { NotFoundException } from '@/lib/http/errors';

export async function requireOwnedFolder(userId: string, folderId: string) {
  const [row] = await db
    .select()
    .from(folder)
    .where(eq(folder.id, folderId))
    .limit(1);

  if (!row || row.userId !== userId) {
    throw new NotFoundException();
  }

  return row;
}

export async function requireOwnedDeck(userId: string, deckId: string) {
  const [row] = await db
    .select()
    .from(deck)
    .where(eq(deck.id, deckId))
    .limit(1);

  if (!row || row.userId !== userId) {
    throw new NotFoundException();
  }

  return row;
}

export async function requireOwnedSlide(userId: string, slideId: string) {
  const [row] = await db
    .select()
    .from(slide)
    .where(eq(slide.id, slideId))
    .limit(1);

  if (!row) {
    throw new NotFoundException();
  }

  await requireOwnedDeck(userId, row.deckId);
  return row;
}

export async function requireOwnedJob(userId: string, jobId: string) {
  const [row] = await db.select().from(job).where(eq(job.id, jobId)).limit(1);

  if (!row) {
    throw new NotFoundException();
  }

  await requireOwnedDeck(userId, row.deckId);
  return row;
}

export async function requireOwnedAsset(userId: string, assetId: string) {
  const [row] = await db
    .select()
    .from(asset)
    .where(eq(asset.id, assetId))
    .limit(1);

  if (!row || row.userId !== userId) {
    throw new NotFoundException();
  }

  if (row.deckId) {
    await requireOwnedDeck(userId, row.deckId);
  }

  return row;
}
