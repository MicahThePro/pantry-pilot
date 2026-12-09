import { INGREDIENTS, INGREDIENT_MAP } from '@/data/ingredients';
import { RECIPES, RECIPE_MAP } from '@/data/recipes';
import {
  getExtraIngredient,
  getExtraRecipe,
  listExtraIngredients,
  listExtraRecipes,
  setExtraIngredients,
  setExtraRecipes,
  upsertExtraIngredients,
  upsertExtraRecipes,
} from '@/lib/runtimeExtras';
import type { Ingredient, Recipe, UserProfile } from '@/types';

export function hydrateCatalogFromProfile(profile: UserProfile | null | undefined): void {
  setExtraIngredients(profile?.catalogIngredients ?? []);
  setExtraRecipes(profile?.catalogRecipes ?? []);
}

export function registerIngredients(items: Ingredient[]): void {
  upsertExtraIngredients(items.filter((ing) => ing?.id && !INGREDIENT_MAP[ing.id]));
}

export function registerRecipes(items: Recipe[]): void {
  upsertExtraRecipes(items.filter((recipe) => recipe?.id && !RECIPE_MAP[recipe.id]));
}

export function snapshotCatalogIngredients(): Ingredient[] {
  return listExtraIngredients();
}

export function snapshotCatalogRecipes(): Recipe[] {
  return listExtraRecipes();
}

export function resolveIngredient(id: string): Ingredient | undefined {
  return INGREDIENT_MAP[id] ?? getExtraIngredient(id);
}

export function resolveRecipe(id: string): Recipe | undefined {
  return RECIPE_MAP[id] ?? getExtraRecipe(id);
}

export function getIngredient(id: string): Ingredient {
  const ing = resolveIngredient(id);
  if (!ing) throw new Error(`Unknown ingredient: ${id}`);
  return ing;
}

export function getRecipe(id: string): Recipe {
  const recipe = resolveRecipe(id);
  if (!recipe) throw new Error(`Unknown recipe: ${id}`);
  return recipe;
}

export function listLocalIngredients(): Ingredient[] {
  return INGREDIENTS;
}

export function listAllRecipes(profile?: UserProfile | null): Recipe[] {
  if (profile) hydrateCatalogFromProfile(profile);
  const map = new Map<string, Recipe>();
  for (const r of RECIPES) map.set(r.id, r);
  for (const r of listExtraRecipes()) map.set(r.id, r);
  return Array.from(map.values());
}

export function searchLocalIngredients(query: string, limit = 12): Ingredient[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return INGREDIENTS.filter((i) => i.name.toLowerCase().includes(q)).slice(0, limit);
}

export function slugifyFoodName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}
