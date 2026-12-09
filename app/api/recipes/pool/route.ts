import { NextResponse } from 'next/server';
import { RECIPES } from '@/data/recipes';
import { fetchThemealdbRecipePool } from '@/lib/foods/themealdb';
import type { Ingredient, Recipe, UserProfile } from '@/types';

export const runtime = 'nodejs';

type Body = {
  profile?: Partial<UserProfile>;
  includeRemote?: boolean;
};

/**
 * Recipe pool for meal generation.
 * Always returns the large local catalog; optionally merges TheMealDB (free, no signup).
 */
export async function POST(req: Request) {
  let body: Body = {};
  try {
    body = (await req.json()) as Body;
  } catch {
    body = {};
  }

  const profile = body.profile ?? {};
  const includeRemote = body.includeRemote !== false;
  const log: string[] = [`Local catalog: ${RECIPES.length} recipes`];
  const recipes: Recipe[] = [...RECIPES];
  const ingredients: Ingredient[] = [];

  if (includeRemote) {
    try {
      const remote = await fetchThemealdbRecipePool({
        cuisines: profile.cuisinePreferences,
        likedFoods: profile.likedFoods,
        pantryNames: undefined,
        limit: 8,
      });
      recipes.push(...remote.recipes);
      ingredients.push(...remote.ingredients);
      log.push(...remote.log);
    } catch (err) {
      log.push(
        `TheMealDB skipped: ${err instanceof Error ? err.message : 'unavailable'} (local catalog still used)`
      );
    }
  } else {
    log.push('Remote recipe fetch disabled; using local catalog only.');
  }

  return NextResponse.json({
    recipes,
    ingredients,
    log,
    keyless: true,
    sources: includeRemote ? ['local', 'themealdb'] : ['local'],
  });
}
