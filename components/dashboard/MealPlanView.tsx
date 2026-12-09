'use client';

import { useMemo, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { getRecipe } from '@/data/recipes';
import { recipeCostPerServing } from '@/lib/mealEngine';
import {
  detectMealPlanSource,
  mealPlanSourceLabel,
} from '@/lib/nutrition';
import type { MealSlot } from '@/types';
import { Button, MicroLabel, Segmented } from '@/components/ui';
import { RecipeDetailDrawer } from '@/components/modals/RecipeDetailDrawer';
import { MealSwapDrawer } from '@/components/modals/MealSwapDrawer';

export function MealPlanView() {
  const { profile, dayPlans, weeklyCostUSD, updateMealSlot, locked, mealPlanSource } = useApp();
  const [dayIndex, setDayIndex] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [swapSlot, setSwapSlot] = useState<MealSlot | null>(null);

  const day = dayPlans[dayIndex] ?? dayPlans[0];
  const meals = showAll
    ? Array.from(
        new Map(
          dayPlans.flatMap((d) => d.meals).map((m) => [m.recipeId, m] as const)
        ).values()
      )
    : day?.meals ?? [];

  const dayMacros = useMemo(() => {
    const totals = { calories: 0, protein: 0, carbs: 0, fat: 0 };
    for (const m of day?.meals ?? []) {
      const r = getRecipe(m.recipeId);
      totals.calories += r.macrosPerServing.calories * m.servings;
      totals.protein += r.macrosPerServing.protein * m.servings;
      totals.carbs += r.macrosPerServing.carbs * m.servings;
      totals.fat += r.macrosPerServing.fat * m.servings;
    }
    return totals;
  }, [day]);

  if (!profile || !dayPlans.length) {
    return (
      <p className="text-sm text-zinc-500">
        Finish setup to build your meal plan, or use Dev Controls to load a persona for internal demos.
      </p>
    );
  }

  const targets = profile.dailyTargets;
  const source =
    mealPlanSource ||
    detectMealPlanSource(dayPlans.flatMap((d) => d.meals.map((m) => m.recipeId)));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-zinc-500">
          Plan built with{' '}
          <span className="font-medium text-zinc-700">{mealPlanSourceLabel(source)}</span>
          {source === 'generative-planner' ? ' (Worker AI offline / fallback)' : null}
          {source === 'workers-ai' ? ' (Cloudflare free Neurons)' : null}
        </p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-zinc-200 bg-white">
        <div className="flex min-w-[640px] divide-x divide-zinc-200">
          {(
            [
              ['Calories', dayMacros.calories, targets.calories, ''],
              ['Protein', dayMacros.protein, targets.protein, 'g'],
              ['Carbs', dayMacros.carbs, targets.carbs, 'g'],
              ['Fat', dayMacros.fat, targets.fat, 'g'],
              ['Budget', weeklyCostUSD, profile.weeklyBudgetUSD, '$'],
            ] as const
          ).map(([label, val, target, unit]) => (
            <div key={label} className="flex-1 px-4 py-3">
              <MicroLabel>{label}</MicroLabel>
              <div className="mt-1 font-mono text-sm tabular-nums">
                {unit === '$' ? `$${Number(val).toFixed(2)}` : `${Math.round(Number(val))}${unit}`}
                <span className="text-zinc-400">
                  {' '}
                  / {unit === '$' ? `$${target}` : `${target}${unit}`}
                </span>
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-zinc-100">
                <div
                  className="h-full bg-emerald-800 transition-all duration-150"
                  style={{
                    width: `${Math.min(100, (Number(val) / Math.max(Number(target), 1)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1">
          {dayPlans.map((d) => (
            <button
              key={d.dayIndex}
              type="button"
              onClick={() => {
                setDayIndex(d.dayIndex);
                setShowAll(false);
              }}
              className={
                !showAll && dayIndex === d.dayIndex
                  ? 'rounded-lg bg-emerald-800 px-3 py-1.5 text-sm text-white'
                  : 'rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm'
              }
            >
              {d.label}
            </button>
          ))}
        </div>
        <Segmented
          value={showAll ? 'all' : 'day'}
          onChange={(v) => setShowAll(v === 'all')}
          options={[
            { value: 'day', label: 'By day' },
            { value: 'all', label: 'All unique recipes' },
          ]}
        />
      </div>

      <div className="mt-4 space-y-3">
        {meals.map((meal) => {
          const recipe = getRecipe(meal.recipeId);
          const cost = recipeCostPerServing(recipe) * meal.servings;
          const macros = recipe.macrosPerServing;
          const totalM = macros.protein + macros.carbs + macros.fat || 1;
          return (
            <article
              key={meal.id + (showAll ? '-u' : '')}
              className="rounded-xl border border-zinc-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <button
                    type="button"
                    className="text-left font-display text-lg font-semibold tracking-tight hover:text-emerald-800"
                    onClick={() => setDetailId(recipe.id)}
                  >
                    {recipe.title}
                  </button>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                    <span className="capitalize">{meal.mealType}</span>
                    <span className="font-mono tabular-nums">
                      {recipe.prepTimeMins + recipe.cookTimeMins} min
                    </span>
                    <span className="font-mono tabular-nums">${cost.toFixed(2)}</span>
                    {meal.usesExpiring ? (
                      <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-amber-800">
                        Uses expiring item
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center rounded-lg border border-zinc-200">
                    {[1, 2, 4].map((s) => (
                      <button
                        key={s}
                        type="button"
                        disabled={locked}
                        onClick={() => updateMealSlot(meal.id, { servings: s })}
                        className={
                          meal.servings === s
                            ? 'px-2.5 py-1 text-xs font-mono tabular-nums bg-zinc-100'
                            : 'px-2.5 py-1 text-xs font-mono tabular-nums'
                        }
                      >
                        {s}x
                      </button>
                    ))}
                  </div>
                  <Button
                    variant="secondary"
                    className="py-1.5 text-xs"
                    disabled={locked}
                    onClick={() => setSwapSlot(meal)}
                  >
                    Swap Meal
                  </Button>
                </div>
              </div>
              <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-zinc-100">
                <div
                  className="bg-emerald-800"
                  style={{ width: `${(macros.protein / totalM) * 100}%` }}
                />
                <div
                  className="bg-zinc-400"
                  style={{ width: `${(macros.carbs / totalM) * 100}%` }}
                />
                <div
                  className="bg-zinc-300"
                  style={{ width: `${(macros.fat / totalM) * 100}%` }}
                />
              </div>
              <div className="mt-1 font-mono text-[11px] tabular-nums text-zinc-500">
                {macros.protein}g P · {macros.carbs}g C · {macros.fat}g F · {macros.calories} kcal
              </div>
            </article>
          );
        })}
      </div>

      <RecipeDetailDrawer
        recipeId={detailId}
        open={!!detailId}
        onClose={() => setDetailId(null)}
      />
      <MealSwapDrawer slot={swapSlot} open={!!swapSlot} onClose={() => setSwapSlot(null)} />
    </div>
  );
}
