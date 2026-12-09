'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AuthCard } from '@/components/auth/AuthCard';
import { AuthDivider, MicrosoftSignInButton } from '@/components/auth/MicrosoftSignInButton';
import { Button, Input, MicroLabel } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { nextPathAfterAuth, SIGN_UP_PATH } from '@/lib/auth/routing';

export default function SignInPage() {
  const router = useRouter();
  const {
    authStatus,
    authError,
    refreshSession,
    session,
    trialCardVerified,
    onboardingComplete,
    dayPlans,
    signIn,
    signInWithMicrosoft,
  } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (authStatus !== 'authenticated' || !session) return;
    router.replace(
      nextPathAfterAuth({
        trialCardVerified,
        onboardingComplete,
        dayPlansLength: dayPlans.length,
      })
    );
  }, [
    authStatus,
    session,
    trialCardVerified,
    onboardingComplete,
    dayPlans.length,
    router,
  ]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    const result = await signIn({ email, password });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    // Effect routes from authStatus once session is set.
  }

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

  if (authStatus === 'authenticated' && session) return null;

  return (
    <AuthCard
      title="Sign in"
      subtitle="Use email and password or Microsoft. There is no Instant Demo shortcut — sign in with a real account."
      footer={
        <>
          New here?{' '}
          <Link href={SIGN_UP_PATH} className="font-medium text-emerald-800 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        <MicrosoftSignInButton onSignIn={signInWithMicrosoft} label="Sign in with Microsoft" />
        <AuthDivider />
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <MicroLabel>Email</MicroLabel>
            <Input
              className="mt-1"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          <div>
            <MicroLabel>Password</MicroLabel>
            <Input
              className="mt-1"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
            />
          </div>
          {error ? <p className="text-sm text-amber-800">{error}</p> : null}
          <Button type="submit" className="w-full">
            Sign in with email
          </Button>
        </form>
      </div>
    </AuthCard>
  );
}
