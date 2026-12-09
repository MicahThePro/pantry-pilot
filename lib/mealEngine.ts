import { getIngredient } from '@/data/ingredients';
import { getRecipe } from '@/data/recipes';
import { listAllRecipes, registerRecipes, resolveIngredient } from '@/lib/catalog';
import { ensureRecipeMacros, sanitizeProfileTargets } from '@/lib/nutrition';
import {
  estimatePriceUSD,
  formatAmount,
  gramsToLbs,
  normalizeToIngredientDefault,
  toBaseGrams,
} from '@/lib/unitConverter';
import type {
  BatchPrepStep,
  ConsolidatedGroceryItem,
  DayPlan,
  MealEngineResult,
  MealSlot,
  MealType,
  PantryItem,
  Recipe,
  ScoredRecipe,
  UserProfile,
} from '@/types';

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export interface GenerateMealPlanOptions {
  /** Override / expand the recipe corpus (local + optional free remotes). */
  recipes?: Recipe[];
}

function recipePool(profile: UserProfile, options?: GenerateMealPlanOptions): Recipe[] {
  const raw = options?.recipes?.length ? options.recipes : listAllRecipes(profile);
  // Guarantee AI / generative recipes never enter scoring / UI with 0 kcal / 0g P/F.
  const fixed = raw.map((r) => ensureRecipeMacros(r));
  registerRecipes(fixed);
  return fixed;
}

function totalCookMins(recipe: Recipe): number {
  return (recipe.prepTimeMins || 0) + (recipe.cookTimeMins || 0);
}

function spicePenalty(recipe: Recipe, profile: UserProfile): number {
  const level = profile.spiceLevel ?? 'medium';
  const blob = `${recipe.title} ${recipe.description} ${recipe.cuisine}`.toLowerCase();
  const hot = /spicy|chili|chilli|habanero|gochujang|cayenne|hot sauce|jalapeño|jalapeno|harissa|szechuan|sichuan/.test(
    blob
  );
  const mild = /mild|gentle|lemon|herb|yogurt|steam/.test(blob);
  if (level === 'mild' && hot) return -18;
  if (level === 'hot' && mild && !hot) return -4;
  if (level === 'hot' && hot) return 8;
  return 0;
}

function preferenceBonus(recipe: Recipe, profile: UserProfile): number {
  let bonus = 0;
  const cuisines = profile.cuisinePreferences ?? [];
  if (cuisines.length) {
    const hit = cuisines.some((c) => recipe.cuisine.toLowerCase().includes(c.toLowerCase()));
    bonus += hit ? 12 : -4;
  }
  const likedIds = new Set(profile.likedIngredientIds ?? []);
  const likedFoods = (profile.likedFoods ?? []).map((s) => s.toLowerCase());
  for (const ref of recipe.ingredients) {
    if (likedIds.has(ref.ingredientId)) bonus += 4;
  }
  const title = `${recipe.title} ${recipe.description}`.toLowerCase();
  for (const food of likedFoods) {
    if (food && title.includes(food)) bonus += 5;
  }
  if (profile.cookTimeCapMins && profile.cookTimeCapMins > 0) {
    if (totalCookMins(recipe) > profile.cookTimeCapMins) return -1000;
  }
  return bonus + spicePenalty(recipe, profile);
}

function mealTypesForDay(mealsPerDay: number): MealType[] {
  if (mealsPerDay === 2) return ['lunch', 'dinner'];
  if (mealsPerDay === 3) return ['breakfast', 'lunch', 'dinner'];
  return ['breakfast', 'lunch', 'dinner', 'snack'];
}

function recipeUsesDisliked(recipe: Recipe, disliked: string[]): boolean {
  return recipe.ingredients.some((i) => disliked.includes(i.ingredientId));
}

