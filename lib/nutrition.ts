/**
 * Approximate per-100g macros for catalog ingredients + helpers to compute
 * recipe macros and sanitize daily targets. Used by generative planner,
 * Workers AI normalize path, and meal engine scoring.
 */

import { toBaseGrams } from '@/lib/unitConverter';
import type {
  Goal,
  Ingredient,
  IngredientRef,
  Recipe,
  UserProfile,
} from '@/types';

export type MacroSet = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

/** Per 100 g edible portion (approximate USDA-style values). */
const PER_100G: Record<string, MacroSet> = {
  'chicken-breast': { calories: 165, protein: 31, carbs: 0, fat: 3.6, fiber: 0 },
  'chicken-thigh': { calories: 209, protein: 26, carbs: 0, fat: 10.9, fiber: 0 },
  'ground-turkey': { calories: 170, protein: 29, carbs: 0, fat: 6, fiber: 0 },
  'ground-beef': { calories: 200, protein: 26, carbs: 0, fat: 10, fiber: 0 },
  'salmon-fillet': { calories: 208, protein: 20, carbs: 0, fat: 13, fiber: 0 },
  shrimp: { calories: 99, protein: 24, carbs: 0.2, fat: 0.3, fiber: 0 },
  eggs: { calories: 143, protein: 13, carbs: 0.7, fat: 9.5, fiber: 0 },
  'egg-whites': { calories: 52, protein: 11, carbs: 0.7, fat: 0.2, fiber: 0 },
  'tofu-firm': { calories: 144, protein: 17, carbs: 3, fat: 9, fiber: 2 },
  tempeh: { calories: 192, protein: 20, carbs: 8, fat: 11, fiber: 0 },
  'chickpeas-canned': { calories: 164, protein: 8.9, carbs: 27, fat: 2.6, fiber: 8 },
  'black-beans-canned': { calories: 132, protein: 8.9, carbs: 24, fat: 0.5, fiber: 8 },
  'lentils-dry': { calories: 352, protein: 25, carbs: 63, fat: 1.1, fiber: 11 },
  'greek-yogurt': { calories: 59, protein: 10, carbs: 3.6, fat: 0.4, fiber: 0 },
  'cottage-cheese': { calories: 98, protein: 11, carbs: 3.4, fat: 4.3, fiber: 0 },
  'protein-powder': { calories: 400, protein: 80, carbs: 8, fat: 4, fiber: 0 },
  'tuna-canned': { calories: 116, protein: 26, carbs: 0, fat: 0.8, fiber: 0 },
  'turkey-breast-deli': { calories: 104, protein: 17, carbs: 2, fat: 2, fiber: 0 },

  spinach: { calories: 23, protein: 2.9, carbs: 3.6, fat: 0.4, fiber: 2.2 },
  kale: { calories: 35, protein: 2.9, carbs: 4.4, fat: 1.5, fiber: 4 },
  broccoli: { calories: 34, protein: 2.8, carbs: 7, fat: 0.4, fiber: 2.6 },
  'bell-pepper': { calories: 31, protein: 1, carbs: 6, fat: 0.3, fiber: 2.1 },
  onion: { calories: 40, protein: 1.1, carbs: 9.3, fat: 0.1, fiber: 1.7 },
  garlic: { calories: 149, protein: 6.4, carbs: 33, fat: 0.5, fiber: 2.1 },
  tomato: { calories: 18, protein: 0.9, carbs: 3.9, fat: 0.2, fiber: 1.2 },
  'cherry-tomato': { calories: 18, protein: 0.9, carbs: 3.9, fat: 0.2, fiber: 1.2 },
  cucumber: { calories: 15, protein: 0.7, carbs: 3.6, fat: 0.1, fiber: 0.5 },
  carrot: { calories: 41, protein: 0.9, carbs: 10, fat: 0.2, fiber: 2.8 },
  zucchini: { calories: 17, protein: 1.2, carbs: 3.1, fat: 0.3, fiber: 1 },
  'sweet-potato': { calories: 86, protein: 1.6, carbs: 20, fat: 0.1, fiber: 3 },
  potato: { calories: 77, protein: 2, carbs: 17, fat: 0.1, fiber: 2.2 },
  avocado: { calories: 160, protein: 2, carbs: 8.5, fat: 15, fiber: 6.7 },
  banana: { calories: 89, protein: 1.1, carbs: 23, fat: 0.3, fiber: 2.6 },
  blueberries: { calories: 57, protein: 0.7, carbs: 14, fat: 0.3, fiber: 2.4 },
  strawberries: { calories: 32, protein: 0.7, carbs: 7.7, fat: 0.3, fiber: 2 },
  lemon: { calories: 29, protein: 1.1, carbs: 9, fat: 0.3, fiber: 2.8 },
  lime: { calories: 30, protein: 0.7, carbs: 11, fat: 0.2, fiber: 2.8 },
  cilantro: { calories: 23, protein: 2.1, carbs: 3.7, fat: 0.5, fiber: 2.8 },
  parsley: { calories: 36, protein: 3, carbs: 6.3, fat: 0.8, fiber: 3.3 },
  ginger: { calories: 80, protein: 1.8, carbs: 18, fat: 0.8, fiber: 2 },
  mushrooms: { calories: 22, protein: 3.1, carbs: 3.3, fat: 0.3, fiber: 1 },
  cabbage: { calories: 25, protein: 1.3, carbs: 6, fat: 0.1, fiber: 2.5 },
  'green-beans': { calories: 31, protein: 1.8, carbs: 7, fat: 0.2, fiber: 2.7 },
  corn: { calories: 86, protein: 3.3, carbs: 19, fat: 1.2, fiber: 2.7 },
  'mixed-berries-frozen': { calories: 50, protein: 0.7, carbs: 12, fat: 0.3, fiber: 3 },

  'rice-brown': { calories: 370, protein: 7.5, carbs: 77, fat: 2.9, fiber: 3.5 },
  'rice-jasmine': { calories: 365, protein: 7, carbs: 80, fat: 0.6, fiber: 1 },
  quinoa: { calories: 368, protein: 14, carbs: 64, fat: 6, fiber: 7 },
  oats: { calories: 389, protein: 17, carbs: 66, fat: 7, fiber: 11 },
  'pasta-whole-wheat': { calories: 348, protein: 14, carbs: 70, fat: 2.5, fiber: 9 },
  'tortilla-whole-wheat': { calories: 310, protein: 9, carbs: 50, fat: 8, fiber: 7 },
  'bread-whole-wheat': { calories: 247, protein: 13, carbs: 41, fat: 3.4, fiber: 7 },
  couscous: { calories: 376, protein: 13, carbs: 77, fat: 0.6, fiber: 5 },
  'flour-tortilla': { calories: 312, protein: 8, carbs: 52, fat: 8, fiber: 2 },
  'tortilla-corn': { calories: 218, protein: 5.7, carbs: 45, fat: 2.9, fiber: 6 },

  'milk-skim': { calories: 34, protein: 3.4, carbs: 5, fat: 0.1, fiber: 0 },
  cheddar: { calories: 403, protein: 25, carbs: 1.3, fat: 33, fiber: 0 },
  feta: { calories: 264, protein: 14, carbs: 4, fat: 21, fiber: 0 },
  mozzarella: { calories: 280, protein: 28, carbs: 3, fat: 17, fiber: 0 },
  butter: { calories: 717, protein: 0.9, carbs: 0.1, fat: 81, fiber: 0 },
  'olive-oil': { calories: 884, protein: 0, carbs: 0, fat: 100, fiber: 0 },
  'sesame-oil': { calories: 884, protein: 0, carbs: 0, fat: 100, fiber: 0 },
  'coconut-milk': { calories: 230, protein: 2.3, carbs: 6, fat: 24, fiber: 0 },

  salt: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 },
  'black-pepper': { calories: 251, protein: 10, carbs: 64, fat: 3.3, fiber: 25 },
  paprika: { calories: 282, protein: 14, carbs: 54, fat: 13, fiber: 35 },
  cumin: { calories: 375, protein: 18, carbs: 44, fat: 22, fiber: 11 },
  'chili-powder': { calories: 282, protein: 13, carbs: 50, fat: 14, fiber: 35 },
  oregano: { calories: 265, protein: 9, carbs: 69, fat: 4, fiber: 42 },
  cinnamon: { calories: 247, protein: 4, carbs: 81, fat: 1.2, fiber: 53 },
  'soy-sauce': { calories: 53, protein: 8, carbs: 5, fat: 0.1, fiber: 0.8 },
  salsa: { calories: 36, protein: 1.5, carbs: 7, fat: 0.2, fiber: 1.5 },
  hummus: { calories: 166, protein: 8, carbs: 14, fat: 10, fiber: 6 },
  'peanut-butter': { calories: 588, protein: 25, carbs: 20, fat: 50, fiber: 6 },
  'almond-butter': { calories: 614, protein: 21, carbs: 19, fat: 56, fiber: 10 },
  honey: { calories: 304, protein: 0.3, carbs: 82, fat: 0, fiber: 0 },
  'chia-seeds': { calories: 486, protein: 17, carbs: 42, fat: 31, fiber: 34 },
  almonds: { calories: 579, protein: 21, carbs: 22, fat: 50, fiber: 12 },
};

