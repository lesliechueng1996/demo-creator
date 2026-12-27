import 'server-only';

import { and, asc, eq } from 'drizzle-orm';
import { requireOwnedFolder } from '@/lib/access';
import { db } from '@/lib/db';
import { deck, folder } from '@/lib/db/schema';
import { BadRequestException, ConflictException } from '@/lib/http/errors';
import {
  createFolderInputSchema,
  folderIdSchema,
  parseWithSchema,
  updateFolderInputSchema,
} from './schema';
import type { CreateFolderInput, FolderDto, UpdateFolderInput } from './types';

const FOLDER_NOT_EMPTY_MESSAGE = '请先移走或删除其中的文件夹和演示文稿。';
const FOLDER_CYCLE_MESSAGE = '不能把文件夹移动到自身或其子文件夹中。';

function toFolderDto(row: typeof folder.$inferSelect): FolderDto {
  return {
    id: row.id,
    parentId: row.parentId,
    name: row.name,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function requireOwnedParent(userId: string, parentId: string | null) {
  if (!parentId) {
    return null;
  }

  return requireOwnedFolder(userId, parentId);
}

async function assertCanMove(
  userId: string,
  folderId: string,
  parentId: string | null,
) {
  if (!parentId) {
    return;
  }

  if (parentId === folderId) {
    throw new BadRequestException(FOLDER_CYCLE_MESSAGE);
  }

  await requireOwnedParent(userId, parentId);

  const seen = new Set<string>();
  let currentId: string | null = parentId;

  while (currentId) {
    if (currentId === folderId) {
      throw new BadRequestException(FOLDER_CYCLE_MESSAGE);
    }

    if (seen.has(currentId)) {
      break;
    }

    seen.add(currentId);
    const current = await requireOwnedFolder(userId, currentId);
    currentId = current.parentId;
  }
}

export async function listUserFolders(userId: string) {
  const rows = await db
    .select()
    .from(folder)
    .where(eq(folder.userId, userId))
    .orderBy(asc(folder.name), asc(folder.createdAt));

  return rows.map(toFolderDto);
}

export async function createUserFolder(
  userId: string,
  input: CreateFolderInput,
) {
  const parsed = parseWithSchema(createFolderInputSchema, input);
  await requireOwnedParent(userId, parsed.parentId);

  const [row] = await db
    .insert(folder)
    .values({
      id: crypto.randomUUID(),
      userId,
      parentId: parsed.parentId,
      name: parsed.name,
    })
    .returning();

  return toFolderDto(row);
}

export async function updateUserFolder(
  userId: string,
  folderId: string,
  input: UpdateFolderInput,
) {
  const ownedFolderId = parseWithSchema(folderIdSchema, folderId);
  const parsed = parseWithSchema(updateFolderInputSchema, input);
  const current = await requireOwnedFolder(userId, ownedFolderId);
  const nextName = parsed.name ?? current.name;
  const nextParentId =
    parsed.parentId === undefined ? current.parentId : parsed.parentId;

  if (nextParentId !== current.parentId) {
    await assertCanMove(userId, ownedFolderId, nextParentId);
  }

  const [row] = await db
    .update(folder)
    .set({
      name: nextName,
      parentId: nextParentId,
    })
    .where(and(eq(folder.id, ownedFolderId), eq(folder.userId, userId)))
    .returning();

  return toFolderDto(row);
}

export async function deleteUserFolder(userId: string, folderId: string) {
  const ownedFolderId = parseWithSchema(folderIdSchema, folderId);
  await requireOwnedFolder(userId, ownedFolderId);

  const [child] = await db
    .select({ id: folder.id })
    .from(folder)
    .where(and(eq(folder.userId, userId), eq(folder.parentId, ownedFolderId)))
    .limit(1);

  const [childDeck] = await db
    .select({ id: deck.id })
    .from(deck)
    .where(and(eq(deck.userId, userId), eq(deck.folderId, ownedFolderId)))
    .limit(1);

  if (child || childDeck) {
    throw new ConflictException(FOLDER_NOT_EMPTY_MESSAGE);
  }

  await db
    .delete(folder)
    .where(and(eq(folder.id, ownedFolderId), eq(folder.userId, userId)));
}