function recipeMatchesDiet(recipe: Recipe, restrictions: string[]): boolean {
  if (!restrictions.length) return true;
  const tags = new Set(recipe.dietaryTags.map((t) => t.toLowerCase()));
  for (const r of restrictions) {
    const key = r.toLowerCase().replace(/\s+/g, '-');
    if (key === 'vegetarian' && !tags.has('vegetarian') && !tags.has('vegan')) return false;
    if (key === 'vegan' && !tags.has('vegan')) return false;
    if (key === 'gluten-free' && !tags.has('gluten-free')) return false;
    if (key === 'dairy-free' && !tags.has('dairy-free')) return false;
    if (key === 'nut-free' && !tags.has('nut-free') === false && recipe.ingredients.some((i) => ['almonds', 'peanut-butter'].includes(i.ingredientId))) return false;
    if (key === 'high-protein' && !tags.has('high-protein')) return false;
  }
  return true;
}

function equipmentOk(recipe: Recipe, available: string[]): boolean {
  if (!available.length) return true;
  const avail = new Set(available.map((e) => e.toLowerCase()));
  // No-Cook always ok; Oven/Stovetop often implied
  const soft = new Set(['no-cook', 'skillet', 'stovetop', 'oven', 'sheet pan', 'grill']);
  return recipe.equipment.every((eq) => {
    const e = eq.toLowerCase();
    if (soft.has(e) && (avail.has('oven') || avail.has('stovetop') || avail.has(e) || avail.size === 0)) return true;
    return avail.has(e) || soft.has(e);
  });
}

function pantryMatchScore(recipe: Recipe, pantry: PantryItem[]): { score: number; usesExpiring: boolean } {
  if (!pantry.length) return { score: 40, usesExpiring: false }; // neutral mid when empty
  let matched = 0;
  let urgency = 0;
  let usesExpiring = false;
  for (const ref of recipe.ingredients) {
    const p = pantry.find((x) => x.ingredientId === ref.ingredientId);
    if (p && p.quantity > 0) {
      matched += 1;
      if (p.expiresInDays != null && p.expiresInDays <= 3) {
        urgency += 1;
        usesExpiring = true;
      }
    }
  }
  const ratio = matched / recipe.ingredients.length;
  const score = Math.min(100, ratio * 80 + urgency * 10);
  return { score, usesExpiring };
}

function synergyScore(
  recipe: Recipe,
  selectedIngredientIds: Set<string>,
  pantry: PantryItem[]
): number {
  if (selectedIngredientIds.size === 0) return 50;
  let overlap = 0;
  let perishableOverlap = 0;
  for (const ref of recipe.ingredients) {
    if (selectedIngredientIds.has(ref.ingredientId)) {
      overlap += 1;
      const ing = resolveIngredient(ref.ingredientId);
      const pantryItem = pantry.find((p) => p.ingredientId === ref.ingredientId);
      if ((ing && ing.perishability >= 7) || (pantryItem?.expiresInDays != null && pantryItem.expiresInDays <= 5)) {
        perishableOverlap += 1;
      }
    }
  }
  return Math.min(100, overlap * 12 + perishableOverlap * 18);
}

function macroBudgetFit(recipe: Recipe, profile: UserProfile, mealsPerDay: number): number {
  const meals = Math.max(1, mealsPerDay || 3);
  const calTarget = Math.max(1, profile.dailyTargets.calories / meals);
  const proteinTarget = Math.max(1, profile.dailyTargets.protein / meals);
  const calDelta = Math.abs(recipe.macrosPerServing.calories - calTarget) / calTarget;
  const proteinDelta = Math.abs(recipe.macrosPerServing.protein - proteinTarget) / proteinTarget;
  let score = 100 - calDelta * 50 - proteinDelta * 40;

  const cost = recipe.ingredients.reduce(
    (sum, ref) => sum + estimatePriceUSD(ref.amount, ref.unit, ref.ingredientId) / recipe.servingsPerBatch,
    0
  );
  const mealBudget = profile.weeklyBudgetUSD / (profile.daysToPrep * mealsPerDay);
  if (cost > mealBudget * 1.4) score -= 25;
  else if (cost > mealBudget) score -= 10;
  else score += 5;

  if (profile.goal === 'cut' && recipe.macrosPerServing.calories > calTarget * 1.15) score -= 15;
  if (profile.goal === 'bulk' && recipe.macrosPerServing.protein < proteinTarget * 0.8) score -= 10;
  if (profile.goal === 'budget-saver' && cost > mealBudget) score -= 20;

  return Math.max(0, Math.min(100, score));
}

