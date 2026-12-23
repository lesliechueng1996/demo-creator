import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { getSession } from '@/lib/auth/session';

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeGate />
    </Suspense>
  );
}

async function HomeGate() {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  return <main className="flex min-h-full flex-1 bg-background" />;
}
