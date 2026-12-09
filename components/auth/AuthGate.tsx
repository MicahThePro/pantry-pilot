'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { nextPathAfterAuth, SIGN_IN_PATH } from '@/lib/auth/routing';

type Require = 'session' | 'trial' | 'onboarding' | 'dashboard';

/**
 * Client-side gate for marketing → auth → trial → onboarding → dashboard.
 * Waits for a definitive authStatus before redirecting (no path flicker).
 */
export function AuthGate({
  children,
  require,
}: {
  children: ReactNode;
  require: Require;
}) {
  const router = useRouter();
  const {
    authStatus,
    authError,
    refreshSession,
    session,
    trialCardVerified,
    onboardingComplete,
    dayPlans,
  } = useApp();
  const hasPlan = onboardingComplete || dayPlans.length > 0;

  useEffect(() => {
    if (authStatus === 'loading' || authStatus === 'error') return;

    if (authStatus === 'anonymous' || !session) {
      router.replace(SIGN_IN_PATH);
      return;
    }

    if (require === 'session') return;

    const next = nextPathAfterAuth({
      trialCardVerified,
      onboardingComplete,
      dayPlansLength: dayPlans.length,
    });

    if (require === 'trial') {
      if (next !== '/trial') router.replace(next);
      return;
    }

    if (require === 'onboarding') {
      if (next !== '/onboarding') router.replace(next);
      return;
    }

    if (require === 'dashboard') {
      if (next !== '/dashboard') router.replace(next);
    }
  }, [
    authStatus,
    session,
    trialCardVerified,
    onboardingComplete,
    dayPlans.length,
    hasPlan,
    require,
    router,
  ]);

  if (authStatus === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
        Checking session…
      </div>
    );
  }

  if (authStatus === 'error') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center text-sm text-zinc-600">
        <p>Couldn’t reach the API to verify your session.</p>
        {authError ? <p className="max-w-md font-mono text-xs text-zinc-500">{authError}</p> : null}
        <button
          type="button"
          className="rounded-lg bg-emerald-800 px-4 py-2 text-sm text-white hover:bg-emerald-900"
          onClick={() => void refreshSession()}
        >
          Retry
        </button>
      </div>
    );
  }

  if (authStatus === 'anonymous' || !session) return null;

  if (require !== 'session' && !trialCardVerified) return null;
  if (require === 'onboarding' && hasPlan) return null;
  if (require === 'dashboard' && !hasPlan) return null;
  if (require === 'trial' && trialCardVerified) return null;

  return <>{children}</>;
}
