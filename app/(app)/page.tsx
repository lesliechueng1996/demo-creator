import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { listUserFolders } from '@/domain/folders';
import { findFolder } from '@/domain/folders/tree';
import { getSession } from '@/lib/auth/session';
import { LibraryApp } from './_components/library-app';
import { LibrarySkeleton } from './_components/library-skeleton';

export default function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ folder?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<LibrarySkeleton />}>
      <LibraryGate searchParams={searchParams} />
    </Suspense>
  );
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

  return <LibraryApp folders={folders} currentFolderId={folderId ?? null} />;
}
