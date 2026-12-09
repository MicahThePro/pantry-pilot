'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AuthGate } from '@/components/auth/AuthGate';
import { Button, Input, MicroLabel } from '@/components/ui';
import { useApp } from '@/context/AppContext';
import { nextPathAfterAuth, SIGN_IN_PATH } from '@/lib/auth/routing';
import {
  formatCardExpiry,
  formatCardNumber,
  formatCvc,
  isCardFormComplete,
} from '@/lib/cardFormat';

function TrialForm() {
  const router = useRouter();
  const { trialCardVerified, onboardingComplete, dayPlans, startFreeTrial, session, signOut } =
    useApp();
  const [name, setName] = useState(session?.name ?? '');
  const [card, setCard] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!trialCardVerified) return;
    router.replace(
      nextPathAfterAuth({
        trialCardVerified,
        onboardingComplete,
        dayPlansLength: dayPlans.length,
      })
    );
  }, [trialCardVerified, onboardingComplete, dayPlans.length, router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!isCardFormComplete({ name, card, expiry, cvc })) {
      setError('Enter a complete card name, number, expiry, and CVC to continue.');
      return;
    }
    await startFreeTrial();
    // AuthGate + effect route to onboarding/dashboard once trialCardVerified flips.
  }

  if (trialCardVerified) return null;

  return (
    <div className="min-h-screen bg-stone-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex h-14 max-w-lg items-center justify-between px-4">
          <span className="font-display font-semibold tracking-tight">PantryPilot</span>
          <button
            type="button"
            onClick={() => {
                void signOut().then(() => router.push(SIGN_IN_PATH));
            }}
            className="text-xs text-zinc-500 hover:text-zinc-900"
          >
            Sign out
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-lg px-4 py-10">
        <div className="animate-fade-up rounded-xl border border-zinc-200 bg-white p-6 shadow-xs">
          <MicroLabel>Free trial</MicroLabel>
          <h1 className="font-display mt-2 text-2xl font-semibold tracking-tight">
            Add a card to start your free trial
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            You won&apos;t be charged today. After 30 days, you can choose a paid plan or cancel.
            This checkout is a demo — no real payment is processed.
          </p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <MicroLabel>Name on card</MicroLabel>
              <Input
                className="mt-1"
                autoComplete="cc-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
              />
            </div>
            <div>
              <MicroLabel>Card number</MicroLabel>
              <Input
                className="mt-1 font-mono tabular-nums"
                autoComplete="cc-number"
                inputMode="numeric"
                placeholder="4242 4242 4242 4242"
                value={card}
                onChange={(e) => setCard(formatCardNumber(e.target.value))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <MicroLabel>Expiry</MicroLabel>
                <Input
                  className="mt-1 font-mono tabular-nums"
                  autoComplete="cc-exp"
                  inputMode="numeric"
                  placeholder="MM/YY"
                  value={expiry}
                  onChange={(e) => setExpiry(formatCardExpiry(e.target.value))}
                />
              </div>
              <div>
                <MicroLabel>CVC</MicroLabel>
                <Input
                  className="mt-1 font-mono tabular-nums"
                  autoComplete="cc-csc"
                  inputMode="numeric"
                  placeholder="123"
                  value={cvc}
                  onChange={(e) => setCvc(formatCvc(e.target.value))}
                />
              </div>
            </div>
            {error ? <p className="text-sm text-amber-800">{error}</p> : null}
            <Button type="submit" className="w-full">
              Start 30-day free trial
            </Button>
            <p className="text-center text-xs text-zinc-500">
              Demo card form — use any 16-digit number. Signed in as {session?.email}.
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}

export default function TrialPage() {
  return (
    <AuthGate require="session">
      <TrialForm />
    </AuthGate>
  );
}
