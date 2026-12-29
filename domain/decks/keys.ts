import type {
  EditorMenuState,
  EditorPanelState,
  EditorSearchState,
} from './types';

export function deckSlideObjectKeys({
  userId,
  deckId,
  slideId,
  version,
}: {
  userId: string;
  deckId: string;
  slideId: string;
  version: number;
}) {
  const prefix = `users/${userId}/decks/${deckId}/slides/${slideId}/v${version}`;

  return {
    content: `${prefix}/content.webp`,
    composed: `${prefix}/composed.webp`,
    thumb: `${prefix}/thumb.webp`,
  };
}

export function deckHref(
  deckId: string,
  state?: {
    slideId?: string | null;
    menu?: EditorMenuState;
    panel?: EditorPanelState;
  },
) {
  const path = `/decks/${encodeURIComponent(deckId)}`;
  if (!state) {
    return path;
  }

  const params = new URLSearchParams();
  if (state.slideId) {
    params.set('slide', state.slideId);
  }
  if (state.menu === 'collapsed') {
    params.set('menu', 'collapsed');
  }
  if (state.panel === 'outline') {
    params.set('panel', 'outline');
  }

  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

export function previewHref(deckId: string, slideId?: string | null) {
  const path = `/decks/${encodeURIComponent(deckId)}/preview`;
  if (!slideId) {
    return path;
  }

  const params = new URLSearchParams();
  params.set('slide', slideId);
  return `${path}?${params.toString()}`;
}

function firstSearchValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export function parsePreviewSearchParams(searchParams: {
  slide?: string | string[];
}) {
  return {
    slideId: firstSearchValue(searchParams.slide)?.trim() || null,
  };
}

export function parseEditorSearchParams(searchParams: {
  slide?: string | string[];
  menu?: string | string[];
  panel?: string | string[];
}): EditorSearchState {
  const slideId = firstSearchValue(searchParams.slide)?.trim() || null;
  const menu =
    firstSearchValue(searchParams.menu) === 'collapsed'
      ? 'collapsed'
      : 'expanded';
  const panel =
    firstSearchValue(searchParams.panel) === 'outline' ? 'outline' : 'chat';

  return { slideId, menu, panel };
}

export function resolveEditorSlideId(
  slides: Array<{ id: string }>,
  requestedSlideId: string | null,
) {
  if (
    requestedSlideId &&
    slides.some((slide) => slide.id === requestedSlideId)
  ) {
    return requestedSlideId;
  }

  return slides[0]?.id ?? null;
}

export function visiblePreviewSlides<T extends { hidden: boolean }>(
  slides: T[],
) {
  return slides.filter((slide) => !slide.hidden);
}

export function resolvePreviewSlideId(
  slides: Array<{ id: string; hidden: boolean }>,
  requestedSlideId: string | null,
) {
  const visibleSlides = visiblePreviewSlides(slides);

  if (
    requestedSlideId &&
    visibleSlides.some((slide) => slide.id === requestedSlideId)
  ) {
    return requestedSlideId;
  }

  return visibleSlides[0]?.id ?? null;
}