export function scoreRecipes(
  profile: UserProfile,
  selectedIngredientIds: Set<string> = new Set(),
  mealType?: MealType,
  recipes?: Recipe[]
): ScoredRecipe[] {
  const mealsPerDay = profile.mealsPerDay;
  // Prefer explicit pool (AI / generative). Otherwise catalog extras + local.
  const corpus = recipes?.length ? recipes : listAllRecipes(profile);
  return corpus
    .filter((recipe) => {
      if (mealType && recipe.mealType !== mealType) {
        // allow snack as dinner alternative when mealsPerDay includes snack only for snack slots
        if (!(mealType === 'dinner' && recipe.mealType === 'snack')) return false;
      }
      if (recipeUsesDisliked(recipe, profile.dislikedIngredientIds)) return false;
      if (!recipeMatchesDiet(recipe, profile.dietaryRestrictions)) return false;
      if (!equipmentOk(recipe, profile.availableEquipment)) return false;
      if (profile.cookTimeCapMins && profile.cookTimeCapMins > 0 && totalCookMins(recipe) > profile.cookTimeCapMins) {
        return false;
      }
      return true;
    })
    .map((recipe) => {
      const pantry = pantryMatchScore(recipe, profile.pantryInventory);
      const synergy = synergyScore(recipe, selectedIngredientIds, profile.pantryInventory);
      const macro = macroBudgetFit(recipe, profile, mealsPerDay);
      const pref = preferenceBonus(recipe, profile);
      const score = pantry.score * 0.35 + synergy * 0.25 + macro * 0.25 + Math.max(-20, Math.min(20, pref)) * 0.15;
      const reasons: string[] = [];
      if (pantry.usesExpiring) reasons.push('Uses expiring pantry item');
      if (pantry.score > 60) reasons.push('Strong pantry match');
      if (synergy > 60) reasons.push('Shares ingredients with plan');
      if (macro > 70) reasons.push('Fits macros & budget');
      if (pref >= 8) reasons.push('Matches cuisine / likes');
      return {
        recipe,
        score,
        pantryMatch: pantry.score,
        synergy,
        macroBudgetFit: macro,
        reasons,
      };
    })
    .sort((a, b) => b.score - a.score);
}

function pickBest(
  scored: ScoredRecipe[],
  usedIds: Set<string>,
  allowRepeat: boolean
): ScoredRecipe | null {
  for (const s of scored) {
    if (allowRepeat || !usedIds.has(s.recipe.id)) return s;
  }
  return scored[0] ?? null;
}

