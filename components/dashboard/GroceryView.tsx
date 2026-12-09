'use client';

import { useMemo, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { Button, Input, MicroLabel, Segmented } from '@/components/ui';
import { InstacartCheckoutModal } from '@/components/modals/InstacartCheckoutModal';
import { formatAmount } from '@/lib/unitConverter';
import type { GroceryAisle } from '@/types';

export function GroceryView() {
  const {
    profile,
    grocery,
    checkedGroceryIds,
    customGroceryItems,
    weeklyCostUSD,
    toggleGroceryChecked,
    markHaveThis,
    addCustomGrocery,
    toggleCustomGrocery,
    locked,
  } = useApp();
  const [groupBy, setGroupBy] = useState<'aisle' | 'recipe'>('aisle');
  const [showOwned, setShowOwned] = useState(true);
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState('3.00');
  const [instacart, setInstacart] = useState(false);

  const toBuy = grocery.filter((g) => g.netToBuy > 0.01);
  const owned = grocery.filter((g) => g.pantryOwned > 0 && g.moneySavedUSD > 0);
  const saved = grocery.reduce((s, g) => s + g.moneySavedUSD, 0);
  const customTotal = customGroceryItems.reduce((s, c) => s + c.estimatedPriceUSD, 0);
  const storeTotal = weeklyCostUSD + customTotal;
  const remaining = (profile?.weeklyBudgetUSD ?? 0) - storeTotal;

  const aisleGroups = useMemo(() => {
    const map = new Map<GroceryAisle, typeof toBuy>();
    for (const g of toBuy) {
      const list = map.get(g.aisle) ?? [];
      list.push(g);
      map.set(g.aisle, list);
    }
    return Array.from(map.entries());
  }, [toBuy]);

  const recipeGroups = useMemo(() => {
    const map = new Map<string, typeof toBuy>();
    for (const g of toBuy) {
      for (const attr of g.recipeAttributions) {
        const list = map.get(attr) ?? [];
        if (!list.includes(g)) list.push(g);
        map.set(attr, list);
      }
    }
    return Array.from(map.entries());
  }, [toBuy]);

  function copyList() {
    const lines = [
      ...toBuy.map((g) => `- ${g.name}: ${g.displayAmount} ($${g.estimatedPriceUSD.toFixed(2)})`),
      ...customGroceryItems.map((c) => `- ${c.name}: $${c.estimatedPriceUSD.toFixed(2)}`),
    ];
    void navigator.clipboard.writeText(lines.join('\n'));
  }

  function downloadTxt() {
    const text = [
      'PantryPilot Grocery List',
      `Estimated total: $${storeTotal.toFixed(2)}`,
      '',
      ...toBuy.map((g) => `${g.name}\t${g.displayAmount}\t$${g.estimatedPriceUSD.toFixed(2)}\t${g.aisle}`),
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pantrypilot-grocery.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className="rounded-xl border border-zinc-200 bg-white p-4">
        <MicroLabel>Receipt summary</MicroLabel>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <div className="text-xs text-zinc-500">Estimated store total</div>
            <div className="font-mono text-2xl tabular-nums">${storeTotal.toFixed(2)}</div>
          </div>
          <div>
            <div className="text-xs text-zinc-500">Remaining budget</div>
            <div
              className={`font-mono text-2xl tabular-nums ${remaining < 0 ? 'text-amber-800' : 'text-zinc-900'}`}
            >
              ${remaining.toFixed(2)}
            </div>
          </div>
          <div>
            <div className="text-xs text-zinc-500">Saved via pantry match</div>
            <div className="font-mono text-2xl tabular-nums text-emerald-800">
              ${saved.toFixed(2)}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          value={groupBy}
          onChange={setGroupBy}
          options={[
            { value: 'aisle', label: 'By aisle' },
            { value: 'recipe', label: 'By recipe' },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" className="py-1.5 text-xs" onClick={copyList}>
            Copy list
          </Button>
          <Button variant="secondary" className="py-1.5 text-xs" onClick={downloadTxt}>
            Download .TXT
          </Button>
          <Button className="py-1.5 text-xs" onClick={() => setInstacart(true)}>
            Export to Instacart
          </Button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Input
          className="max-w-xs"
          placeholder="Quick-add (Coffee, Paper Towels…)"
          value={customName}
          onChange={(e) => setCustomName(e.target.value)}
        />
        <Input
          className="w-24 font-mono tabular-nums"
          value={customPrice}
          onChange={(e) => setCustomPrice(e.target.value)}
        />
        <Button
          variant="secondary"
          disabled={locked || !customName.trim()}
          onClick={() => {
            addCustomGrocery(customName.trim(), Number(customPrice) || 0);
            setCustomName('');
          }}
        >
          Add
        </Button>
      </div>

      <div className="mt-6">
        <MicroLabel>To buy</MicroLabel>
        <div className="mt-2 space-y-4">
          {(groupBy === 'aisle' ? aisleGroups : recipeGroups).map(([group, items]) => (
            <div key={group}>
              <div className="mb-2 text-sm font-medium text-zinc-900">{group}</div>
              <ul className="space-y-2">
                {items.map((g) => {
                  const checked = checkedGroceryIds.has(g.ingredientId);
                  return (
                    <li
                      key={g.ingredientId + group}
                      className="flex flex-wrap items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-3"
                    >
                      <button
                        type="button"
                        aria-label="Toggle checked"
                        onClick={() => toggleGroceryChecked(g.ingredientId)}
                        className={`h-5 w-5 shrink-0 rounded border ${checked ? 'border-emerald-800 bg-emerald-800' : 'border-zinc-300'}`}
                      />
                      <div className={`min-w-0 flex-1 ${checked ? 'grocery-checked' : ''}`}>
                        <div className="font-medium text-zinc-900">{g.name}</div>
                        <div className="text-xs text-zinc-500">
                          {g.recipeAttributions.join(', ')}
                          {g.isPartialPackageRisk ? ` · ${g.packageHint}` : ''}
                        </div>
                      </div>
                      <div className="font-mono text-sm tabular-nums">{g.displayAmount}</div>
                      <div className="font-mono text-sm tabular-nums">
                        ${g.estimatedPriceUSD.toFixed(2)}
                      </div>
                      <Button
                        variant="ghost"
                        className="py-1 text-xs"
                        disabled={locked}
                        onClick={() => markHaveThis(g.ingredientId)}
                      >
                        I Have This
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          {customGroceryItems.map((c) => (
            <li
              key={c.id}
              className="flex list-none items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-3"
            >
              <button
                type="button"
                onClick={() => toggleCustomGrocery(c.id)}
                className={`h-5 w-5 rounded border ${c.checked ? 'border-emerald-800 bg-emerald-800' : 'border-zinc-300'}`}
              />
              <div className={`flex-1 ${c.checked ? 'grocery-checked' : ''}`}>{c.name}</div>
              <div className="font-mono tabular-nums">${c.estimatedPriceUSD.toFixed(2)}</div>
            </li>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <button
          type="button"
          className="text-sm font-medium text-zinc-700"
          onClick={() => setShowOwned((v) => !v)}
        >
          Already in your kitchen ({owned.length}) {showOwned ? '▾' : '▸'}
        </button>
        {showOwned ? (
          <ul className="mt-2 space-y-2">
            {owned.map((g) => (
              <li
                key={g.ingredientId}
                className="flex justify-between rounded-lg border border-zinc-200 bg-stone-50 px-3 py-2 text-sm"
              >
                <span>
                  {g.name}{' '}
                  <span className="font-mono tabular-nums text-zinc-500">
                    {formatAmount(Math.min(g.pantryOwned, g.totalNeeded), g.unit, g.ingredientId)}
                  </span>
                </span>
                <span className="font-mono tabular-nums text-emerald-800">
                  −${g.moneySavedUSD.toFixed(2)}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <InstacartCheckoutModal open={instacart} onClose={() => setInstacart(false)} />
    </div>
  );
}
