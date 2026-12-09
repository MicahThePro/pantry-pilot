'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { INGREDIENTS } from '@/data/ingredients';
import { useApp } from '@/context/AppContext';
import { Button, Input, MicroLabel, ModalShell, Segmented } from '@/components/ui';
import type {
  CookingStyle,
  DaysToPrep,
  Goal,
  MealsPerDay,
  PantryItem,
  Unit,
  UserProfile,
} from '@/types';

const EQUIPMENT = ['Air Fryer', 'Instant Pot', 'Oven', 'Stovetop', 'Blender', 'Sheet Pan', 'Skillet'];
const DIETS = ['vegetarian', 'vegan', 'gluten-free', 'dairy-free', 'nut-free', 'high-protein'];

function calcMacros(weightLbs: number, activity: number, goal: Goal) {
  const tdee = weightLbs * 10 * activity;
  let calories = tdee;
  if (goal === 'cut') calories = tdee * 0.8;
  if (goal === 'bulk') calories = tdee * 1.12;
  if (goal === 'budget-saver') calories = tdee * 0.95;
  const protein = Math.round(weightLbs * (goal === 'bulk' ? 1.0 : 0.9));
  const fat = Math.round((calories * 0.25) / 9);
  const carbs = Math.round((calories - protein * 4 - fat * 9) / 4);
  return {
    calories: Math.round(calories),
    protein,
    carbs: Math.max(80, carbs),
    fat,
  };
}

