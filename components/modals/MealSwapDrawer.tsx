'use client';

import { useMemo } from 'react';
import { useApp } from '@/context/AppContext';
import { getRecipe } from '@/data/recipes';
import { rankSwapAlternatives, recipeCostPerServing } from '@/lib/mealEngine';
import type { MealSlot } from '@/types';
import { Drawer, MicroLabel } from '@/components/ui';

export function MealSwapDrawer({
  slot,
  open,
  onClose,
}: {
  slot: MealSlot | null;
  open: boolean;
  onClose: () => void;
}) {
  const { profile, dayPlans, swapMeal, locked } = useApp();

  const alternatives = useMemo(() => {
    if (!slot || !profile) return [];
    return rankSwapAlternatives(profile, slot, dayPlans).slice(0, 8);
  }, [slot, profile, dayPlans]);

  if (!slot) return null;
  const current = getRecipe(slot.recipeId);
  const currentCost = recipeCostPerServing(current);

  return (
    <Drawer open={open} onClose={onClose} title="Swap meal">
      <p className="text-sm text-zinc-600">
        Replacing <span className="font-medium text-zinc-900">{current.title}</span>
      </p>
      <div className="mt-4 space-y-2">
        <MicroLabel>Ranked alternatives</MicroLabel>
        {alternatives.map((alt) => {
          const cost = recipeCostPerServing(alt.recipe);
          const dP = alt.recipe.macrosPerServing.protein - current.macrosPerServing.protein;
          const dCost = cost - currentCost;
          return (
            <button
              key={alt.recipe.id}
              type="button"
              disabled={locked}
              onClick={() => {
                swapMeal(slot.id, alt.recipe.id);
                onClose();
              }}
              className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-left transition duration-150 hover:border-emerald-800/40 disabled:opacity-50"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-medium text-zinc-900">{alt.recipe.title}</div>
                  <div className="mt-1 text-xs text-zinc-500">
                    Score{' '}
                    <span className="font-mono tabular-nums">{alt.score.toFixed(1)}</span>
                    {alt.reasons[0] ? ` · ${alt.reasons[0]}` : ''}
                  </div>
                </div>
                <div className="text-right font-mono text-xs tabular-nums text-zinc-600">
                  <div>
                    {dP >= 0 ? '+' : ''}
                    {dP}g P
                  </div>
                  <div>
                    {dCost >= 0 ? '+' : '-'}${Math.abs(dCost).toFixed(2)}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
        {alternatives.length === 0 ? (
          <p className="text-sm text-zinc-500">No alternatives match your constraints.</p>
        ) : null}
      </div>
    </Drawer>
  );
}
