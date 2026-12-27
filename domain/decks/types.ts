export type DeckDto = {
  id: string;
  folderId: string | null;
  title: string;
  systemPrompt: string;
  canvasWidth: number;
  canvasHeight: number;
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

export const MIN_DECK_SLIDES = 1;
export const MAX_DECK_SLIDES = 30;

export type EditorSlideDto = {
  id: string;
  order: number;
  locked: boolean;
  hidden: boolean;
  imageAssetId: string | null;
  thumbnailAssetId: string | null;
};

export type AddSlideResult = {
  slideId: string;
};

export type DeleteSlideResult = {
  nextSlideId: string;
};

export type DeckEditorDto = {
  deck: DeckDto;
  slides: EditorSlideDto[];
};

export type CreateDeckInput = {
  title: string;
  folderId?: string | null;
};

export type UpdateDeckInput = {
  title?: string;
  folderId?: string | null;
};

export type EditorMenuState = 'expanded' | 'collapsed';
export type EditorPanelState = 'chat' | 'outline';

export type EditorSearchState = {
  slideId: string | null;
  menu: EditorMenuState;
  panel: EditorPanelState;
};
