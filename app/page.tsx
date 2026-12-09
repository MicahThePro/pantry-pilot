'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Leaf, Scale } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { MicrosoftAuthControl } from '@/components/auth/MicrosoftAuthControl';
import { Button, MicroLabel } from '@/components/ui';
import { formatAmount } from '@/lib/unitConverter';

export default function LandingPage() {
  const router = useRouter();
  const { loadDemo } = useApp();
  const [takeout, setTakeout] = useState(85);
  const [wastePct, setWastePct] = useState(18);
  const [grocerySpend, setGrocerySpend] = useState(120);

  const calc = useMemo(() => {
    const annualTakeout = takeout * 52;
    const annualWaste = grocerySpend * (wastePct / 100) * 52;
    const annualStatusQuo = annualTakeout * 0.55 + annualWaste; // portion replaceable by meal prep
    const subscription = 8.99 * 12;
    const net = annualStatusQuo - subscription;
    return { annualTakeout, annualWaste, annualStatusQuo, subscription, net };
  }, [takeout, wastePct, grocerySpend]);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 h-16 border-b border-zinc-200 bg-stone-50/80 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4">
          <Link href="/" className="font-display text-lg font-semibold tracking-tight text-zinc-900">
            PantryPilot
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-zinc-600 md:flex">
            <a href="#calculator" className="hover:text-zinc-900">
              Savings
            </a>
            <a href="#pricing" className="hover:text-zinc-900">
              Pricing
            </a>
            <MicrosoftAuthControl />
            <Link href="/onboarding">
              <Button>Start 30-Day Free Trial</Button>
            </Link>
          </nav>
          <div className="flex items-center gap-2 md:hidden">
            <MicrosoftAuthControl />
            <Link href="/onboarding">
              <Button className="px-3 py-2 text-xs">Free Trial</Button>
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
        <div className="animate-fade-up">
          <MicroLabel>Zero-waste meal prep</MicroLabel>
          <h1 className="font-display mt-3 text-4xl font-semibold tracking-tight text-zinc-900 md:text-5xl">
            PantryPilot
          </h1>
          <p className="mt-4 max-w-md text-lg text-zinc-600">
            Turn fridge leftovers into a batch-cook plan and a consolidated grocery list — scored for
            macros, budget, and waste prevention.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/onboarding">
              <Button>
                Build My Plan (Free Trial)
                <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            </Link>
            <Button
              variant="secondary"
              onClick={() => {
                loadDemo('gym-bro');
                router.push('/dashboard');
              }}
            >
              Load Instant Demo Account
            </Button>
          </div>
        </div>

        <div className="animate-fade-up rounded-xl border border-zinc-200 bg-white p-5" style={{ animationDelay: '80ms' }}>
          <MicroLabel>Live preview</MicroLabel>
          <h2 className="font-display mt-2 text-xl font-semibold tracking-tight">
            3 fridge items → zero-waste receipt
          </h2>
          <div className="mt-4 space-y-2">
            {[
              { name: 'Chicken breast', have: '500g', need: '1200g', buy: '700g (1.54 lbs)' },
              { name: 'Spinach', have: '100g', need: '350g', buy: '250g' },
              { name: 'Bell peppers', have: '2 units', need: '3 units', buy: '1 unit' },
            ].map((row) => (
              <div
                key={row.name}
                className="flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2 text-sm"
              >
                <div>
                  <div className="font-medium text-zinc-900">{row.name}</div>
                  <div className="text-xs text-zinc-500">
                    Owned <span className="font-mono tabular-nums">{row.have}</span> · Need{' '}
                    <span className="font-mono tabular-nums">{row.need}</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] uppercase tracking-wider text-zinc-500">Net buy</div>
                  <div className="font-mono tabular-nums text-emerald-800">{row.buy}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-zinc-200 pt-3 text-sm">
            <span className="text-zinc-600">Pantry credit</span>
            <span className="font-mono tabular-nums text-emerald-800">−$12.40</span>
          </div>
        </div>
      </section>

      <section id="calculator" className="border-y border-zinc-200 bg-white py-16">
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex items-center gap-2">
            <Scale className="h-5 w-5 text-emerald-800" strokeWidth={1.5} />
            <MicroLabel>Food waste & takeout calculator</MicroLabel>
          </div>
          <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight">
            Annual net savings vs. $8.99/mo
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <div className="rounded-xl border border-zinc-200 p-5">
              <label className="block text-sm text-zinc-600">
                Weekly takeout spend
                <span className="ml-2 font-mono tabular-nums text-zinc-900">${takeout}</span>
              </label>
              <input
                type="range"
                min={20}
                max={200}
                value={takeout}
                onChange={(e) => setTakeout(Number(e.target.value))}
                className="mt-2 w-full accent-emerald-800"
              />
              <label className="mt-6 block text-sm text-zinc-600">
                Weekly groceries
                <span className="ml-2 font-mono tabular-nums text-zinc-900">${grocerySpend}</span>
              </label>
              <input
                type="range"
                min={40}
                max={250}
                value={grocerySpend}
                onChange={(e) => setGrocerySpend(Number(e.target.value))}
                className="mt-2 w-full accent-emerald-800"
              />
              <label className="mt-6 block text-sm text-zinc-600">
                Groceries thrown away
                <span className="ml-2 font-mono tabular-nums text-zinc-900">{wastePct}%</span>
              </label>
              <input
                type="range"
                min={5}
                max={40}
                value={wastePct}
                onChange={(e) => setWastePct(Number(e.target.value))}
                className="mt-2 w-full accent-emerald-800"
              />
            </div>
            <div className="rounded-xl border border-zinc-200 bg-stone-50 p-5">
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-zinc-600">Replaceable takeout/waste</span>
                  <span className="font-mono tabular-nums">
                    ${calc.annualStatusQuo.toFixed(0)}/yr
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-600">PantryPilot subscription</span>
                  <span className="font-mono tabular-nums">
                    −${calc.subscription.toFixed(2)}/yr
                  </span>
                </div>
                <div className="border-t border-zinc-200 pt-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    Estimated annual net savings
                  </div>
                  <div className="mt-1 font-mono text-3xl tabular-nums text-emerald-800">
                    ${Math.max(0, calc.net).toFixed(0)}
                  </div>
                </div>
              </div>
              <p className="mt-4 text-xs text-zinc-500">
                Example display: {formatAmount(700, 'g')} chicken after pantry credit.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="pricing" className="py-16">
        <div className="mx-auto max-w-3xl px-4">
          <div className="flex items-center gap-2">
            <Leaf className="h-5 w-5 text-emerald-800" strokeWidth={1.5} />
            <MicroLabel>Pricing</MicroLabel>
          </div>
          <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight">
            Simple membership
          </h2>
          <div className="mt-8 overflow-hidden rounded-xl border border-zinc-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 bg-stone-50 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Due today</th>
                  <th className="px-4 py-3">Then</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-zinc-100">
                  <td className="px-4 py-4 font-medium">30-Day Free Trial</td>
                  <td className="px-4 py-4 font-mono tabular-nums">$0.00</td>
                  <td className="px-4 py-4 text-zinc-600">Full product access</td>
                </tr>
                <tr className="border-b border-zinc-100">
                  <td className="px-4 py-4 font-medium">Monthly</td>
                  <td className="px-4 py-4 font-mono tabular-nums">$0.00</td>
                  <td className="px-4 py-4 font-mono tabular-nums">$8.99/mo</td>
                </tr>
                <tr>
                  <td className="px-4 py-4 font-medium">
                    Annual <span className="text-emerald-800">(Save 45%)</span>
                  </td>
                  <td className="px-4 py-4 font-mono tabular-nums">$0.00</td>
                  <td className="px-4 py-4 font-mono tabular-nums">$59/yr</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="mt-6">
            <Link href="/onboarding">
              <Button className="w-full sm:w-auto">Start 30-Day Free Trial</Button>
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-zinc-200 py-8 text-center text-sm text-zinc-500">
        PantryPilot — precision meal prep for real kitchens.
      </footer>
    </div>
  );
}
