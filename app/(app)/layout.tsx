import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { getSession } from '@/lib/auth/session';
import { SignOutButton } from './_components/sign-out-button';

export default function AppLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="flex h-svh flex-col overflow-hidden bg-background">
      <Suspense fallback={<AppHeaderFallback />}>
        <AppHeader />
      </Suspense>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}

async function AppHeader() {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  return (
    <header className="flex shrink-0 items-center justify-between gap-4 border-b px-4 py-3 md:px-6">
      <p className="shrink-0 font-medium whitespace-nowrap">Demo Creator</p>
      <div className="flex min-w-0 items-center gap-3">
        <p className="truncate text-sm text-muted-foreground">
          {session.user.email}
        </p>
        <SignOutButton />
      </div>
    </header>
  );
}

function AppHeaderFallback() {
  return (
    <header className="flex shrink-0 items-center justify-between gap-4 border-b px-4 py-3 md:px-6">
      <p className="shrink-0 font-medium whitespace-nowrap">Demo Creator</p>
    </header>
  );
}
