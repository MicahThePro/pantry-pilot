'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { MicroLabel } from '@/components/ui';

export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-stone-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex h-14 max-w-lg items-center px-4">
          <Link href="/" className="font-display font-semibold tracking-tight">
            PantryPilot
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-lg px-4 py-10">
        <div className="animate-fade-up rounded-xl border border-zinc-200 bg-white p-6 shadow-xs">
          <MicroLabel>Account</MicroLabel>
          <h1 className="font-display mt-2 text-2xl font-semibold tracking-tight text-zinc-900">
            {title}
          </h1>
          <p className="mt-2 text-sm text-zinc-600">{subtitle}</p>
          <div className="mt-6">{children}</div>
          {footer ? <div className="mt-6 text-sm text-zinc-600">{footer}</div> : null}
        </div>
      </main>
    </div>
  );
}