const CATEGORY_FALLBACK: Record<Ingredient['category'], MacroSet> = {
  protein: { calories: 160, protein: 22, carbs: 2, fat: 6, fiber: 0 },
  produce: { calories: 35, protein: 1.5, carbs: 7, fat: 0.3, fiber: 2 },
  grain: { calories: 350, protein: 10, carbs: 70, fat: 3, fiber: 5 },
  dairy: { calories: 120, protein: 10, carbs: 5, fat: 6, fiber: 0 },
  spice: { calories: 200, protein: 5, carbs: 40, fat: 5, fiber: 10 },
  other: { calories: 150, protein: 3, carbs: 15, fat: 8, fiber: 1 },
};

const DEFAULT_TARGETS: MacroSet & { calories: number; protein: number; carbs: number; fat: number } = {
  calories: 2200,
  protein: 150,
  carbs: 220,
  fat: 70,
  fiber: 0,
};

function emptyMacros(): MacroSet {
  return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
}

function roundMacros(m: MacroSet): MacroSet {
  return {
    calories: Math.round(m.calories),
    protein: Math.round(m.protein),
    carbs: Math.round(m.carbs),
    fat: Math.round(m.fat),
    fiber: Math.round(m.fiber),
  };
}

export function nutritionPer100g(ingredientId: string, ingredient?: Ingredient | null): MacroSet {
  if (PER_100G[ingredientId]) return PER_100G[ingredientId]!;
  // Fuzzy match for AI-invented slugs (e.g. chicken-breast-grilled)
  for (const [id, macros] of Object.entries(PER_100G)) {
    if (ingredientId.includes(id) || id.includes(ingredientId)) return macros;
  }
  if (ingredient?.category) return CATEGORY_FALLBACK[ingredient.category];
  return CATEGORY_FALLBACK.other;
}

