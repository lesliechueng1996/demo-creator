import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';
import { getOwnedDeckEditor } from '@/domain/decks';
import {
  deckHref,
  parseEditorSearchParams,
  resolveEditorSlideId,
} from '@/domain/decks/keys';
import { getCurrentDeckJob } from '@/domain/jobs';
import { getSession } from '@/lib/auth/session';
import { NotFoundException } from '@/lib/http/errors';
import { EditorApp } from './_components/editor-app';
import { EditorSkeleton } from './_components/editor-skeleton';

type EditorSearchParams = {
  slide?: string | string[];
  menu?: string | string[];
  panel?: string | string[];
};

export default function DeckEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ deckId: string }>;
  searchParams: Promise<EditorSearchParams>;
}) {
  return (
    <Suspense fallback={<EditorSkeleton />}>
      <DeckEditorGate params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function DeckEditorGate({
  params,
  searchParams,
}: {
  params: Promise<{ deckId: string }>;
  searchParams: Promise<EditorSearchParams>;
}) {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  const { deckId } = await params;
  const editorSearch = parseEditorSearchParams(await searchParams);

  try {
    const editor = await getOwnedDeckEditor(session.user.id, deckId);
    const currentJob = await getCurrentDeckJob(session.user.id, deckId);
    const selectedSlideId = resolveEditorSlideId(
      editor.slides,
      editorSearch.slideId,
    );

    if (editorSearch.slideId && editorSearch.slideId !== selectedSlideId) {
      redirect(
        deckHref(deckId, {
          slideId: selectedSlideId,
          menu: editorSearch.menu,
          panel: editorSearch.panel,
        }),
      );
    }

    return (
      <EditorApp
        deck={editor.deck}
        slides={editor.slides}
        email={session.user.email}
        selectedSlideId={selectedSlideId}
        menu={editorSearch.menu}
        panel={editorSearch.panel}
        initialJob={currentJob}
      />
    );
  } catch (error) {
    if (error instanceof NotFoundException) {
      notFound();
    }

    throw error;
  }
}
