'use client';

import { useEffect, useState } from 'react';
import { broadcastResponseToMainFrame } from '@azure/msal-browser/redirect-bridge';

/**
 * MSAL Browser v5 redirect bridge.
 * Popup / silent iframe flows land here with `#code=...` (or via a hop from `/`).
 * This page broadcasts the response to the opener and closes the popup — it must
 * not load AuthProvider / the marketing app (see MSAL redirect-bridge docs).
 */
export default function MsalRedirectBridgePage() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void broadcastResponseToMainFrame().catch((err: unknown) => {
      if (cancelled) return;
      setError(err instanceof Error ? err.message : 'Microsoft sign-in could not be completed.');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-stone-50 px-4 text-sm text-zinc-600">
      {error ? (
        <p className="max-w-md text-center text-amber-800" role="alert">
          {error}
        </p>
      ) : (
        <p>Completing Microsoft sign-in…</p>
      )}
    </main>
  );
}
