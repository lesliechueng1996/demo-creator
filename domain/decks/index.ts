import 'server-only';

import { and, asc, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import {
  requireOwnedDeck,
  requireOwnedFolder,
  requireOwnedSlide,
} from '@/lib/access';
import { db } from '@/lib/db';
import {
  asset,
  command,
  deck,
  job,
  type SlideOutline,
  slide,
  slideVersion,
  storageCleanup,
} from '@/lib/db/schema';
import { BadRequestException, NotFoundException } from '@/lib/http/errors';
import { createLogger } from '@/lib/logger';
import { deleteObject } from '@/lib/storage';
import {
  createDeckInputSchema,
  deckIdSchema,
  deckSystemPromptSchema,
  parseWithSchema,
  reorderSlideIdsSchema,
  slideHiddenSchema,
  slideIdSchema,
  slideLockedSchema,
  updateDeckInputSchema,
} from './schema';
import type {
  AddSlideResult,
  CreateDeckInput,
  DeckDto,
  DeckEditorDto,
  DeckListItemDto,
  DeleteSlideResult,
  EditorSlideDto,
  UpdateDeckInput,
} from './types';
import { MAX_DECK_SLIDES, MIN_DECK_SLIDES } from './types';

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

async function deleteStoredObjects(
  userId: string,
  objectKeys: string[],
  context: { deckId: string; slideId?: string },
) {
  for (const objectKey of objectKeys) {
    try {
      await deleteObject(objectKey);
    } catch (error) {
      log.error(
        { err: error, objectKey, ...context },
        'failed to delete stored object',
      );
      await recordLeftoverKey(userId, objectKey);
    }
  }
}

async function requireDeckSlide(
  userId: string,
  deckId: string,
  slideId: string,
) {
  const ownedDeckId = parseWithSchema(deckIdSchema, deckId);
  const ownedSlideId = parseWithSchema(slideIdSchema, slideId);
  await requireOwnedDeck(userId, ownedDeckId);
  const row = await requireOwnedSlide(userId, ownedSlideId);

  if (row.deckId !== ownedDeckId) {
    throw new NotFoundException();
  }

  return { deckId: ownedDeckId, slide: row };
}

async function listDeckSlides(deckId: string) {
  return db
    .select()
    .from(slide)
    .where(eq(slide.deckId, deckId))
    .orderBy(asc(slide.order), asc(slide.createdAt));
}

async function touchDeck(deckId: string, userId: string) {
  await db
    .update(deck)
    .set({ updatedAt: new Date() })
    .where(and(eq(deck.id, deckId), eq(deck.userId, userId)));
}

async function renumberDeckSlides(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  deckId: string,
) {
  const rows = await tx
    .select({ id: slide.id })
    .from(slide)
    .where(eq(slide.deckId, deckId))
    .orderBy(asc(slide.order), asc(slide.createdAt));

  for (const [index, row] of rows.entries()) {
    await tx
      .update(slide)
      .set({ order: index + 1 })
      .where(eq(slide.id, row.id));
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
    await tx.delete(job).where(eq(job.deckId, ownedDeckId));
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

  await deleteStoredObjects(userId, objectKeys, { deckId: ownedDeckId });
}

export async function addUserSlide(
  userId: string,
  deckId: string,
  afterSlideId: string,
): Promise<AddSlideResult> {
  const { deckId: ownedDeckId, slide: afterSlide } = await requireDeckSlide(
    userId,
    deckId,
    afterSlideId,
  );
  const existing = await listDeckSlides(ownedDeckId);

  if (existing.length >= MAX_DECK_SLIDES) {
    throw new BadRequestException('演示文稿最多 30 页。');
  }

  const slideId = crypto.randomUUID();
  const versionId = crypto.randomUUID();
  const nextOrder = afterSlide.order + 1;

  await db.transaction(async (tx) => {
    await tx
      .update(slide)
      .set({ order: sql`${slide.order} + 1` })
      .where(
        and(eq(slide.deckId, ownedDeckId), gt(slide.order, afterSlide.order)),
      );

    await tx.insert(slide).values({
      id: slideId,
      deckId: ownedDeckId,
      order: nextOrder,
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

    await tx
      .update(deck)
      .set({ updatedAt: new Date() })
      .where(and(eq(deck.id, ownedDeckId), eq(deck.userId, userId)));
  });

  return { slideId };
}

export async function deleteUserSlide(
  userId: string,
  deckId: string,
  slideId: string,
): Promise<DeleteSlideResult> {
  const { deckId: ownedDeckId, slide: currentSlide } = await requireDeckSlide(
    userId,
    deckId,
    slideId,
  );
  const existing = await listDeckSlides(ownedDeckId);

  if (existing.length <= MIN_DECK_SLIDES) {
    throw new BadRequestException('至少保留一张幻灯片。');
  }

  const versions = await db
    .select({
      id: slideVersion.id,
      contentKey: slideVersion.contentKey,
      composedKey: slideVersion.composedKey,
      thumbnailKey: slideVersion.thumbnailKey,
    })
    .from(slideVersion)
    .where(eq(slideVersion.slideId, currentSlide.id));
  const versionIds = versions.map((row) => row.id);

  const assets =
    versionIds.length === 0
      ? []
      : await db
          .select({ objectKey: asset.objectKey })
          .from(asset)
          .where(
            and(
              eq(asset.userId, userId),
              inArray(asset.slideVersionId, versionIds),
            ),
          );

  const objectKeys = collectObjectKeys(assets, versions);
  const currentIndex = existing.findIndex((row) => row.id === currentSlide.id);
  const remaining = existing.filter((row) => row.id !== currentSlide.id);
  const nextSlide = remaining[currentIndex] ?? remaining[currentIndex - 1];

  if (!nextSlide) {
    throw new BadRequestException('至少保留一张幻灯片。');
  }

  await db.transaction(async (tx) => {
    if (versionIds.length > 0) {
      await tx
        .delete(asset)
        .where(
          and(
            eq(asset.userId, userId),
            inArray(asset.slideVersionId, versionIds),
          ),
        );
      await tx.delete(slideVersion).where(inArray(slideVersion.id, versionIds));
    }

    await tx.delete(slide).where(eq(slide.id, currentSlide.id));
    await renumberDeckSlides(tx, ownedDeckId);
    await tx
      .update(deck)
      .set({ updatedAt: new Date() })
      .where(and(eq(deck.id, ownedDeckId), eq(deck.userId, userId)));
  });

  await deleteStoredObjects(userId, objectKeys, {
    deckId: ownedDeckId,
    slideId: currentSlide.id,
  });

  return { nextSlideId: nextSlide.id };
}

export async function reorderUserSlides(
  userId: string,
  deckId: string,
  slideIds: string[],
) {
  const ownedDeckId = parseWithSchema(deckIdSchema, deckId);
  const parsedIds = parseWithSchema(reorderSlideIdsSchema, slideIds);
  await requireOwnedDeck(userId, ownedDeckId);

  const existing = await listDeckSlides(ownedDeckId);
  const existingIds = new Set(existing.map((row) => row.id));
  const uniqueIds = new Set(parsedIds);

  if (
    parsedIds.length !== existing.length ||
    uniqueIds.size !== parsedIds.length ||
    parsedIds.some((id) => !existingIds.has(id))
  ) {
    throw new BadRequestException('幻灯片顺序无效。');
  }

  await db.transaction(async (tx) => {
    for (const [index, id] of parsedIds.entries()) {
      await tx
        .update(slide)
        .set({ order: index + 1 })
        .where(and(eq(slide.id, id), eq(slide.deckId, ownedDeckId)));
    }

    await tx
      .update(deck)
      .set({ updatedAt: new Date() })
      .where(and(eq(deck.id, ownedDeckId), eq(deck.userId, userId)));
  });
}

export async function setUserSlideLocked(
  userId: string,
  deckId: string,
  slideId: string,
  locked: boolean,
) {
  const { deckId: ownedDeckId, slide: currentSlide } = await requireDeckSlide(
    userId,
    deckId,
    slideId,
  );
  const parsedLocked = parseWithSchema(slideLockedSchema, locked);

  await db
    .update(slide)
    .set({ locked: parsedLocked })
    .where(eq(slide.id, currentSlide.id));
  await touchDeck(ownedDeckId, userId);
}

export async function setUserSlideHidden(
  userId: string,
  deckId: string,
  slideId: string,
  hidden: boolean,
) {
  const { deckId: ownedDeckId, slide: currentSlide } = await requireDeckSlide(
    userId,
    deckId,
    slideId,
  );
  const parsedHidden = parseWithSchema(slideHiddenSchema, hidden);

  await db
    .update(slide)
    .set({ hidden: parsedHidden })
    .where(eq(slide.id, currentSlide.id));
  await touchDeck(ownedDeckId, userId);
}