export function resolveIngredientSafe(
  id: string,
  lookup?: (id: string) => Ingredient | undefined
): Ingredient | null {
  if (lookup) {
    const found = lookup(id);
    if (found) return found;
  }
  try {
    // Lazy require avoids circular imports with catalog/unitConverter.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { resolveIngredient } = require('@/lib/catalog') as typeof import('@/lib/catalog');
    return resolveIngredient(id) ?? null;
  } catch {
    return null;
  }
}

/** Sum batch macros from ingredient refs, then divide by servings. */
export function computeMacrosPerServing(
  ingredients: IngredientRef[],
  servingsPerBatch: number,
  lookup?: (id: string) => Ingredient | undefined
): MacroSet {
  const servings = Math.max(1, servingsPerBatch || 1);
  const total = emptyMacros();

  for (const ref of ingredients) {
    const ing = resolveIngredientSafe(ref.ingredientId, lookup);
    if (!ing) {
      // Unknown id — use category guess from slug
      const guess = nutritionPer100g(ref.ingredientId);
      const grams = Math.max(1, Number(ref.amount) || 1) * (ref.unit === 'unit' ? 100 : ref.unit === 'tsp' ? 2 : ref.unit === 'tbsp' ? 14 : 1);
      const scale = grams / 100;
      total.calories += guess.calories * scale;
      total.protein += guess.protein * scale;
      total.carbs += guess.carbs * scale;
      total.fat += guess.fat * scale;
      total.fiber += guess.fiber * scale;
      continue;
    }
    const grams = toBaseGrams(ref.amount, ref.unit, ing);
    const per = nutritionPer100g(ref.ingredientId, ing);
    const scale = grams / 100;
    total.calories += per.calories * scale;
    total.protein += per.protein * scale;
    total.carbs += per.carbs * scale;
    total.fat += per.fat * scale;
    total.fiber += per.fiber * scale;
  }

  return roundMacros({
    calories: total.calories / servings,
    protein: total.protein / servings,
    carbs: total.carbs / servings,
    fat: total.fat / servings,
    fiber: total.fiber / servings,
  });
}

