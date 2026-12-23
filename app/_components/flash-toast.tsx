'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { toast } from '@/components/liquid-glass/glass-toast';

export const LOGIN_SUCCESS_KEY = 'demo-creator:login-success';

export function FlashToast() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname !== '/') {
      return;
    }

    if (sessionStorage.getItem(LOGIN_SUCCESS_KEY) !== '1') {
      return;
    }

    sessionStorage.removeItem(LOGIN_SUCCESS_KEY);
    toast.success('登录成功');
  }, [pathname]);

  return null;
}
