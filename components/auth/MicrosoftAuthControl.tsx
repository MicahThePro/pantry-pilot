'use client';

import { useState } from 'react';
import { Button } from '@/components/ui';
import { useMicrosoftAuth } from '@/components/auth/AuthProvider';
import { useApp } from '@/context/AppContext';

/**
 * Compact header control for Microsoft SSO (optional). Prefer MicrosoftSignInButton on auth pages.
 */
export function MicrosoftAuthControl({ className }: { className?: string }) {
  const { ready, configured, error, clearError } = useMicrosoftAuth();
  const { session, signInWithMicrosoft, signOut } = useApp();
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');

  if (!configured) {
    return null;
  }

  if (!ready) {
    return <span className="text-xs text-zinc-500">Loading sign-in…</span>;
  }

  async function onMicrosoft() {
    setBusy(true);
    setLocalError('');
    clearError();
    try {
      const result = await signInWithMicrosoft();
      if (!result.ok) setLocalError(result.error);
    } finally {
      setBusy(false);
    }
  }

  const displayError = localError || error;

  return (
    <div className={className}>
      {session ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="max-w-[12rem] truncate text-sm text-zinc-700" title={session.email}>
            {session.name || session.email}
          </span>
          <Button variant="ghost" className="px-3 py-1.5 text-xs" onClick={() => void signOut()}>
            Sign out
          </Button>
        </div>
      ) : (
        <Button
          variant="secondary"
          className="px-3 py-1.5 text-xs"
          disabled={busy}
          onClick={() => void onMicrosoft()}
        >
          {busy ? 'Connecting…' : 'Sign in with Microsoft'}
        </Button>
      )}
      {displayError ? (
        <p className="mt-1 max-w-xs text-xs text-amber-800" role="alert">
          {displayError}{' '}
          <button
            type="button"
            className="underline"
            onClick={() => {
              clearError();
              setLocalError('');
            }}
          >
            Dismiss
          </button>
        </p>
      ) : null}
    </div>
  );
}
