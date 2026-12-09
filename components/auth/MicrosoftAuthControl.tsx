'use client';

import { Button } from '@/components/ui';
import { useMicrosoftAuth } from '@/components/auth/AuthProvider';

/**
 * Header control: Sign in with Microsoft, signed-in user label, sign out.
 */
export function MicrosoftAuthControl({ className }: { className?: string }) {
  const { ready, configured, account, error, clearError, signIn, signOut } = useMicrosoftAuth();

  if (!configured) {
    return null;
  }

  if (!ready) {
    return <span className="text-xs text-zinc-500">Loading sign-in…</span>;
  }

  return (
    <div className={className}>
      {account ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="max-w-[12rem] truncate text-sm text-zinc-700" title={account.email ?? undefined}>
            {account.name || account.email || 'Signed in'}
          </span>
          <Button variant="ghost" className="px-3 py-1.5 text-xs" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      ) : (
        <Button variant="secondary" className="px-3 py-1.5 text-xs" onClick={() => void signIn()}>
          Sign in with Microsoft
        </Button>
      )}
      {error ? (
        <p className="mt-1 max-w-xs text-xs text-amber-800" role="alert">
          {error}{' '}
          <button type="button" className="underline" onClick={clearError}>
            Dismiss
          </button>
        </p>
      ) : null}
    </div>
  );
}