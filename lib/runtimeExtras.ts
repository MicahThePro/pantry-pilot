import type { Ingredient, Recipe } from '@/types';

/** Mutable overlays for USDA / free-API catalog items (no static data imports). */
const ingredients = new Map<string, Ingredient>();
const recipes = new Map<string, Recipe>();

export function setExtraIngredients(items: Ingredient[]): void {
  ingredients.clear();
  for (const item of items) {
    if (item?.id) ingredients.set(item.id, item);
  }
}

export function upsertExtraIngredients(items: Ingredient[]): void {
  for (const item of items) {
    if (item?.id) ingredients.set(item.id, item);
  }
}

export function setExtraRecipes(items: Recipe[]): void {
  recipes.clear();
  for (const item of items) {
    if (item?.id) recipes.set(item.id, item);
  }
}

export function upsertExtraRecipes(items: Recipe[]): void {
  for (const item of items) {
    if (item?.id) recipes.set(item.id, item);
  }
}

export function getExtraIngredient(id: string): Ingredient | undefined {
  return ingredients.get(id);
}

export function getExtraRecipe(id: string): Recipe | undefined {
  return recipes.get(id);
}

export function listExtraIngredients(): Ingredient[] {
  return Array.from(ingredients.values());
}

export function listExtraRecipes(): Recipe[] {
  return Array.from(recipes.values());
}
