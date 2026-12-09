'use client';

import { useState } from 'react';
import { Button } from '@/components/ui';
import { isMicrosoftAuthConfigured } from '@/lib/auth';

/**
 * Primary Microsoft SSO control for signup/signin pages.
 * Hidden when NEXT_PUBLIC_AZURE_CLIENT_ID is unset so email/password remains usable alone.
 */
export function MicrosoftSignInButton({
  onSignIn,
  label = 'Continue with Microsoft',
}: {
  onSignIn: () => Promise<{ ok: true } | { ok: false; error: string }>;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!isMicrosoftAuthConfigured()) {
    return null;
  }

  async function handleClick() {
    setBusy(true);
    setError('');
    try {
      const result = await onSignIn();
      if (!result.ok) setError(result.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="secondary"
        className="w-full"
        disabled={busy}
        onClick={() => void handleClick()}
      >
        <MicrosoftLogo />
        {busy ? 'Connecting…' : label}
      </Button>
      {error ? (
        <p className="text-sm text-amber-800" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function AuthDivider({ label = 'or' }: { label?: string }) {
  if (!isMicrosoftAuthConfigured()) return null;
  return (
    <div className="flex items-center gap-3 py-1" aria-hidden>
      <div className="h-px flex-1 bg-zinc-200" />
      <span className="text-xs font-medium uppercase tracking-wide text-zinc-400">{label}</span>
      <div className="h-px flex-1 bg-zinc-200" />
    </div>
  );
}

function MicrosoftLogo() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 21 21" aria-hidden>
      <rect x="1" y="1" width="9" height="9" fill="#f25022" />
      <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
      <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
      <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
    </svg>
  );
}
