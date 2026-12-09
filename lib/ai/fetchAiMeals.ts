import {
  generateRecipesFromPreferences,
  tinyStaticFallbackPool,
} from '@/lib/ai/generativePlanner';
import {
  normalizeGeneratedIngredients,
  normalizeGeneratedRecipes,
  type RawGeneratedIngredient,
  type RawGeneratedRecipe,
} from '@/lib/ai/normalizeGenerated';
import { AI_MEALS_CLIENT_TIMEOUT_MS, apiGenerateMeals } from '@/lib/api';
import { registerIngredients, registerRecipes } from '@/lib/catalog';
import { ensureRecipeMacros, sanitizeProfileTargets } from '@/lib/nutrition';
import type { Ingredient, Recipe, UserProfile } from '@/types';

export interface AiMealPoolResult {
  recipes: Recipe[];
  ingredients: Ingredient[];
  source: 'workers-ai' | 'generative-planner' | 'tiny-static-fallback';
  log: string[];
}

export type AiMealProgress = (message: string) => void;

function prefsPayload(profile: UserProfile) {
  const nameById = new Map(
    (profile.catalogIngredients ?? []).map((i) => [i.id, i.name] as const)
  );
  return {
    goal: profile.goal,
    dailyTargets: profile.dailyTargets,
    daysToPrep: profile.daysToPrep,
    mealsPerDay: profile.mealsPerDay,
    dietaryRestrictions: profile.dietaryRestrictions,
    allergies: profile.allergies ?? [],
    dislikedIngredientIds: profile.dislikedIngredientIds,
    dislikedNames: profile.dislikedIngredientIds.map((id) => nameById.get(id) || id),
    likedFoods: profile.likedFoods,
    likedIngredientIds: profile.likedIngredientIds,
    cuisinePreferences: profile.cuisinePreferences,
    spiceLevel: profile.spiceLevel,
    cookTimeCapMins: profile.cookTimeCapMins,
    availableEquipment: profile.availableEquipment,
    weeklyBudgetUSD: profile.weeklyBudgetUSD,
    cookingStyle: profile.cookingStyle,
    householdSize: profile.householdSize ?? 1,
    pantrySummary: profile.pantryInventory.map((p) => ({
      id: p.ingredientId,
      name: nameById.get(p.ingredientId),
      expiresInDays: p.expiresInDays,
    })),
    seed: `${Date.now()}-${profile.displayName || 'you'}`,
  };
}

function useGenerativePlanner(
  profile: UserProfile,
  log: string[],
  reason: string
): AiMealPoolResult {
  log.push(reason);
  const planned = generateRecipesFromPreferences(profile);
  log.push(...planned.log);
  if (planned.recipes.length >= 4) {
    const recipes = planned.recipes.map((r) => ensureRecipeMacros(r));
    registerIngredients(planned.ingredients);
    registerRecipes(recipes);
    return {
      recipes,
      ingredients: planned.ingredients,
      source: 'generative-planner',
      log,
    };
  }

  log.push('Generative planner failed mid-flow — tiny static offline fallback.');
  const tiny = tinyStaticFallbackPool(profile).map((r) => ensureRecipeMacros(r));
  registerRecipes(tiny);
  return {
    recipes: tiny,
    ingredients: [],
    source: 'tiny-static-fallback',
    log,
  };
}

/**
 * Primary: Cloudflare Worker `/meals/generate` (Workers AI, free Neurons).
 * Fail-fast (~14s client timeout) → deterministic generative planner.
 * Last resort: tiny static slice if generation fails mid-flow.
 */
export async function fetchAiMealPool(
  profile: UserProfile,
  options: { onProgress?: AiMealProgress; signal?: AbortSignal } = {}
): Promise<AiMealPoolResult> {
  const log: string[] = [];
  const onProgress = options.onProgress;
  profile = sanitizeProfileTargets(profile);
  log.push('AI meal path: sending full preferences to Worker (Workers AI free tier)…');
  log.push(
    `Using daily targets ${profile.dailyTargets.calories} kcal / ${profile.dailyTargets.protein}g protein.`
  );
  onProgress?.(
    `Asking free Workers AI (up to ${Math.round(AI_MEALS_CLIENT_TIMEOUT_MS / 1000)}s, then on-device planner)…`
  );

  const remote = await apiGenerateMeals(prefsPayload(profile), {
    timeoutMs: AI_MEALS_CLIENT_TIMEOUT_MS,
    signal: options.signal,
  });

  if (remote.ok && remote.data.recipes?.length) {
    const rawRecipes = remote.data.recipes as RawGeneratedRecipe[];
    const rawIngredients = (remote.data.ingredients ?? []) as RawGeneratedIngredient[];
    const ingredients = normalizeGeneratedIngredients(rawIngredients, rawRecipes);
    registerIngredients(ingredients);
    const recipes = normalizeGeneratedRecipes(rawRecipes).map((r) => ensureRecipeMacros(r));
    if (recipes.length >= 4) {
      registerRecipes(recipes);
      log.push(...(remote.data.log ?? []));
      if (remote.data.model) log.push(`Workers AI model: ${remote.data.model}`);
      log.push(`Using ${recipes.length} Workers AI recipes (source=${remote.data.source}).`);
      onProgress?.('Workers AI recipes ready — scoring your plan…');
      return {
        recipes,
        ingredients,
        source: 'workers-ai',
        log,
      };
    }
    onProgress?.('Workers AI response too small — switching to on-device planner…');
    return useGenerativePlanner(
      profile,
      log,
      `Workers AI response too small after normalize (${recipes.length}) — using generative planner.`
    );
  }

  const detail = remote.ok
    ? 'empty recipe list'
    : remote.status === 408
      ? `timed out (${remote.error})`
      : `HTTP ${remote.status}: ${remote.error}`;
  onProgress?.('Workers AI unavailable or slow — building with on-device planner…');
  return useGenerativePlanner(
    profile,
    log,
    `Workers AI unavailable (${detail}) — using generative planner.`
  );
}
