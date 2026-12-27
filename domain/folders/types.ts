export type FolderDto = {
  id: string;
  parentId: string | null;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export type CreateFolderInput = {
  name: string;
  parentId?: string | null;
};

export type UpdateFolderInput = {
  name?: string;
  parentId?: string | null;
};
