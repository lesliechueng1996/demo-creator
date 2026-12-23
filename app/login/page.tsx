import Image from 'next/image';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { GlassCard } from '@/components/liquid-glass/glass-card';
import { getSession } from '@/lib/auth/session';
import loginBg from '@/public/images/login_bg.jpg';
import { LiquidBackground } from './_components/liquid-background';
import { LoginForm } from './_components/login-form';

export default function LoginPage() {
  return (
    <main className="relative isolate flex min-h-full flex-1 items-center justify-center px-6">
      <Image
        alt=""
        src={loginBg}
        placeholder="blur"
        fill
        preload
        sizes="100vw"
        className="-z-10 object-cover"
      />
      <LiquidBackground />
      <Suspense fallback={null}>
        <LoginGate />
      </Suspense>
    </main>
  );
}

async function LoginGate() {
  const session = await getSession();
  if (session) {
    redirect('/');
  }

  return (
    <GlassCard live className="flex w-full max-w-sm flex-col gap-8 p-8">
      <h1 className="text-2xl font-semibold tracking-tight">登录</h1>
      <LoginForm />
    </GlassCard>
  );
}