export function macrosAreUsable(m: Partial<MacroSet> | null | undefined): boolean {
  if (!m) return false;
  const cal = Number(m.calories);
  const protein = Number(m.protein);
  const carbs = Number(m.carbs);
  const fat = Number(m.fat);
  if (![cal, protein, carbs, fat].every((n) => Number.isFinite(n))) return false;
  if (cal < 50) return false;
  // Classic bug signature: carbs only, zero protein/fat/calories-ish
  if (protein <= 0 && fat <= 0) return false;
  if (protein + carbs + fat <= 0) return false;
  return true;
}

/** Prefer author macros when sane; otherwise compute from ingredients. */
export function ensureRecipeMacros(
  recipe: Recipe,
  lookup?: (id: string) => Ingredient | undefined
): Recipe {
  if (macrosAreUsable(recipe.macrosPerServing)) {
    return {
      ...recipe,
      macrosPerServing: roundMacros({
        calories: Math.max(50, recipe.macrosPerServing.calories),
        protein: Math.max(0, recipe.macrosPerServing.protein),
        carbs: Math.max(0, recipe.macrosPerServing.carbs),
        fat: Math.max(0, recipe.macrosPerServing.fat),
        fiber: Math.max(0, recipe.macrosPerServing.fiber ?? 0),
      }),
    };
  }
  const computed = computeMacrosPerServing(
    recipe.ingredients,
    recipe.servingsPerBatch,
    lookup
  );
  // Absolute floor if ingredients somehow empty
  if (!macrosAreUsable(computed)) {
    return {
      ...recipe,
      macrosPerServing: { calories: 450, protein: 30, carbs: 40, fat: 15, fiber: 6 },
    };
  }
  return { ...recipe, macrosPerServing: computed };
}

export function calcDailyTargetsFromStats(
  weightLbs: number,
  activity: number,
  goal: Goal
): UserProfile['dailyTargets'] {
  const weight = Number.isFinite(weightLbs) && weightLbs > 0 ? weightLbs : 175;
  const act = Number.isFinite(activity) && activity > 0 ? Math.min(2.4, Math.max(1.1, activity)) : 1.4;
  const maintenance = weight * 10 * act;
  let calories = maintenance;
  if (goal === 'cut') calories = maintenance * 0.8;
  if (goal === 'bulk') calories = maintenance * 1.12;
  if (goal === 'budget-saver') calories = maintenance * 0.95;
  const protein = Math.round(weight * (goal === 'bulk' ? 1.0 : 0.9));
  const fat = Math.round((calories * 0.25) / 9);
  const carbs = Math.round((calories - protein * 4 - fat * 9) / 4);
  return sanitizeDailyTargets({
    calories: Math.round(calories),
    protein,
    carbs: Math.max(80, carbs),
    fat,
  });
}