export function generateMealPlan(
  profile: UserProfile,
  options?: GenerateMealPlanOptions
): MealEngineResult {
  const log: string[] = [];
  profile = sanitizeProfileTargets(profile);
  const corpus = recipePool(profile, options);
  log.push(
    `Daily targets: ${profile.dailyTargets.calories} kcal / ${profile.dailyTargets.protein}g P / ${profile.dailyTargets.carbs}g C / ${profile.dailyTargets.fat}g F`
  );
  log.push(
    `Filtering ${corpus.length} recipes by diet, dislikes, equipment, cook-time, and preferences…`
  );
  const mealTypes = mealTypesForDay(profile.mealsPerDay);
  const days = profile.daysToPrep;
  const dayPlans: DayPlan[] = [];
  const usedRecipeIds = new Set<string>();
  const selectedIngredientIds = new Set<string>();
  const strict = profile.cookingStyle === 'strict-batch';

  // Pre-select batch cores for strict mode
  const batchCores: Partial<Record<MealType, string>> = {};
  if (strict) {
    log.push('Strict-batch mode: selecting 2–3 core recipes to repeat…');
    for (const mt of ['breakfast', 'lunch', 'dinner'] as MealType[]) {
      if (!mealTypes.includes(mt)) continue;
      const scored = scoreRecipes(profile, selectedIngredientIds, mt, corpus);
      const best = scored[0];
      if (best) {
        batchCores[mt] = best.recipe.id;
        best.recipe.ingredients.forEach((i) => selectedIngredientIds.add(i.ingredientId));
        log.push(`  Core ${mt}: ${best.recipe.title} (score ${best.score.toFixed(1)})`);
      }
    }
  }

  log.push('Scoring candidates with pantry, synergy, macros/budget, and taste preferences…');

  for (let d = 0; d < days; d++) {
    const meals: MealSlot[] = [];
    for (const mt of mealTypes) {
      let recipeId: string;
      let usesExpiring = false;
      if (strict && batchCores[mt]) {
        recipeId = batchCores[mt]!;
        const { usesExpiring: ue } = pantryMatchScore(getRecipe(recipeId), profile.pantryInventory);
        usesExpiring = ue;
      } else {
        const scored = scoreRecipes(profile, selectedIngredientIds, mt, corpus);
        // For variety: prefer unused; allow snack pool for snack slots
        const pool =
          mt === 'snack'
            ? scoreRecipes(profile, selectedIngredientIds, 'snack', corpus).concat(
                scoreRecipes(profile, selectedIngredientIds, 'breakfast', corpus).slice(0, 3)
              )
            : scored;
        const pick = pickBest(pool, usedRecipeIds, false) ?? pickBest(scored, usedRecipeIds, true);
        if (!pick) {
          log.push(`  WARN: no recipe for day ${d + 1} ${mt}`);
          continue;
        }
        recipeId = pick.recipe.id;
        usesExpiring = pick.reasons.includes('Uses expiring pantry item');
        usedRecipeIds.add(recipeId);
        pick.recipe.ingredients.forEach((i) => selectedIngredientIds.add(i.ingredientId));
        log.push(
          `  Day ${d + 1} ${mt}: ${pick.recipe.title} → ${pick.score.toFixed(1)} (P${pick.pantryMatch.toFixed(0)}/S${pick.synergy.toFixed(0)}/M${pick.macroBudgetFit.toFixed(0)})`
        );
      }
      meals.push({
        id: `d${d}-${mt}`,
        dayIndex: d,
        mealType: mt,
        recipeId,
        servings: Math.max(1, profile.householdSize ?? 1),
        usesExpiring,
      });
    }
    dayPlans.push({
      dayIndex: d,
      label: DAY_LABELS[d] ?? `Day ${d + 1}`,
      meals,
    });
  }

  log.push('Aggregating grocery list and subtracting pantry inventory…');
  const grocery = aggregateGrocery(dayPlans, profile.pantryInventory);
  log.push(`  ${grocery.filter((g) => g.netToBuy > 0.01).length} items to buy; pantry credits applied.`);

  log.push('Building Sunday batch-prep timeline…');
  const batchSteps = generateBatchTimeline(dayPlans);
  log.push(`  ${batchSteps.length} prep steps across 3 phases.`);

  const weeklyMacros = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  let weeklyCostUSD = 0;
  for (const day of dayPlans) {
    for (const meal of day.meals) {
      const r = getRecipe(meal.recipeId);
      weeklyMacros.calories += r.macrosPerServing.calories * meal.servings;
      weeklyMacros.protein += r.macrosPerServing.protein * meal.servings;
      weeklyMacros.carbs += r.macrosPerServing.carbs * meal.servings;
      weeklyMacros.fat += r.macrosPerServing.fat * meal.servings;
      weeklyMacros.fiber += r.macrosPerServing.fiber * meal.servings;
    }
  }
  weeklyCostUSD = grocery.reduce((s, g) => s + (g.netToBuy > 0 ? g.estimatedPriceUSD : 0), 0);

  const totalNeeded = grocery.reduce((s, g) => s + g.totalNeeded, 0);
  const owned = grocery.reduce((s, g) => s + Math.min(g.pantryOwned, g.totalNeeded), 0);
  const wasteEfficiencyPct = totalNeeded > 0 ? Math.round((owned / totalNeeded) * 1000) / 10 : 100;

  log.push('Plan generation complete.');

  return {
    dayPlans,
    grocery,
    batchSteps,
    weeklyMacros,
    weeklyCostUSD,
    wasteEfficiencyPct,
    calculationLog: log,
  };
}

