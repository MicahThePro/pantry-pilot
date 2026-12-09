'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import { AuthGate } from '@/components/auth/AuthGate';
import { SIGN_IN_PATH } from '@/lib/auth/routing';
import { Segmented } from '@/components/ui';
import { MealPlanView } from '@/components/dashboard/MealPlanView';
import { GroceryView } from '@/components/dashboard/GroceryView';
import { BatchPrepView } from '@/components/dashboard/BatchPrepView';
import { PantryView } from '@/components/dashboard/PantryView';
import { DevControlsBar } from '@/components/modals/DevControlsBar';
import { PaywallModal } from '@/components/modals/PaywallModal';

type View = 'meals' | 'grocery' | 'batch' | 'pantry';

function DashboardShell() {
  const router = useRouter();
  const { subscription, locked, session, signOut } = useApp();
  const [view, setView] = useState<View>('meals');
  const [paywall, setPaywall] = useState(false);

  useEffect(() => {
    if (locked) setPaywall(true);
  }, [locked]);

  const trialLabel =
    subscription.tier === 'PRO_ACTIVE'
      ? `Pro · ${subscription.plan ?? 'active'}`
      : subscription.tier === 'EXPIRED'
        ? 'Trial expired'
        : `Trial · ${subscription.trialDaysRemaining} days left`;

  return (
    <div className="min-h-screen bg-stone-50">
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-4">
            <Link href="/" className="font-display text-lg font-semibold tracking-tight">
              PantryPilot
            </Link>
            <div className="hidden sm:block">
              <Segmented
                value={view}
                onChange={setView}
                options={[
                  { value: 'meals', label: 'Meal Plan' },
                  { value: 'grocery', label: 'Grocery List' },
                  { value: 'batch', label: 'Batch Prep' },
                  { value: 'pantry', label: 'Pantry & Waste' },
                ]}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs text-zinc-500 sm:inline">{session?.email}</span>
            <button
              type="button"
              onClick={() => setPaywall(true)}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                subscription.tier === 'EXPIRED'
                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                  : subscription.trialDaysRemaining <= 3 && subscription.tier === 'TRIAL'
                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                    : 'border-zinc-200 bg-zinc-100 text-zinc-700'
              }`}
            >
              {trialLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                void signOut().then(() => router.push(SIGN_IN_PATH));
              }}
              className="rounded-full border border-zinc-200 px-3 py-1 text-xs text-zinc-600 hover:bg-zinc-50"
            >
              Sign out
            </button>
          </div>
        </div>
        <div className="border-t border-zinc-100 px-4 py-2 sm:hidden">
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: 'meals', label: 'Meals' },
              { value: 'grocery', label: 'Grocery' },
              { value: 'batch', label: 'Batch' },
              { value: 'pantry', label: 'Pantry' },
            ]}
          />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6">
        {view === 'meals' && <MealPlanView />}
        {view === 'grocery' && <GroceryView />}
        {view === 'batch' && <BatchPrepView />}
        {view === 'pantry' && <PantryView />}
      </main>

      <DevControlsBar />
      <PaywallModal open={paywall} onClose={() => setPaywall(false)} />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AuthGate require="dashboard">
      <DashboardShell />
    </AuthGate>
  );
}
