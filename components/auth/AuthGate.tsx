'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';

type Require = 'session' | 'trial' | 'onboarding' | 'dashboard';

/**
 * Client-side gate for marketing → auth → trial → onboarding → dashboard.
 * Dev Controls remain available on the dashboard after the user is through auth.
 */
export function AuthGate({
  children,
  require,
}: {
  children: ReactNode;
  require: Require;
}) {
  const router = useRouter();
  const { hydrated, session, trialCardVerified, onboardingComplete, dayPlans } = useApp();
  const hasPlan = onboardingComplete || dayPlans.length > 0;

  useEffect(() => {
    if (!hydrated) return;

    if (!session) {
      router.replace('/signup');
      return;
    }

    if (require === 'session') return;

    if (!trialCardVerified) {
      router.replace('/trial');
      return;
    }

    if (require === 'trial') return;

    if (require === 'onboarding' && hasPlan) {
      router.replace('/dashboard');
      return;
    }

    if (require === 'dashboard' && !hasPlan) {
      router.replace('/onboarding');
    }
  }, [hydrated, session, trialCardVerified, hasPlan, require, router]);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
        Loading…
      </div>
    );
  }

  if (!session) return null;
  if (require !== 'session' && !trialCardVerified) return null;
  if (require === 'onboarding' && hasPlan) return null;
  if (require === 'dashboard' && !hasPlan) return null;

  return <>{children}</>;
}
