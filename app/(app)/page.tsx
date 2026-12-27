import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { listUserDecks } from '@/domain/decks';
import { listUserFolders } from '@/domain/folders';
import { findFolder } from '@/domain/folders/tree';
import { getSession } from '@/lib/auth/session';
import { LibraryApp } from './_components/library-app';
import {
  LibraryHeader,
  LibraryHeaderFallback,
} from './_components/library-header';
import { LibrarySkeleton } from './_components/library-skeleton';

export default function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ folder?: string | string[] }>;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <Suspense fallback={<LibraryHeaderFallback />}>
        <LibraryHeaderGate />
      </Suspense>
      <div className="min-h-0 flex-1">
        <Suspense fallback={<LibrarySkeleton />}>
          <LibraryGate searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function LibraryHeaderGate() {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  return <LibraryHeader email={session.user.email} />;
}

async function LibraryGate({
  searchParams,
}: {
  searchParams: Promise<{ folder?: string | string[] }>;
}) {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  const folders = await listUserFolders(session.user.id);
  const folderParam = (await searchParams).folder;
  const folderId = Array.isArray(folderParam) ? folderParam[0] : folderParam;

  if (folderId && !findFolder(folders, folderId)) {
    redirect('/');
  }

  const currentFolderId = folderId ?? null;
  const decks = await listUserDecks(session.user.id, currentFolderId);

  return (
    <LibraryApp
      folders={folders}
      decks={decks}
      currentFolderId={currentFolderId}
    />
  );
}
