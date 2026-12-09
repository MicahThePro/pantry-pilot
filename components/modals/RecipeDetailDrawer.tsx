'use client';

import { useEffect, useState } from 'react';
import { getIngredient } from '@/data/ingredients';
import { getRecipe } from '@/data/recipes';
import { formatAmount } from '@/lib/unitConverter';
import { recipeCostPerServing } from '@/lib/mealEngine';
import { useApp } from '@/context/AppContext';
import { Drawer, MicroLabel } from '@/components/ui';
import { Clock, Flame, Refrigerator } from 'lucide-react';

export function RecipeDetailDrawer({
  recipeId,
  open,
  onClose,
}: {
  recipeId: string | null;
  open: boolean;
  onClose: () => void;
}) {
  const { profile } = useApp();
  const [activeTimer, setActiveTimer] = useState<{ step: number; remaining: number } | null>(
    null
  );

  useEffect(() => {
    if (!activeTimer) return;
    if (activeTimer.remaining <= 0) return;
    const id = window.setInterval(() => {
      setActiveTimer((t) => (t ? { ...t, remaining: Math.max(0, t.remaining - 1) } : t));
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTimer]);

  if (!recipeId) return null;
  const recipe = getRecipe(recipeId);
  const pantryIds = new Set(profile?.pantryInventory.map((p) => p.ingredientId) ?? []);
  const cost = recipeCostPerServing(recipe);

  return (
    <Drawer open={open} onClose={onClose} title={recipe.title}>
      <p className="text-sm text-zinc-600">{recipe.description}</p>
      <div className="mt-4 flex flex-wrap gap-3 text-sm text-zinc-600">
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-4 w-4" strokeWidth={1.5} />
          <span className="font-mono tabular-nums">
            {recipe.prepTimeMins + recipe.cookTimeMins} min
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Flame className="h-4 w-4" strokeWidth={1.5} />
          <span className="font-mono tabular-nums">{recipe.macrosPerServing.calories} kcal</span>
        </span>
        <span className="font-mono tabular-nums text-emerald-800">${cost.toFixed(2)}/serving</span>
      </div>

      <div className="mt-6">
        <MicroLabel>Macros / serving</MicroLabel>
        <div className="mt-2 grid grid-cols-4 gap-2 text-center">
          {[
            ['P', recipe.macrosPerServing.protein],
            ['C', recipe.macrosPerServing.carbs],
            ['F', recipe.macrosPerServing.fat],
            ['Fi', recipe.macrosPerServing.fiber],
          ].map(([k, v]) => (
            <div key={k as string} className="rounded-lg border border-zinc-200 px-2 py-2">
              <div className="text-[11px] uppercase tracking-wider text-zinc-500">{k}</div>
              <div className="font-mono text-sm tabular-nums">{v as number}g</div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <MicroLabel>Ingredients</MicroLabel>
        <ul className="mt-2 divide-y divide-zinc-100">
          {recipe.ingredients.map((ref) => {
            const owned = pantryIds.has(ref.ingredientId);
            return (
              <li key={ref.ingredientId} className="flex items-start justify-between gap-3 py-2 text-sm">
                <div>
                  <span className="text-zinc-900">{getIngredient(ref.ingredientId).name}</span>
                  {ref.prepNote ? (
                    <span className="text-zinc-500"> · {ref.prepNote}</span>
                  ) : null}
                  <div className="mt-0.5">
                    {owned ? (
                      <span className="rounded border border-zinc-200 bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-700">
                        Owned
                      </span>
                    ) : (
                      <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-800">
                        To buy
                      </span>
                    )}
                  </div>
                </div>
                <span className="font-mono tabular-nums text-zinc-600">
                  {formatAmount(ref.amount, ref.unit, ref.ingredientId)}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-6 rounded-lg border border-zinc-200 p-3">
        <div className="flex items-center gap-2 text-sm font-medium text-zinc-900">
          <Refrigerator className="h-4 w-4" strokeWidth={1.5} />
          Storage
        </div>
        <p className="mt-1 text-sm text-zinc-600">
          Fridge {recipe.storage.fridgeDays}d
          {recipe.storage.freezerFriendly ? ' · Freezer OK' : ''}
        </p>
        <p className="mt-1 text-sm text-zinc-600">{recipe.storage.reheatInstructions}</p>
      </div>

      <div className="mt-6">
        <MicroLabel>Instructions</MicroLabel>
        <ol className="mt-2 space-y-3">
          {recipe.instructions.map((step) => (
            <li key={step.stepNumber} className="rounded-lg border border-zinc-200 p-3">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm text-zinc-800">
                  <span className="font-mono tabular-nums text-zinc-500">{step.stepNumber}.</span>{' '}
                  {step.text}
                </p>
                {step.timerMins ? (
                  <button
                    type="button"
                    className="shrink-0 rounded-md border border-zinc-200 px-2 py-1 font-mono text-xs tabular-nums text-emerald-800 hover:bg-zinc-50"
                    onClick={() =>
                      setActiveTimer({
                        step: step.stepNumber,
                        remaining: step.timerMins! * 60,
                      })
                    }
                  >
                    {activeTimer?.step === step.stepNumber
                      ? `${Math.floor(activeTimer.remaining / 60)}:${String(activeTimer.remaining % 60).padStart(2, '0')}`
                      : `${step.timerMins}m`}
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </Drawer>
  );
}
