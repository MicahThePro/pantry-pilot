'use client';

import { useMemo, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { ModalShell, Button, Input, MicroLabel, Segmented } from '@/components/ui';

function formatCard(raw: string) {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
}

function formatExpiry(raw: string) {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function PaywallModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { subscription, activatePro } = useApp();
  const [plan, setPlan] = useState<'monthly' | 'annual'>('annual');
  const [card, setCard] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [name, setName] = useState('');
  const [done, setDone] = useState(false);

  const roi = useMemo(
    () =>
      `During your trial, you planned ${subscription.mealsPlanned} meals, saved ~$${subscription.grocerySavedUSD.toFixed(2)} on groceries, and prevented ~${subscription.wastePreventedLbs.toFixed(1)} lbs of food waste.`,
    [subscription]
  );

  if (done || subscription.tier === 'PRO_ACTIVE') {
    return (
      <ModalShell open={open} onClose={onClose}>
        <h2 className="font-display text-2xl font-semibold tracking-tight">Pro membership active</h2>
        <p className="mt-2 text-sm text-zinc-600">
          You&apos;re on the {subscription.plan ?? plan} plan. Dashboard mutations are unlocked.
        </p>
        <div className="mt-6 flex justify-end">
          <Button onClick={onClose}>Continue</Button>
        </div>
      </ModalShell>
    );
  }

  return (
    <ModalShell open={open} onClose={onClose}>
      <h2 className="font-display text-2xl font-semibold tracking-tight">
        Your 30-Day Free Trial Has Ended
      </h2>
      <p className="mt-2 text-sm text-zinc-600">{roi}</p>

      <div className="mt-5">
        <MicroLabel>Choose plan</MicroLabel>
        <div className="mt-2">
          <Segmented
            value={plan}
            onChange={setPlan}
            options={[
              { value: 'monthly', label: '$8.99/mo' },
              { value: 'annual', label: '$59/yr — Save 45%' },
            ]}
          />
        </div>
      </div>

      <div className="mt-5 space-y-3">
        <div>
          <MicroLabel>Name on card</MicroLabel>
          <Input className="mt-1" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <MicroLabel>Card number</MicroLabel>
          <Input
            className="mt-1 font-mono tabular-nums"
            placeholder="4242 4242 4242 4242"
            value={card}
            onChange={(e) => setCard(formatCard(e.target.value))}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <MicroLabel>Expiry</MicroLabel>
            <Input
              className="mt-1 font-mono tabular-nums"
              placeholder="MM/YY"
              value={expiry}
              onChange={(e) => setExpiry(formatExpiry(e.target.value))}
            />
          </div>
          <div>
            <MicroLabel>CVC</MicroLabel>
            <Input
              className="mt-1 font-mono tabular-nums"
              placeholder="123"
              value={cvc}
              onChange={(e) => setCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
            />
          </div>
        </div>
      </div>

      <Button
        className="mt-6 w-full"
        onClick={() => {
          activatePro(plan);
          setDone(true);
        }}
      >
        Activate Pro Membership
      </Button>
      <p className="mt-2 text-center text-xs text-zinc-500">
        Mock Stripe checkout — no charge is processed.
      </p>
    </ModalShell>
  );
}
