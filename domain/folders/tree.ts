import type { FolderDto } from './types';

export function folderHref(folderId: string | null) {
  return folderId ? `/?folder=${encodeURIComponent(folderId)}` : '/';
}

export function childFolders(folders: FolderDto[], parentId: string | null) {
  return folders
    .filter((folder) => folder.parentId === parentId)
    .sort((left, right) => left.name.localeCompare(right.name, 'zh-CN'));
}

export function findFolder(folders: FolderDto[], folderId: string | null) {
  if (!folderId) {
    return null;
  }

  return folders.find((folder) => folder.id === folderId) ?? null;
}

export function folderAncestors(folders: FolderDto[], folderId: string | null) {
  const ancestors: FolderDto[] = [];
  const seen = new Set<string>();
  let current = findFolder(folders, folderId);

  while (current) {
    if (seen.has(current.id)) {
      break;
    }

    seen.add(current.id);
    ancestors.unshift(current);
    current = findFolder(folders, current.parentId);
  }

  return ancestors;
}

export function descendantFolderIds(folders: FolderDto[], folderId: string) {
  const ids = new Set<string>();
  const queue = [folderId];

  while (queue.length > 0) {
    const currentId = queue.shift();
    if (!currentId) {
      continue;
    }

    for (const folder of folders) {
      if (folder.parentId === currentId && !ids.has(folder.id)) {
        ids.add(folder.id);
        queue.push(folder.id);
      }
    }
  }

  return ids;
}
