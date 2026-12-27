import 'server-only';

import { and, asc, desc, eq, inArray, isNull } from 'drizzle-orm';
import { requireOwnedDeck, requireOwnedFolder } from '@/lib/access';
import { db } from '@/lib/db';
import {
  asset,
  command,
  deck,
  type SlideOutline,
  slide,
  slideVersion,
  storageCleanup,
} from '@/lib/db/schema';
import { createLogger } from '@/lib/logger';
import { deleteObject } from '@/lib/storage';
import {
  createDeckInputSchema,
  deckIdSchema,
  deckSystemPromptSchema,
  parseWithSchema,
  updateDeckInputSchema,
} from './schema';
import type {
  CreateDeckInput,
  DeckDto,
  DeckEditorDto,
  DeckListItemDto,
  EditorSlideDto,
  UpdateDeckInput,
} from './types';

const log = createLogger('decks');

const STARTER_OUTLINE: SlideOutline = {
  title: '',
  bullets: [],
  suggestedVisual: '',
  citations: [],
};

function toDeckDto(row: typeof deck.$inferSelect): DeckDto {
  return {
    id: row.id,
    folderId: row.folderId,
    title: row.title,
    systemPrompt: row.systemPrompt,
    canvasWidth: row.canvasWidth,
    canvasHeight: row.canvasHeight,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function mapAssetIdsByObjectKey(userId: string, objectKeys: string[]) {
  if (objectKeys.length === 0) {
    return new Map<string, string>();
  }

  const assets = await db
    .select({ id: asset.id, objectKey: asset.objectKey })
    .from(asset)
    .where(and(eq(asset.userId, userId), inArray(asset.objectKey, objectKeys)));

  return new Map(assets.map((row) => [row.objectKey, row.id]));
}

async function requireOwnedFolderIfPresent(
  userId: string,
  folderId: string | null,
) {
  if (!folderId) {
    return null;
  }

  return requireOwnedFolder(userId, folderId);
}

function collectObjectKeys(
  assets: Array<{ objectKey: string }>,
  versions: Array<{
    contentKey: string | null;
    composedKey: string | null;
    thumbnailKey: string | null;
  }>,
) {
  const keys = new Set<string>();

  for (const row of assets) {
    if (row.objectKey) {
      keys.add(row.objectKey);
    }
  }

  for (const version of versions) {
    for (const key of [
      version.contentKey,
      version.composedKey,
      version.thumbnailKey,
    ]) {
      if (key) {
        keys.add(key);
      }
    }
  }

  return [...keys];
}

async function recordLeftoverKey(userId: string, objectKey: string) {
  try {
    await db
      .insert(storageCleanup)
      .values({
        id: crypto.randomUUID(),
        userId,
        objectKey,
      })
      .onConflictDoNothing();
  } catch (error) {
    log.error(
      { err: error, objectKey },
      'failed to record leftover object key',
    );
  }
}

export async function listUserDecks(
  userId: string,
  folderId: string | null,
): Promise<DeckListItemDto[]> {
  await requireOwnedFolderIfPresent(userId, folderId);

  const decks = await db
    .select()
    .from(deck)
    .where(
      and(
        eq(deck.userId, userId),
        folderId ? eq(deck.folderId, folderId) : isNull(deck.folderId),
      ),
    )
    .orderBy(desc(deck.updatedAt), desc(deck.createdAt));

  if (decks.length === 0) {
    return [];
  }

  const deckIds = decks.map((row) => row.id);
  const slides = await db
    .select()
    .from(slide)
    .where(inArray(slide.deckId, deckIds))
    .orderBy(asc(slide.order), asc(slide.createdAt));

  const slideCountByDeck = new Map<string, number>();
  const firstSlideByDeck = new Map<string, (typeof slides)[number]>();

  for (const row of slides) {
    slideCountByDeck.set(
      row.deckId,
      (slideCountByDeck.get(row.deckId) ?? 0) + 1,
    );
    if (!firstSlideByDeck.has(row.deckId)) {
      firstSlideByDeck.set(row.deckId, row);
    }
  }

  const versionIds = [...firstSlideByDeck.values()]
    .map((row) => row.currentVersionId)
    .filter((id): id is string => Boolean(id));

  const versions =
    versionIds.length === 0
      ? []
      : await db
          .select()
          .from(slideVersion)
          .where(inArray(slideVersion.id, versionIds));

  const thumbnailKeyByVersion = new Map(
    versions.map((row) => [row.id, row.thumbnailKey]),
  );
  const thumbnailKeys = versions
    .map((row) => row.thumbnailKey)
    .filter((key): key is string => Boolean(key));

  const assets =
    thumbnailKeys.length === 0
      ? []
      : await db
          .select({ id: asset.id, objectKey: asset.objectKey })
          .from(asset)
          .where(
            and(
              eq(asset.userId, userId),
              inArray(asset.objectKey, thumbnailKeys),
            ),
          );

  const assetIdByKey = new Map(assets.map((row) => [row.objectKey, row.id]));

  return decks.map((row) => {
    const firstSlide = firstSlideByDeck.get(row.id);
    const thumbnailKey = firstSlide?.currentVersionId
      ? (thumbnailKeyByVersion.get(firstSlide.currentVersionId) ?? null)
      : null;

    return {
      id: row.id,
      folderId: row.folderId,
      title: row.title,
      updatedAt: row.updatedAt.toISOString(),
      slideCount: slideCountByDeck.get(row.id) ?? 0,
      coverAssetId: thumbnailKey
        ? (assetIdByKey.get(thumbnailKey) ?? null)
        : null,
    };
  });
}

export async function getOwnedDeck(userId: string, deckId: string) {
  const ownedDeckId = parseWithSchema(deckIdSchema, deckId);
  const row = await requireOwnedDeck(userId, ownedDeckId);
  return toDeckDto(row);
}

export async function getOwnedDeckEditor(
  userId: string,
  deckId: string,
): Promise<DeckEditorDto> {
  const ownedDeckId = parseWithSchema(deckIdSchema, deckId);
  const row = await requireOwnedDeck(userId, ownedDeckId);

  const slides = await db
    .select()
    .from(slide)
    .where(eq(slide.deckId, ownedDeckId))
    .orderBy(asc(slide.order), asc(slide.createdAt));

  const versionIds = slides
    .map((item) => item.currentVersionId)
    .filter((id): id is string => Boolean(id));

  const versions =
    versionIds.length === 0
      ? []
      : await db
          .select()
          .from(slideVersion)
          .where(inArray(slideVersion.id, versionIds));

  const versionById = new Map(versions.map((version) => [version.id, version]));
  const objectKeys = new Set<string>();

  for (const item of slides) {
    const version = item.currentVersionId
      ? versionById.get(item.currentVersionId)
      : undefined;
    const imageKey = version?.composedKey || version?.contentKey;
    if (imageKey) {
      objectKeys.add(imageKey);
    }
    if (version?.thumbnailKey) {
      objectKeys.add(version.thumbnailKey);
    }
  }

  const assetIdByKey = await mapAssetIdsByObjectKey(userId, [...objectKeys]);

  const editorSlides: EditorSlideDto[] = slides.map((item) => {
    const version = item.currentVersionId
      ? versionById.get(item.currentVersionId)
      : undefined;
    const imageKey = version?.composedKey || version?.contentKey || null;
    const thumbnailKey = version?.thumbnailKey ?? null;

    return {
      id: item.id,
      order: item.order,
      locked: item.locked,
      hidden: item.hidden,
      imageAssetId: imageKey ? (assetIdByKey.get(imageKey) ?? null) : null,
      thumbnailAssetId: thumbnailKey
        ? (assetIdByKey.get(thumbnailKey) ?? null)
        : null,
    };
  });

  return {
    deck: toDeckDto(row),
    slides: editorSlides,
  };
}

export async function updateDeckSystemPrompt(
  userId: string,
  deckId: string,
  systemPrompt: string,
) {
  const ownedDeckId = parseWithSchema(deckIdSchema, deckId);
  const parsed = parseWithSchema(deckSystemPromptSchema, systemPrompt);
  await requireOwnedDeck(userId, ownedDeckId);

  const [row] = await db
    .update(deck)
    .set({ systemPrompt: parsed })
    .where(and(eq(deck.id, ownedDeckId), eq(deck.userId, userId)))
    .returning();

  return toDeckDto(row);
}

export async function createUserDeck(userId: string, input: CreateDeckInput) {
  const parsed = parseWithSchema(createDeckInputSchema, input);
  await requireOwnedFolderIfPresent(userId, parsed.folderId);

  const deckId = crypto.randomUUID();
  const slideId = crypto.randomUUID();
  const versionId = crypto.randomUUID();

  const row = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(deck)
      .values({
        id: deckId,
        userId,
        folderId: parsed.folderId,
        title: parsed.title,
      })
      .returning();

    await tx.insert(slide).values({
      id: slideId,
      deckId,
      order: 1,
      outline: STARTER_OUTLINE,
    });

    await tx.insert(slideVersion).values({
      id: versionId,
      slideId,
      version: 1,
      source: 'placeholder',
    });

    await tx
      .update(slide)
      .set({ currentVersionId: versionId })
      .where(eq(slide.id, slideId));

    return created;
  });

  return toDeckDto(row);
}

