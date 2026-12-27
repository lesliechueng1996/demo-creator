import 'server-only';

import { and, asc, eq } from 'drizzle-orm';
import { requireOwnedFolder } from '@/lib/access';
import { db } from '@/lib/db';
import { deck, folder } from '@/lib/db/schema';
import { BadRequestException, ConflictException } from '@/lib/http/errors';
import type { FolderDto } from './types';

const FOLDER_NAME_MAX_LENGTH = 80;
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

export function parseFolderName(value: unknown) {
  if (typeof value !== 'string') {
    throw new BadRequestException('请输入文件夹名称。');
  }

  const name = value.trim();
  if (!name) {
    throw new BadRequestException('请输入文件夹名称。');
  }

  if (name.length > FOLDER_NAME_MAX_LENGTH) {
    throw new BadRequestException(
      `文件夹名称不能超过 ${FOLDER_NAME_MAX_LENGTH} 个字符。`,
    );
  }

  return name;
}

export function parseParentId(value: unknown) {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  if (typeof value !== 'string') {
    throw new BadRequestException('目标文件夹无效。');
  }

  return value;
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
  input: { name: unknown; parentId: unknown },
) {
  const name = parseFolderName(input.name);
  const parentId = parseParentId(input.parentId);
  await requireOwnedParent(userId, parentId);

  const [row] = await db
    .insert(folder)
    .values({
      id: crypto.randomUUID(),
      userId,
      parentId,
      name,
    })
    .returning();

  return toFolderDto(row);
}

export async function updateUserFolder(
  userId: string,
  folderId: string,
  input: { name?: unknown; parentId?: unknown },
) {
  const current = await requireOwnedFolder(userId, folderId);
  const nextName =
    input.name === undefined ? current.name : parseFolderName(input.name);
  const nextParentId =
    input.parentId === undefined
      ? current.parentId
      : parseParentId(input.parentId);

  if (input.name === undefined && input.parentId === undefined) {
    throw new BadRequestException('请提供要更新的文件夹信息。');
  }

  if (nextParentId !== current.parentId) {
    await assertCanMove(userId, folderId, nextParentId);
  }

  const [row] = await db
    .update(folder)
    .set({
      name: nextName,
      parentId: nextParentId,
    })
    .where(and(eq(folder.id, folderId), eq(folder.userId, userId)))
    .returning();

  return toFolderDto(row);
}

export async function deleteUserFolder(userId: string, folderId: string) {
  await requireOwnedFolder(userId, folderId);

  const [child] = await db
    .select({ id: folder.id })
    .from(folder)
    .where(and(eq(folder.userId, userId), eq(folder.parentId, folderId)))
    .limit(1);

  const [childDeck] = await db
    .select({ id: deck.id })
    .from(deck)
    .where(and(eq(deck.userId, userId), eq(deck.folderId, folderId)))
    .limit(1);

  if (child || childDeck) {
    throw new ConflictException(FOLDER_NOT_EMPTY_MESSAGE);
  }

  await db
    .delete(folder)
    .where(and(eq(folder.id, folderId), eq(folder.userId, userId)));
}
