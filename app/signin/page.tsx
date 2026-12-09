'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AuthCard } from '@/components/auth/AuthCard';
import { Button, Input, MicroLabel } from '@/components/ui';
import { useApp } from '@/context/AppContext';

export default function SignInPage() {
  const router = useRouter();
  const { hydrated, session, trialCardVerified, onboardingComplete, dayPlans, signIn } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!hydrated || !session) return;
    if (!trialCardVerified) {
      router.replace('/trial');
      return;
    }
    if (onboardingComplete || dayPlans.length > 0) {
      router.replace('/dashboard');
      return;
    }
    router.replace('/onboarding');
  }, [hydrated, session, trialCardVerified, onboardingComplete, dayPlans.length, router]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    const result = signIn({ email, password });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    // Effect routes based on trial + onboarding state once session is set.
  }

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-zinc-500">
        Loading…
      </div>
    );
  }

  if (session) return null;

  return (
    <AuthCard
      title="Sign in"
      subtitle="Use the email and password you created. Demo credentials are shared separately — there is no Instant Demo shortcut."
      footer={
        <>
          New here?{' '}
          <Link href="/signup" className="font-medium text-emerald-800 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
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
          Sign in
        </Button>
      </form>
    </AuthCard>
  );
}
