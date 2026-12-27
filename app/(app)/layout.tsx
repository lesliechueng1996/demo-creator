import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { getSession } from '@/lib/auth/session';

export default function AppLayout({ children }: LayoutProps<'/'>) {
  return (
    <div className="flex h-svh flex-col overflow-hidden bg-background">
      <Suspense fallback={null}>
        <AppSessionGate />
      </Suspense>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  );
}

async function AppSessionGate() {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  return null;
}