export function aggregateGrocery(
  dayPlans: DayPlan[],
  pantry: PantryItem[]
): ConsolidatedGroceryItem[] {
  type Acc = {
    ingredientId: string;
    grams: number;
    attributions: Set<string>;
  };
  const map = new Map<string, Acc>();

  for (const day of dayPlans) {
    for (const meal of day.meals) {
      const recipe = getRecipe(meal.recipeId);
      const scale = meal.servings / recipe.servingsPerBatch;
      for (const ref of recipe.ingredients) {
        const ing = getIngredient(ref.ingredientId);
        const grams = toBaseGrams(ref.amount * scale, ref.unit, ing);
        const existing = map.get(ref.ingredientId) ?? {
          ingredientId: ref.ingredientId,
          grams: 0,
          attributions: new Set<string>(),
        };
        existing.grams += grams;
        existing.attributions.add(`${day.label} ${capitalize(meal.mealType)}`);
        map.set(ref.ingredientId, existing);
      }
    }
  }

  const items: ConsolidatedGroceryItem[] = [];
  for (const acc of map.values()) {
    const ing = getIngredient(acc.ingredientId);
    const totalNeeded = fromDefaultAmount(acc.grams, ing);
    const pantryItem = pantry.find((p) => p.ingredientId === acc.ingredientId);
    let pantryOwned = 0;
    if (pantryItem) {
      pantryOwned = normalizeToIngredientDefault(
        pantryItem.quantity,
        pantryItem.unit,
        acc.ingredientId
      ).amount;
    }
    const netToBuy = Math.max(0, totalNeeded - pantryOwned);
    const unit = ing.defaultUnit;
    const estimatedPriceUSD =
      Math.round(netToBuy * ing.avgPricePerUnitUSD * 100) / 100;
    const moneySavedUSD =
      Math.round(Math.min(pantryOwned, totalNeeded) * ing.avgPricePerUnitUSD * 100) / 100;

    // Partial package risk heuristics
    let isPartialPackageRisk = false;
    let packageHint: string | undefined;
    if (
      acc.ingredientId.includes('canned') ||
      ['black-beans-canned', 'chickpeas-canned', 'tuna-canned', 'coconut-milk'].includes(
        acc.ingredientId
      )
    ) {
      const canSize = 400;
      const remainder = totalNeeded % canSize;
      if (remainder > 0 && remainder < canSize * 0.85) {
        isPartialPackageRisk = true;
        packageHint = `Uses ~${Math.round((remainder / canSize) * 100)}% of a standard can — pair another recipe or freeze leftovers.`;
      }
    }

    items.push({
      ingredientId: acc.ingredientId,
      name: ing.name,
      aisle: ing.aisle,
      totalNeeded,
      pantryOwned,
      netToBuy,
      unit,
      displayAmount: formatAmount(netToBuy > 0 ? netToBuy : totalNeeded, unit, acc.ingredientId),
      estimatedPriceUSD,
      moneySavedUSD,
      recipeAttributions: Array.from(acc.attributions),
      isPartialPackageRisk,
      packageHint,
    });
  }

  return items.sort((a, b) => a.aisle.localeCompare(b.aisle) || a.name.localeCompare(b.name));
}

