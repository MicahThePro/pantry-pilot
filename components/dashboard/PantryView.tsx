'use client';

import { INGREDIENTS } from '@/data/ingredients';
import { useApp } from '@/context/AppContext';
import { formatAmount } from '@/lib/unitConverter';
import { Button, MicroLabel } from '@/components/ui';

export function PantryView() {
  const { profile, dayPlans, wasteEfficiencyPct, markDayCooked, locked } = useApp();

  if (!profile) {
    return <p className="text-sm text-zinc-500">No pantry yet.</p>;
  }

  return (
    <div>
      <div className="rounded-xl border border-zinc-200 bg-white p-4">
        <MicroLabel>Zero-waste efficiency</MicroLabel>
        <div className="mt-2 flex items-end gap-3">
          <div className="font-mono text-4xl tabular-nums text-emerald-800">
            {wasteEfficiencyPct}%
          </div>
          <p className="mb-1 text-sm text-zinc-600">
            Share of planned ingredient demand covered by pantry stock.
          </p>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-100">
          <div
            className="h-full bg-emerald-800 transition-all duration-150"
            style={{ width: `${Math.min(100, wasteEfficiencyPct)}%` }}
          />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {dayPlans.map((d) => (
          <Button
            key={d.dayIndex}
            variant="secondary"
            className="text-xs"
            disabled={locked}
            onClick={() => markDayCooked(d.dayIndex)}
          >
            Mark {d.label} cooked
          </Button>
        ))}
      </div>

      <div className="mt-6">
        <MicroLabel>Virtual pantry</MicroLabel>
        <ul className="mt-2 divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white">
          {profile.pantryInventory.map((p) => {
            const ing = INGREDIENTS.find((i) => i.id === p.ingredientId);
            const expiring = p.expiresInDays != null && p.expiresInDays <= 3;
            return (
              <li key={p.ingredientId} className="flex items-center justify-between gap-3 px-4 py-3">
                <div>
                  <div className="font-medium text-zinc-900">{ing?.name ?? p.ingredientId}</div>
                  <div className="text-xs text-zinc-500">{ing?.aisle}</div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm tabular-nums">
                    {formatAmount(p.quantity, p.unit, p.ingredientId)}
                  </div>
                  {expiring ? (
                    <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-800">
                      Expires in {p.expiresInDays}d
                    </span>
                  ) : null}
                </div>
              </li>
            );
          })}
          {profile.pantryInventory.length === 0 ? (
            <li className="px-4 py-6 text-sm text-zinc-500">
              Nothing listed yet — add what&apos;s already in your fridge during setup.
            </li>
          ) : null}
        </ul>
      </div>
    </div>
  );
}
