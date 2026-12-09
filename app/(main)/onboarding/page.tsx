'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthGate } from '@/components/auth/AuthGate';
import { FoodSearchPicker } from '@/components/onboarding/FoodSearchPicker';
import { Button, Input, MicroLabel, ModalShell, Segmented } from '@/components/ui';
import { INGREDIENTS } from '@/data/ingredients';
import { registerIngredients } from '@/lib/catalog';
import { useApp } from '@/context/AppContext';
import type {
  CatalogFoodHit,
  CookingStyle,
  DaysToPrep,
  Goal,
  MealsPerDay,
  PantryItem,
  SpiceLevel,
  Unit,
  UserProfile,
} from '@/types';

const EQUIPMENT = ['Air Fryer', 'Instant Pot', 'Oven', 'Stovetop', 'Blender', 'Sheet Pan', 'Skillet'];
const CUISINES = [
  'American',
  'Mexican',
  'Italian',
  'Indian',
  'Chinese',
  'Japanese',
  'Thai',
  'Mediterranean',
  'Korean',
];
const DIETS = [
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
  { id: 'gluten-free', label: 'Gluten-free' },
  { id: 'dairy-free', label: 'Dairy-free' },
  { id: 'nut-free', label: 'Nut-free' },
  { id: 'high-protein', label: 'Higher protein' },
];

