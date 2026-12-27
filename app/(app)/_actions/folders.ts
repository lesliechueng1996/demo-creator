'use server';

import {
  createUserFolder,
  deleteUserFolder,
  updateUserFolder,
} from '@/domain/folders';
import type { CreateFolderInput, FolderDto } from '@/domain/folders/types';
import type { ActionResult } from './result';
import { runWorkspaceAction } from './run';

const FOLDER_NOT_FOUND_MESSAGE = '找不到这个文件夹。';

export async function createFolderAction(
  input: CreateFolderInput,
): Promise<ActionResult<FolderDto>> {
  return runWorkspaceAction(
    (userId) => createUserFolder(userId, input),
    FOLDER_NOT_FOUND_MESSAGE,
  );
}

export async function renameFolderAction(
  folderId: string,
  name: string,
): Promise<ActionResult<FolderDto>> {
  return runWorkspaceAction(
    (userId) => updateUserFolder(userId, folderId, { name }),
    FOLDER_NOT_FOUND_MESSAGE,
  );
}

export async function moveFolderAction(
  folderId: string,
  parentId: string | null,
): Promise<ActionResult<FolderDto>> {
  return runWorkspaceAction(
    (userId) => updateUserFolder(userId, folderId, { parentId }),
    FOLDER_NOT_FOUND_MESSAGE,
  );
}

export async function deleteFolderAction(
  folderId: string,
): Promise<ActionResult> {
  return runWorkspaceAction(async (userId) => {
    await deleteUserFolder(userId, folderId);
    return undefined;
  }, FOLDER_NOT_FOUND_MESSAGE);
}
