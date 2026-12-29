import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';
import { getOwnedDeckEditor } from '@/domain/decks';
import {
  parsePreviewSearchParams,
  previewHref,
  resolvePreviewSlideId,
  visiblePreviewSlides,
} from '@/domain/decks/keys';
import { getSession } from '@/lib/auth/session';
import { NotFoundException } from '@/lib/http/errors';
import { PreviewApp } from './_components/preview-app';
import { PreviewSkeleton } from './_components/preview-skeleton';

type PreviewSearchParams = {
  slide?: string | string[];
};

export default function DeckPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ deckId: string }>;
  searchParams: Promise<PreviewSearchParams>;
}) {
  return (
    <Suspense fallback={<PreviewSkeleton />}>
      <DeckPreviewGate params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function DeckPreviewGate({
  params,
  searchParams,
}: {
  params: Promise<{ deckId: string }>;
  searchParams: Promise<PreviewSearchParams>;
}) {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  const { deckId } = await params;
  const previewSearch = parsePreviewSearchParams(await searchParams);

  try {
    const editor = await getOwnedDeckEditor(session.user.id, deckId);
    const visibleSlides = visiblePreviewSlides(editor.slides);
    const selectedSlideId = resolvePreviewSlideId(
      editor.slides,
      previewSearch.slideId,
    );

    if (previewSearch.slideId !== selectedSlideId) {
      redirect(previewHref(deckId, selectedSlideId));
    }

    return (
      <PreviewApp
        deck={editor.deck}
        slides={visibleSlides}
        selectedSlideId={selectedSlideId}
        returnSlideId={previewSearch.slideId ?? editor.slides[0]?.id ?? null}
      />
    );
  } catch (error) {
    if (error instanceof NotFoundException) {
      notFound();
    }

    throw error;
  }
}
