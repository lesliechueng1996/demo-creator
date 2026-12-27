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

export function deckHref(deckId: string) {
  return `/decks/${encodeURIComponent(deckId)}`;
}
