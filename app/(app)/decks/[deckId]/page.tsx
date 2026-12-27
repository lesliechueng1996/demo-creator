import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Suspense } from 'react';
import { Button } from '@/components/ui/button';
import { getOwnedDeck } from '@/domain/decks';
import { folderHref } from '@/domain/folders/tree';
import { getSession } from '@/lib/auth/session';
import { NotFoundException } from '@/lib/http/errors';

export default function DeckEditorPage({
  params,
}: {
  params: Promise<{ deckId: string }>;
}) {
  return (
    <Suspense fallback={<DeckEditorFallback />}>
      <DeckEditorGate params={params} />
    </Suspense>
  );
}

async function DeckEditorGate({
  params,
}: {
  params: Promise<{ deckId: string }>;
}) {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  const { deckId } = await params;

  try {
    const deck = await getOwnedDeck(session.user.id, deckId);

    return (
      <div className="flex h-full flex-col gap-4 p-4 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">演示文稿</p>
            <h1 className="truncate text-xl font-medium">{deck.title}</h1>
          </div>
          <Button
            variant="outline"
            nativeButton={false}
            render={<Link href={folderHref(deck.folderId)} />}
          >
            返回资料库
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          编辑器将在下一步提供。你可以先返回资料库继续管理演示文稿。
        </p>
      </div>
    );
  } catch (error) {
    if (error instanceof NotFoundException) {
      notFound();
    }

    throw error;
  }
}

function DeckEditorFallback() {
  return (
    <div className="flex h-full flex-col gap-4 p-4 md:p-6">
      <p className="text-sm text-muted-foreground">正在打开演示文稿…</p>
    </div>
  );
}
