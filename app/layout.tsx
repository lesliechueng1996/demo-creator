import type { Metadata } from 'next';
import { Geist, Geist_Mono, Inter } from 'next/font/google';
import { Suspense } from 'react';
import './globals.css';
import { FlashToast } from '@/app/_components/flash-toast';
import { GlassToaster } from '@/components/liquid-glass/glass-toast';
import { TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Demo Creator',
  description: 'Demo Creator',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="zh-CN"
      className={cn(
        'h-full',
        'antialiased',
        geistSans.variable,
        geistMono.variable,
        'font-sans',
        inter.variable,
      )}
    >
      <body className="min-h-full flex flex-col">
        <TooltipProvider>{children}</TooltipProvider>
        <Suspense fallback={null}>
          <FlashToast />
        </Suspense>
        <GlassToaster
          title="通知"
          aria-label="通知"
          labels={{ less: '收起', clear: '清除' }}
        />
      </body>
    </html>
  );
}