export function sanitizeDailyTargets(
  raw: Partial<UserProfile['dailyTargets']> | null | undefined,
  fallback: UserProfile['dailyTargets'] = DEFAULT_TARGETS
): UserProfile['dailyTargets'] {
  const calories = Number(raw?.calories);
  const protein = Number(raw?.protein);
  const carbs = Number(raw?.carbs);
  const fat = Number(raw?.fat);

  const calOk = Number.isFinite(calories) && calories >= 800;
  const proteinOk = Number.isFinite(protein) && protein >= 30;
  const carbsOk = Number.isFinite(carbs) && carbs >= 40;
  const fatOk = Number.isFinite(fat) && fat >= 20;

  // Classic onboarding bug: cleared weight → 0/0/80/0. Rebuild the whole set.
  const brokenCore = !calOk || !proteinOk || !fatOk;
  if (brokenCore && !carbsOk) {
    return { ...fallback };
  }
  if (brokenCore) {
    return {
      calories: calOk ? Math.round(calories) : fallback.calories,
      protein: proteinOk ? Math.round(protein) : fallback.protein,
      carbs: fallback.carbs,
      fat: fatOk ? Math.round(fat) : fallback.fat,
    };
  }

  const out = {
    calories: Math.round(calories),
    protein: Math.round(protein),
    carbs: carbsOk ? Math.round(carbs) : fallback.carbs,
    fat: Math.round(fat),
  };

  // If calories still absurdly low relative to macros, rebuild from P/C/F
  const fromMacros = out.protein * 4 + out.carbs * 4 + out.fat * 9;
  if (out.calories < fromMacros * 0.5) {
    out.calories = Math.round(fromMacros);
  }
  return out;
}

export function sanitizeProfileTargets(profile: UserProfile): UserProfile {
  return {
    ...profile,
    dailyTargets: sanitizeDailyTargets(profile.dailyTargets),
    mealsPerDay: ([2, 3, 4].includes(profile.mealsPerDay) ? profile.mealsPerDay : 3) as UserProfile['mealsPerDay'],
    daysToPrep: ([3, 5, 7].includes(profile.daysToPrep) ? profile.daysToPrep : 5) as UserProfile['daysToPrep'],
  };
}

/** Detect plan origin from recipe id patterns (survives reload). */
export function detectMealPlanSource(
  recipeIds: string[]
): 'workers-ai' | 'generative-planner' | 'tiny-static-fallback' | 'catalog' | 'mixed' {
  if (!recipeIds.length) return 'catalog';
  const gens = recipeIds.filter((id) => id.startsWith('ai-gen-')).length;
  const ais = recipeIds.filter((id) => id.startsWith('ai-') && !id.startsWith('ai-gen-')).length;
  const staticN = recipeIds.length - gens - ais;
  if (gens && !ais && !staticN) return 'generative-planner';
  if (ais && !gens && !staticN) return 'workers-ai';
  if (!gens && !ais) return 'catalog';
  if (gens && !ais) return 'generative-planner';
  return 'mixed';
}

export function mealPlanSourceLabel(
  source: ReturnType<typeof detectMealPlanSource> | string
): string {
  switch (source) {
    case 'workers-ai':
      return 'Workers AI';
    case 'generative-planner':
      return 'On-device planner';
    case 'tiny-static-fallback':
      return 'Offline recipes';
    case 'catalog':
      return 'Recipe catalog';
    case 'mixed':
      return 'Mixed sources';
    default:
      return String(source);
  }
}