export async function updateUserDeck(
  userId: string,
  deckId: string,
  input: UpdateDeckInput,
) {
  const ownedDeckId = parseWithSchema(deckIdSchema, deckId);
  const parsed = parseWithSchema(updateDeckInputSchema, input);
  const current = await requireOwnedDeck(userId, ownedDeckId);
  const nextTitle = parsed.title ?? current.title;
  const nextFolderId =
    parsed.folderId === undefined ? current.folderId : parsed.folderId;

  if (nextFolderId !== current.folderId) {
    await requireOwnedFolderIfPresent(userId, nextFolderId);
  }

  const [row] = await db
    .update(deck)
    .set({
      title: nextTitle,
      folderId: nextFolderId,
    })
    .where(and(eq(deck.id, ownedDeckId), eq(deck.userId, userId)))
    .returning();

  return toDeckDto(row);
}

export async function deleteUserDeck(userId: string, deckId: string) {
  const ownedDeckId = parseWithSchema(deckIdSchema, deckId);
  await requireOwnedDeck(userId, ownedDeckId);

  const slides = await db
    .select({ id: slide.id })
    .from(slide)
    .where(eq(slide.deckId, ownedDeckId));
  const slideIds = slides.map((row) => row.id);

  const versions =
    slideIds.length === 0
      ? []
      : await db
          .select({
            contentKey: slideVersion.contentKey,
            composedKey: slideVersion.composedKey,
            thumbnailKey: slideVersion.thumbnailKey,
          })
          .from(slideVersion)
          .where(inArray(slideVersion.slideId, slideIds));

  const assets = await db
    .select({ objectKey: asset.objectKey })
    .from(asset)
    .where(and(eq(asset.userId, userId), eq(asset.deckId, ownedDeckId)));

  const objectKeys = collectObjectKeys(assets, versions);

  await db.transaction(async (tx) => {
    await tx.delete(command).where(eq(command.deckId, ownedDeckId));
    await tx
      .delete(asset)
      .where(and(eq(asset.userId, userId), eq(asset.deckId, ownedDeckId)));

    if (slideIds.length > 0) {
      await tx
        .delete(slideVersion)
        .where(inArray(slideVersion.slideId, slideIds));
    }

    await tx.delete(slide).where(eq(slide.deckId, ownedDeckId));
    await tx
      .delete(deck)
      .where(and(eq(deck.id, ownedDeckId), eq(deck.userId, userId)));
  });

  for (const objectKey of objectKeys) {
    try {
      await deleteObject(objectKey);
    } catch (error) {
      log.error(
        { err: error, objectKey, deckId: ownedDeckId },
        'failed to delete deck object',
      );
      await recordLeftoverKey(userId, objectKey);
    }
  }
}