function calcDailyTargets(weightLbs: number, activity: number, goal: Goal) {
  const maintenance = weightLbs * 10 * activity;
  let calories = maintenance;
  if (goal === 'cut') calories = maintenance * 0.8;
  if (goal === 'bulk') calories = maintenance * 1.12;
  if (goal === 'budget-saver') calories = maintenance * 0.95;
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

function ensureCatalogIngredient(hit: CatalogFoodHit) {
  if (hit.ingredient) registerIngredients([hit.ingredient]);
}

function OnboardingFlow() {
  const router = useRouter();
  const { generatePlan, setProfile, session, signOut } = useApp();
  const [step, setStep] = useState(1);
  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [pantryNames, setPantryNames] = useState<Record<string, string>>({});
  const [macroMode, setMacroMode] = useState<'manual' | 'auto'>('auto');
  const [weight, setWeight] = useState(175);
  const [activity, setActivity] = useState(1.4);
  const [goal, setGoal] = useState<Goal>('recomp');
  const [manual, setManual] = useState({ calories: 2200, protein: 150, carbs: 220, fat: 70 });
  const [diets, setDiets] = useState<string[]>([]);
  const [disliked, setDisliked] = useState<string[]>([]);
  const [dislikeNames, setDislikeNames] = useState<Record<string, string>>({});
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [likedFoods, setLikedFoods] = useState<string[]>([]);
  const [weirdTaste, setWeirdTaste] = useState('');
  const [cuisines, setCuisines] = useState<string[]>(['American']);
  const [spiceLevel, setSpiceLevel] = useState<SpiceLevel>('medium');
  const [cookTimeCap, setCookTimeCap] = useState(45);
  const [equipment, setEquipment] = useState<string[]>(['Oven', 'Stovetop', 'Skillet']);
  const [style, setStyle] = useState<CookingStyle>('variety');
  const [days, setDays] = useState<DaysToPrep>(5);
  const [meals, setMeals] = useState<MealsPerDay>(3);
  const [budget, setBudget] = useState(95);
  const [logOpen, setLogOpen] = useState(false);
  const [logLines, setLogLines] = useState<string[]>([]);
  const [logProgress, setLogProgress] = useState(0);

  const targets = useMemo(
    () => (macroMode === 'auto' ? calcDailyTargets(weight, activity, goal) : manual),
    [macroMode, weight, activity, goal, manual]
  );

  const quickAdd = INGREDIENTS.filter((i) =>
    ['protein', 'produce', 'grain'].includes(i.category)
  ).slice(0, 24);

  const dislikeQuick = INGREDIENTS.filter(
    (i) => i.category === 'produce' || i.category === 'protein'
  ).slice(0, 16);

  const likeQuick = INGREDIENTS.filter((i) =>
    ['protein', 'produce', 'grain', 'dairy'].includes(i.category)
  ).slice(0, 16);

  function addPantryFromHit(hit: CatalogFoodHit) {
    ensureCatalogIngredient(hit);
    const local = INGREDIENTS.find((i) => i.id === hit.id);
    const unit = (local?.defaultUnit || hit.ingredient?.defaultUnit || 'g') as Unit;
    const quantity = unit === 'unit' ? 2 : 200;
    setPantryNames((prev) => ({ ...prev, [hit.id]: hit.name }));
    setPantry((prev) => {
      if (prev.some((p) => p.ingredientId === hit.id)) return prev;
      return [
        ...prev,
        {
          ingredientId: hit.id,
          quantity,
          unit,
        },
      ];
    });
  }

  function toggleDislike(hit: CatalogFoodHit) {
    ensureCatalogIngredient(hit);
    setDislikeNames((prev) => ({ ...prev, [hit.id]: hit.name }));
    setDisliked((prev) =>
      prev.includes(hit.id) ? prev.filter((x) => x !== hit.id) : [...prev, hit.id]
    );
  }

  function toggleLike(hit: CatalogFoodHit) {
    ensureCatalogIngredient(hit);
    setLikedIds((prev) =>
      prev.includes(hit.id) ? prev.filter((x) => x !== hit.id) : [...prev, hit.id]
    );
    setLikedFoods((prev) => {
      const name = hit.name.toLowerCase();
      if (prev.includes(name)) return prev.filter((x) => x !== name);
      return [...prev, name];
    });
  }

  function buildProfile(): UserProfile {
    const weird = weirdTaste
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      goal,
      dailyTargets: targets,
      daysToPrep: days,
      mealsPerDay: meals,
      dietaryRestrictions: diets,
      dislikedIngredientIds: disliked,
      likedIngredientIds: likedIds,
      likedFoods: Array.from(new Set([...likedFoods, ...weird])),
      cuisinePreferences: cuisines,
      spiceLevel,
      cookTimeCapMins: cookTimeCap,
      availableEquipment: equipment,
      weeklyBudgetUSD: budget,
      pantryInventory: pantry,
      cookingStyle: style,
      displayName: session?.name || 'You',
    };
  }

  async function runGenerate() {
    const profile = buildProfile();
    setProfile(profile);
    setLogOpen(true);
    setLogProgress(0);
    const lines = [
      'Checking pantry against the local food catalog…',
      'Pulling optional free recipes (TheMealDB) — no API keys needed…',
      'Filtering by diet, cook-time, cuisine, and spice…',
      'Scoring pantry match, leftovers, and macros…',
      'Building grocery list + batch-prep timeline…',
    ];
    setLogLines([]);
    for (let i = 0; i < lines.length; i++) {
      await new Promise((r) => setTimeout(r, 220));
      setLogLines((prev) => [...prev, lines[i]]);
      setLogProgress(((i + 1) / lines.length) * 80);
    }
    const engineLog = await generatePlan(profile);
    setLogProgress(100);
    setLogLines((prev) => [...prev, ...engineLog.slice(0, 8), 'Done. Opening your plan…']);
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
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs tabular-nums text-zinc-500">Step {step} / 4</span>
            <button
              type="button"
              onClick={() => {
                void signOut().then(() => router.push('/signin'));
              }}
              className="text-xs text-zinc-500 hover:text-zinc-900"
            >
              Sign out
            </button>
          </div>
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
              What&apos;s already in your fridge?
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              Search the built-in catalog (200+ foods) or Open Food Facts — no API keys required.
              Mark anything that will spoil soon so we use it first.
            </p>
            <div className="mt-4">
              <FoodSearchPicker
                mode="pantry"
                label="Search & add"
                selectedIds={pantry.map((p) => p.ingredientId)}
                onToggle={addPantryFromHit}
                quickPicks={quickAdd}
              />
            </div>
            <ul className="mt-6 space-y-2">
              {pantry.map((p) => {
                const name =
                  pantryNames[p.ingredientId] ||
                  INGREDIENTS.find((i) => i.id === p.ingredientId)?.name ||
                  p.ingredientId;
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
              Daily food targets
            </h1>
            <div className="mt-4">
              <Segmented
                value={macroMode}
                onChange={setMacroMode}
                options={[
                  { value: 'auto', label: 'Quick estimate' },
                  { value: 'manual', label: 'Enter myself' },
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
                {(
                  [
                    ['calories', 'Calories'],
                    ['protein', 'Protein (g)'],
                    ['carbs', 'Carbs (g)'],
                    ['fat', 'Fat (g)'],
                  ] as const
                ).map(([k, label]) => (
                  <label key={k} className="block text-sm">
                    {label}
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
                {(
                  [
                    ['calories', 'Calories'],
                    ['protein', 'Protein'],
                    ['carbs', 'Carbs'],
                    ['fat', 'Fat'],
                  ] as const
                ).map(([k, label]) => (
                  <div key={k}>
                    <div className="text-[11px] uppercase tracking-wider text-zinc-500">{label}</div>
                    <div className="font-mono text-lg tabular-nums">{targets[k]}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="animate-fade-up">
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              How you like to cook
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              Diet, tastes, cuisine, spice, cook-time, and tools. Dislike/like pickers search the
              full catalog.
            </p>
            <div className="mt-6">
              <MicroLabel>Diet preferences</MicroLabel>
              <div className="mt-2 flex flex-wrap gap-2">
                {DIETS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() =>
                      setDiets((prev) =>
                        prev.includes(d.id) ? prev.filter((x) => x !== d.id) : [...prev, d.id]
                      )
                    }
                    className={
                      diets.includes(d.id)
                        ? 'rounded-lg border border-emerald-800 bg-emerald-800 px-3 py-1.5 text-xs text-white'
                        : 'rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs'
                    }
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6">
              <FoodSearchPicker
                mode="dislike"
                label="Foods you'd rather skip"
                hint="Search local catalog or Open Food Facts."
                selectedIds={disliked}
                onToggle={toggleDislike}
                quickPicks={dislikeQuick}
              />
              {disliked.length > 0 && (
                <p className="mt-2 text-xs text-zinc-500">
                  Skipping:{' '}
                  {disliked.map((id) => dislikeNames[id] || id).join(', ')}
                </p>
              )}
            </div>

            <div className="mt-6">
              <FoodSearchPicker
                mode="like"
                label="Foods you like"
                hint="Boost recipes that use these."
                selectedIds={likedIds}
                onToggle={toggleLike}
                quickPicks={likeQuick}
              />
              <label className="mt-3 block text-sm text-zinc-600">
                Weird tastes / free-text likes (comma-separated)
                <Input
                  className="mt-1"
                  placeholder="e.g. anchovies, lots of cilantro, bitter greens"
                  value={weirdTaste}
                  onChange={(e) => setWeirdTaste(e.target.value)}
                />
              </label>
            </div>

            <div className="mt-6">
              <MicroLabel>Cuisine tags</MicroLabel>
              <div className="mt-2 flex flex-wrap gap-2">
                {CUISINES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() =>
                      setCuisines((prev) =>
                        prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
                      )
                    }
                    className={
                      cuisines.includes(c)
                        ? 'rounded-lg border border-emerald-800 bg-emerald-800 px-3 py-1.5 text-xs text-white'
                        : 'rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs'
                    }
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6">
              <MicroLabel>Spice level</MicroLabel>
              <div className="mt-2">
                <Segmented
                  value={spiceLevel}
                  onChange={setSpiceLevel}
                  options={[
                    { value: 'mild', label: 'Mild' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'hot', label: 'Hot' },
                  ]}
                />
              </div>
            </div>

            <label className="mt-6 block text-sm text-zinc-600">
              Cook-time cap (prep + cook)
              <span className="ml-2 font-mono tabular-nums text-zinc-900">
                {cookTimeCap === 0 ? 'No cap' : `${cookTimeCap} min`}
              </span>
              <input
                type="range"
                min={0}
                max={90}
                step={5}
                value={cookTimeCap}
                onChange={(e) => setCookTimeCap(Number(e.target.value))}
                className="mt-2 w-full accent-emerald-800"
              />
            </label>

            <div className="mt-6">
              <MicroLabel>Kitchen tools you have</MicroLabel>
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
                    { value: 'variety', label: 'More variety' },
                    { value: 'strict-batch', label: 'Cook once / eat many' },
                  ]}
                />
              </div>
            </div>
          </section>
        )}

        {step === 4 && (
          <section className="animate-fade-up">
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              Schedule & weekly grocery budget
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              How many days and meals should we plan, and what&apos;s your grocery budget?
            </p>
            <div className="mt-6 space-y-6">
              <div>
                <MicroLabel>Days to cover</MicroLabel>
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
                  max={500}
                  step={5}
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  className="mt-2 w-full accent-emerald-800"
                />
                <div className="mt-1 flex justify-between font-mono text-[10px] text-zinc-400">
                  <span>$40</span>
                  <span>$500+</span>
                </div>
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
            <Button onClick={() => void runGenerate()}>Build my meal plan</Button>
          )}
        </div>
      </main>

      <ModalShell open={logOpen} onClose={() => {}}>
        <h2 className="font-display text-xl font-semibold tracking-tight">Building your plan</h2>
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

export default function OnboardingPage() {
  return (
    <AuthGate require="onboarding">
      <OnboardingFlow />
    </AuthGate>
  );
}
