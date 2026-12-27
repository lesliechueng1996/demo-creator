export type DeckDto = {
  id: string;
  folderId: string | null;
  title: string;
  createdAt: string;
  updatedAt: string;
};

export type DeckListItemDto = {
  id: string;
  folderId: string | null;
  title: string;
  updatedAt: string;
  slideCount: number;
  coverAssetId: string | null;
};

export type CreateDeckInput = {
  title: string;
  folderId?: string | null;
};

export type UpdateDeckInput = {
  title?: string;
  folderId?: string | null;
};
