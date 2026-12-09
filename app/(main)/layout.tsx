'use client';

import type { ReactNode } from 'react';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { AppProvider } from '@/context/AppContext';

/** App shell with session + MSAL providers (excluded from `/redirect` bridge). */
export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <AppProvider>
      <AuthProvider>{children}</AuthProvider>
    </AppProvider>
  );
}