function fromDefaultAmount(grams: number, ing: ReturnType<typeof getIngredient>): number {
  return normalizeToIngredientDefault(grams, 'g', ing.id).amount;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function generateBatchTimeline(dayPlans: DayPlan[]): BatchPrepStep[] {
  const uniqueRecipes = new Map<string, Recipe>();
  for (const day of dayPlans) {
    for (const meal of day.meals) {
      uniqueRecipes.set(meal.recipeId, getRecipe(meal.recipeId));
    }
  }
  const recipes = Array.from(uniqueRecipes.values());
  const steps: BatchPrepStep[] = [];
  let n = 0;

  // Phase 1: aggregate chops
  const chopNeeds = new Map<string, { name: string; notes: Set<string>; recipeIds: Set<string> }>();
  for (const r of recipes) {
    for (const ref of r.ingredients) {
      const ing = resolveIngredient(ref.ingredientId);
      if (!ing || (ing.category !== 'produce' && ing.category !== 'protein')) continue;
      if (!ref.prepNote && ing.category === 'protein') continue;
      const key = ref.ingredientId;
      const entry = chopNeeds.get(key) ?? {
        name: ing.name,
        notes: new Set<string>(),
        recipeIds: new Set<string>(),
      };
      if (ref.prepNote) entry.notes.add(ref.prepNote);
      entry.recipeIds.add(r.id);
      chopNeeds.set(key, entry);
    }
  }
  for (const [id, entry] of chopNeeds) {
    if (entry.recipeIds.size === 0) continue;
    const note = entry.notes.size ? ` (${Array.from(entry.notes).join(', ')})` : '';
    steps.push({
      id: `p1-${n++}`,
      phase: 1,
      phaseLabel: 'Cold Prep & Chopping',
      text: `Prep ${entry.name}${note} across ${entry.recipeIds.size} recipe${entry.recipeIds.size > 1 ? 's' : ''}.`,
      recipeIds: Array.from(entry.recipeIds),
      ingredientIds: [id],
    });
  }
  if (steps.filter((s) => s.phase === 1).length === 0) {
    steps.push({
      id: `p1-${n++}`,
      phase: 1,
      phaseLabel: 'Cold Prep & Chopping',
      text: 'Wash produce and portion proteins for the week.',
      recipeIds: recipes.map((r) => r.id),
    });
  }

  // Phase 2: oven / grains / parallel
  for (const r of recipes) {
    const ovenish = r.equipment.some((e) =>
      ['Oven', 'Sheet Pan', 'Air Fryer', 'Instant Pot'].includes(e)
    );
    const grain = r.ingredients.some((i) =>
      ['rice-brown', 'rice-jasmine', 'quinoa', 'couscous', 'oats', 'pasta-whole-wheat'].includes(i.ingredientId)
    );
    if (ovenish || grain) {
      const timed = r.instructions.find((i) => i.timerMins && i.isBatchable);
      steps.push({
        id: `p2-${n++}`,
        phase: 2,
        phaseLabel: 'Oven / Sheet Pan / Grains',
        text: `${r.title}: ${ovenish ? 'Start oven/appliance cook' : 'Cook grains'}${timed ? ` (${timed.timerMins} min)` : ''}.`,
        timerMins: timed?.timerMins,
        recipeIds: [r.id],
      });
    }
  }

  // Phase 3: stovetop & assembly
  for (const r of recipes) {
    const assembly = r.instructions.filter((i) => i.isBatchable);
    const last = assembly[assembly.length - 1] ?? r.instructions[r.instructions.length - 1];
    steps.push({
      id: `p3-${n++}`,
      phase: 3,
      phaseLabel: 'Stovetop & Assembly',
      text: `${r.title}: ${last?.text ?? 'Portion into containers and label.'}`,
      timerMins: last?.timerMins,
      recipeIds: [r.id],
    });
  }

  return steps;
}

export function rankSwapAlternatives(
  profile: UserProfile,
  currentSlot: MealSlot,
  dayPlans: DayPlan[]
): ScoredRecipe[] {
  const selected = new Set<string>();
  for (const day of dayPlans) {
    for (const meal of day.meals) {
      if (meal.id === currentSlot.id) continue;
      getRecipe(meal.recipeId).ingredients.forEach((i) => selected.add(i.ingredientId));
    }
  }
  return scoreRecipes(profile, selected, currentSlot.mealType, listAllRecipes(profile)).filter(
    (s) => s.recipe.id !== currentSlot.recipeId
  );
}

export function estimateWastePreventedLbs(grocery: ConsolidatedGroceryItem[]): number {
  // Approximate: pantry-matched perishable grams that would otherwise spoil
  let grams = 0;
  for (const g of grocery) {
    const ing = resolveIngredient(g.ingredientId);
    if (!ing || ing.perishability < 6) continue;
    const matched = Math.min(g.pantryOwned, g.totalNeeded);
    const asGrams = toBaseGrams(matched, g.unit, ing);
    grams += asGrams;
  }
  return Math.round(gramsToLbs(grams) * 10) / 10;
}

export function recipeCostPerServing(recipe: Recipe): number {
  const total = recipe.ingredients.reduce(
    (sum, ref) => sum + estimatePriceUSD(ref.amount, ref.unit, ref.ingredientId),
    0
  );
  return Math.round((total / recipe.servingsPerBatch) * 100) / 100;
}