export default function OnboardingPage() {
  const router = useRouter();
  const { generatePlan, setProfile } = useApp();
  const [step, setStep] = useState(1);
  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [search, setSearch] = useState('');
  const [macroMode, setMacroMode] = useState<'manual' | 'auto'>('auto');
  const [weight, setWeight] = useState(175);
  const [activity, setActivity] = useState(1.4);
  const [goal, setGoal] = useState<Goal>('recomp');
  const [manual, setManual] = useState({ calories: 2200, protein: 150, carbs: 220, fat: 70 });
  const [diets, setDiets] = useState<string[]>([]);
  const [disliked, setDisliked] = useState<string[]>([]);
  const [equipment, setEquipment] = useState<string[]>(['Oven', 'Stovetop', 'Skillet']);
  const [style, setStyle] = useState<CookingStyle>('variety');
  const [days, setDays] = useState<DaysToPrep>(5);
  const [meals, setMeals] = useState<MealsPerDay>(3);
  const [budget, setBudget] = useState(95);
  const [logOpen, setLogOpen] = useState(false);
  const [logLines, setLogLines] = useState<string[]>([]);
  const [logProgress, setLogProgress] = useState(0);

  const targets = useMemo(
    () => (macroMode === 'auto' ? calcMacros(weight, activity, goal) : manual),
    [macroMode, weight, activity, goal, manual]
  );

  const suggestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return INGREDIENTS.filter((i) => i.name.toLowerCase().includes(q)).slice(0, 8);
  }, [search]);

  const quickAdd = INGREDIENTS.filter((i) =>
    ['protein', 'produce', 'grain'].includes(i.category)
  ).slice(0, 18);

  function addPantry(id: string, expiring = false) {
    setPantry((prev) => {
      if (prev.some((p) => p.ingredientId === id)) {
        return prev.map((p) =>
          p.ingredientId === id
            ? { ...p, expiresInDays: expiring ? 2 : p.expiresInDays }
            : p
        );
      }
      const ing = INGREDIENTS.find((i) => i.id === id)!;
      return [
        ...prev,
        {
          ingredientId: id,
          quantity: ing.defaultUnit === 'unit' ? 2 : 200,
          unit: ing.defaultUnit as Unit,
          expiresInDays: expiring ? 2 : undefined,
        },
      ];
    });
  }

  function buildProfile(): UserProfile {
    return {
      goal,
      dailyTargets: targets,
      daysToPrep: days,
      mealsPerDay: meals,
      dietaryRestrictions: diets,
      dislikedIngredientIds: disliked,
      availableEquipment: equipment,
      weeklyBudgetUSD: budget,
      pantryInventory: pantry,
      cookingStyle: style,
      displayName: 'You',
    };
  }

  async function runGenerate() {
    const profile = buildProfile();
    setProfile(profile);
    setLogOpen(true);
    setLogProgress(0);
    const lines = [
      'Normalizing pantry units…',
      'Filtering 24 recipes by diet & equipment…',
      'Scoring pantry match / synergy / macros…',
      'Aggregating grocery list…',
      'Building batch timeline…',
    ];
    setLogLines([]);
    for (let i = 0; i < lines.length; i++) {
      await new Promise((r) => setTimeout(r, 280));
      setLogLines((prev) => [...prev, lines[i]]);
      setLogProgress(((i + 1) / lines.length) * 100);
    }
    const engineLog = generatePlan(profile);
    setLogLines((prev) => [...prev, ...engineLog.slice(0, 6), 'Done. Opening dashboard…']);
    await new Promise((r) => setTimeout(r, 500));
    router.push('/dashboard');
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
          <Link href="/" className="font-display font-semibold tracking-tight">
            PantryPilot
          </Link>
          <span className="font-mono text-xs tabular-nums text-zinc-500">Step {step} / 4</span>
        </div>
        <div className="mx-auto max-w-2xl px-4 pb-3">
          <div className="h-1 overflow-hidden rounded-full bg-zinc-100">
            <div
              className="h-full bg-emerald-800 transition-all duration-150"
              style={{ width: `${(step / 4) * 100}%` }}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-8">
        {step === 1 && (
          <section className="animate-fade-up">
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              Fridge & pantry audit
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              Add what you already own. Tag items expiring soon so the engine uses them first.
            </p>
            <Input
              className="mt-4"
              placeholder="Search ingredients…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {suggestions.length > 0 && (
              <ul className="mt-2 overflow-hidden rounded-lg border border-zinc-200 bg-white">
                {suggestions.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className="w-full px-3 py-2 text-left text-sm hover:bg-zinc-50"
                      onClick={() => {
                        addPantry(s.id);
                        setSearch('');
                      }}
                    >
                      {s.name}
                      <span className="ml-2 text-xs text-zinc-500">{s.aisle}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4">
              <MicroLabel>Quick add</MicroLabel>
              <div className="mt-2 flex flex-wrap gap-2">
                {quickAdd.map((i) => (
                  <button
                    key={i.id}
                    type="button"
                    onClick={() => addPantry(i.id)}
                    className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs text-zinc-700 hover:border-emerald-800"
                  >
                    {i.name}
                  </button>
                ))}
              </div>
            </div>
            <ul className="mt-6 space-y-2">
              {pantry.map((p) => {
                const name = INGREDIENTS.find((i) => i.id === p.ingredientId)?.name ?? p.ingredientId;
                return (
                  <li
                    key={p.ingredientId}
                    className="flex items-center justify-between rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm"
                  >
                    <div>
                      <div className="font-medium">{name}</div>
                      <div className="font-mono text-xs tabular-nums text-zinc-500">
                        {p.quantity}
                        {p.unit}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPantry((prev) =>
                          prev.map((x) =>
                            x.ingredientId === p.ingredientId
                              ? {
                                  ...x,
                                  expiresInDays: x.expiresInDays ? undefined : 2,
                                }
                              : x
                          )
                        )
                      }
                      className={
                        p.expiresInDays != null && p.expiresInDays <= 3
                          ? 'rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-800'
                          : 'rounded border border-zinc-200 px-2 py-1 text-[11px] text-zinc-600'
                      }
                    >
                      Expiring &lt; 3d
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {step === 2 && (
          <section className="animate-fade-up">
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              Biometrics & macros
            </h1>
            <div className="mt-4">
              <Segmented
                value={macroMode}
                onChange={setMacroMode}
                options={[
                  { value: 'auto', label: 'TDEE calculator' },
                  { value: 'manual', label: 'Manual entry' },
                ]}
              />
            </div>
            {macroMode === 'auto' ? (
              <div className="mt-6 space-y-4">
                <label className="block text-sm">
                  Weight (lbs)
                  <Input
                    type="number"
                    className="mt-1 font-mono tabular-nums"
                    value={weight}
                    onChange={(e) => setWeight(Number(e.target.value))}
                  />
                </label>
                <label className="block text-sm">
                  Activity multiplier
                  <Input
                    type="number"
                    step="0.1"
                    className="mt-1 font-mono tabular-nums"
                    value={activity}
                    onChange={(e) => setActivity(Number(e.target.value))}
                  />
                </label>
                <div>
                  <MicroLabel>Goal</MicroLabel>
                  <div className="mt-2">
                    <Segmented
                      value={goal}
                      onChange={setGoal}
                      options={[
                        { value: 'cut', label: 'Cut' },
                        { value: 'recomp', label: 'Recomp' },
                        { value: 'bulk', label: 'Bulk' },
                        { value: 'budget-saver', label: 'Budget' },
                      ]}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-2 gap-3">
                {(['calories', 'protein', 'carbs', 'fat'] as const).map((k) => (
                  <label key={k} className="block text-sm capitalize">
                    {k}
                    <Input
                      type="number"
                      className="mt-1 font-mono tabular-nums"
                      value={manual[k]}
                      onChange={(e) =>
                        setManual((m) => ({ ...m, [k]: Number(e.target.value) }))
                      }
                    />
                  </label>
                ))}
              </div>
            )}
            <div className="mt-6 rounded-xl border border-zinc-200 bg-white p-4">
              <MicroLabel>Daily targets</MicroLabel>
              <div className="mt-2 grid grid-cols-4 gap-2 text-center">
                {Object.entries(targets).map(([k, v]) => (
                  <div key={k}>
                    <div className="text-[11px] uppercase tracking-wider text-zinc-500">{k}</div>
                    <div className="font-mono text-lg tabular-nums">{v}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="animate-fade-up">
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              Kitchen constraints
            </h1>
            <div className="mt-6">
              <MicroLabel>Dietary</MicroLabel>
              <div className="mt-2 flex flex-wrap gap-2">
                {DIETS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() =>
                      setDiets((prev) =>
                        prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
                      )
                    }
                    className={
                      diets.includes(d)
                        ? 'rounded-lg border border-emerald-800 bg-emerald-800 px-3 py-1.5 text-xs text-white'
                        : 'rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs'
                    }
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-6">
              <MicroLabel>Disliked ingredients</MicroLabel>
              <div className="mt-2 flex flex-wrap gap-2">
                {INGREDIENTS.filter((i) => i.category === 'produce' || i.category === 'protein')
                  .slice(0, 12)
                  .map((i) => (
                    <button
                      key={i.id}
                      type="button"
                      onClick={() =>
                        setDisliked((prev) =>
                          prev.includes(i.id) ? prev.filter((x) => x !== i.id) : [...prev, i.id]
                        )
                      }
                      className={
                        disliked.includes(i.id)
                          ? 'rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-800'
                          : 'rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs'
                      }
                    >
                      {i.name}
                    </button>
                  ))}
              </div>
            </div>
            <div className="mt-6">
              <MicroLabel>Equipment</MicroLabel>
              <div className="mt-2 flex flex-wrap gap-2">
                {EQUIPMENT.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() =>
                      setEquipment((prev) =>
                        prev.includes(e) ? prev.filter((x) => x !== e) : [...prev, e]
                      )
                    }
                    className={
                      equipment.includes(e)
                        ? 'rounded-lg border border-emerald-800 bg-emerald-800 px-3 py-1.5 text-xs text-white'
                        : 'rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs'
                    }
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-6">
              <MicroLabel>Cooking style</MicroLabel>
              <div className="mt-2">
                <Segmented
                  value={style}
                  onChange={setStyle}
                  options={[
                    { value: 'variety', label: 'Maximum Variety' },
                    { value: 'strict-batch', label: 'Minimum Cooking / Batch Repeat' },
                  ]}
                />
              </div>
            </div>
          </section>
        )}

        {step === 4 && (
          <section className="animate-fade-up">
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              Schedule & budget
            </h1>
            <div className="mt-6 space-y-6">
              <div>
                <MicroLabel>Days to prep</MicroLabel>
                <div className="mt-2">
                  <Segmented
                    value={String(days) as '3' | '5' | '7'}
                    onChange={(v) => setDays(Number(v) as DaysToPrep)}
                    options={[
                      { value: '3', label: '3 days' },
                      { value: '5', label: '5 days' },
                      { value: '7', label: '7 days' },
                    ]}
                  />
                </div>
              </div>
              <div>
                <MicroLabel>Meals per day</MicroLabel>
                <div className="mt-2">
                  <Segmented
                    value={String(meals) as '2' | '3' | '4'}
                    onChange={(v) => setMeals(Number(v) as MealsPerDay)}
                    options={[
                      { value: '2', label: '2' },
                      { value: '3', label: '3' },
                      { value: '4', label: '4' },
                    ]}
                  />
                </div>
              </div>
              <label className="block text-sm text-zinc-600">
                Weekly grocery budget
                <span className="ml-2 font-mono tabular-nums text-zinc-900">${budget}</span>
                <input
                  type="range"
                  min={40}
                  max={250}
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  className="mt-2 w-full accent-emerald-800"
                />
              </label>
            </div>
          </section>
        )}

        <div className="mt-10 flex justify-between">
          <Button
            variant="secondary"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
          >
            Back
          </Button>
          {step < 4 ? (
            <Button onClick={() => setStep((s) => s + 1)}>Continue</Button>
          ) : (
            <Button onClick={runGenerate}>Generate Optimized Plan</Button>
          )}
        </div>
      </main>

      <ModalShell open={logOpen} onClose={() => {}}>
        <h2 className="font-display text-xl font-semibold tracking-tight">
          Running optimization engine
        </h2>
        <div className="mt-4 h-1 overflow-hidden rounded-full bg-zinc-100">
          <div
            className="h-full bg-emerald-800 transition-all duration-150"
            style={{ width: `${logProgress}%` }}
          />
        </div>
        <ul className="mt-4 space-y-1 font-mono text-xs tabular-nums text-zinc-600">
          {logLines.map((l, i) => (
            <li key={`${i}-${l}`}>{l}</li>
          ))}
        </ul>
      </ModalShell>
    </div>
  );
}
