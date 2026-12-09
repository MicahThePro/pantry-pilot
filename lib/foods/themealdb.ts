import type { DietaryTag, Ingredient, MealType, Recipe, Unit } from '@/types';
import { INGREDIENTS } from '@/data/ingredients';
import { slugifyFoodName } from '@/lib/catalog';

const BASE = 'https://www.themealdb.com/api/json/v1/1';

type MealSummary = { idMeal: string; strMeal: string; strMealThumb?: string };
type MealDetail = MealSummary & {
  strCategory?: string;
  strArea?: string;
  strInstructions?: string;
  strTags?: string | null;
  [key: string]: string | null | undefined;
};

function matchLocalIngredient(name: string): string | null {
  const n = name.toLowerCase().trim();
  if (!n) return null;
  const exact = INGREDIENTS.find((i) => i.name.toLowerCase() === n);
  if (exact) return exact.id;
  const partial = INGREDIENTS.find(
    (i) => n.includes(i.name.toLowerCase()) || i.name.toLowerCase().includes(n)
  );
  return partial?.id ?? null;
}

function parseMeasure(raw: string | null | undefined): { amount: number; unit: Unit } {
  const text = (raw || '').trim().toLowerCase();
  if (!text) return { amount: 1, unit: 'unit' };
  const numMatch = text.match(/(\d+\s*\/\s*\d+|\d+(\.\d+)?)/);
  let amount = 1;
  if (numMatch) {
    const token = numMatch[1].replace(/\s+/g, '');
    if (token.includes('/')) {
      const [a, b] = token.split('/').map(Number);
      amount = b ? a / b : 1;
    } else {
      amount = Number(token) || 1;
    }
  }
  if (/kg/.test(text)) return { amount: amount * 1000, unit: 'g' };
  if (/\bg\b|gram/.test(text)) return { amount, unit: 'g' };
  if (/ml|milliliter/.test(text)) return { amount, unit: 'ml' };
  if (/cup/.test(text)) return { amount, unit: 'cup' };
  if (/tbsp|tablespoon/.test(text)) return { amount, unit: 'tbsp' };
  if (/tsp|teaspoon/.test(text)) return { amount, unit: 'tsp' };
  if (/oz|ounce/.test(text)) return { amount, unit: 'oz' };
  if (/lb|pound/.test(text)) return { amount, unit: 'lb' };
  return { amount: Math.max(amount, 1), unit: 'unit' };
}

function mealTypeFromCategory(category?: string): MealType {
  const c = (category || '').toLowerCase();
  if (/breakfast/.test(c)) return 'breakfast';
  if (/dessert|starter/.test(c)) return 'snack';
  if (/side|vegetarian|vegan|salad/.test(c)) return 'lunch';
  return 'dinner';
}

function dietaryFromMeal(meal: MealDetail): DietaryTag[] {
  const tags: DietaryTag[] = [];
  const blob = `${meal.strCategory || ''} ${meal.strTags || ''}`.toLowerCase();
  if (/vegan/.test(blob)) tags.push('vegan', 'vegetarian');
  else if (/vegetarian/.test(blob)) tags.push('vegetarian');
  if (/seafood|chicken|beef|lamb|pork/.test(blob)) tags.push('high-protein');
  return tags;
}

function extractPairs(meal: MealDetail): { name: string; measure: string }[] {
  const pairs: { name: string; measure: string }[] = [];
  for (let i = 1; i <= 20; i++) {
    const name = (meal[`strIngredient${i}`] || '').trim();
    const measure = (meal[`strMeasure${i}`] || '').trim();
    if (!name) continue;
    pairs.push({ name, measure });
  }
  return pairs;
}

export function mealDetailToRecipe(
  meal: MealDetail
): { recipe: Recipe; extras: Ingredient[] } | null {
  if (!meal?.idMeal || !meal.strMeal) return null;
  const extras: Ingredient[] = [];
  const ingredients = extractPairs(meal).map(({ name, measure }) => {
    const localId = matchLocalIngredient(name);
    const parsed = parseMeasure(measure);
    if (localId) {
      return { ingredientId: localId, amount: parsed.amount, unit: parsed.unit };
    }
    const id = `tmdb-ing-${slugifyFoodName(name)}`;
    extras.push({
      id,
      name,
      aisle: 'Pantry & Dry Goods',
      defaultUnit: parsed.unit,
      gramsPerUnit: parsed.unit === 'g' || parsed.unit === 'ml' ? 1 : 50,
      avgPricePerUnitUSD: 0.01,
      perishability: 4,
      category: 'other',
    });
    return { ingredientId: id, amount: parsed.amount, unit: parsed.unit };
  });

  const steps = (meal.strInstructions || 'Prepare according to traditional method.')
    .split(/\r?\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12)
    .map((text, idx) => ({
      stepNumber: idx + 1,
      text: text.replace(/^\d+\.\s*/, ''),
      isBatchable: true as const,
    }));

  const recipe: Recipe = {
    id: `themealdb-${meal.idMeal}`,
    title: meal.strMeal,
    description: `${meal.strArea || 'World'} ${meal.strCategory || 'recipe'} from TheMealDB (free, no key).`,
    mealType: mealTypeFromCategory(meal.strCategory),
    cuisine: meal.strArea || 'International',
    prepTimeMins: 15,
    cookTimeMins: 30,
    servingsPerBatch: 4,
    dietaryTags: dietaryFromMeal(meal),
    equipment: ['Stovetop', 'Oven'],
    storage: {
      fridgeDays: 3,
      freezerFriendly: true,
      reheatInstructions: 'Reheat gently until steaming hot.',
    },
    macrosPerServing: {
      calories: 420,
      protein: 24,
      carbs: 40,
      fat: 16,
      fiber: 5,
    },
    ingredients,
    instructions:
      steps.length > 0
        ? steps
        : [{ stepNumber: 1, text: 'Cook according to TheMealDB instructions.', isBatchable: true }],
    batchScalingNotes: 'Imported from TheMealDB free API (test key 1).',
  };

  return { recipe, extras };
}

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${BASE}${path}`, {
      headers: { Accept: 'application/json' },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function lookupMeal(id: string): Promise<MealDetail | null> {
  const data = await getJson<{ meals: MealDetail[] | null }>(`/lookup.php?i=${encodeURIComponent(id)}`);
  return data?.meals?.[0] ?? null;
}

export async function filterByIngredient(ingredient: string): Promise<MealSummary[]> {
  const data = await getJson<{ meals: MealSummary[] | null }>(
    `/filter.php?i=${encodeURIComponent(ingredient.replace(/\s+/g, '_'))}`
  );
  return data?.meals ?? [];
}

export async function filterByArea(area: string): Promise<MealSummary[]> {
  const data = await getJson<{ meals: MealSummary[] | null }>(
    `/filter.php?a=${encodeURIComponent(area)}`
  );
  return data?.meals ?? [];
}

export async function searchMealsByName(query: string): Promise<MealDetail[]> {
  const data = await getJson<{ meals: MealDetail[] | null }>(
    `/search.php?s=${encodeURIComponent(query)}`
  );
  return data?.meals ?? [];
}

/** Pull a small free recipe pool from TheMealDB. Soft-fails to []. */
export async function fetchThemealdbRecipePool(input: {
  cuisines?: string[];
  likedFoods?: string[];
  pantryNames?: string[];
  limit?: number;
}): Promise<{ recipes: Recipe[]; ingredients: Ingredient[]; log: string[] }> {
  const limit = Math.min(input.limit ?? 8, 10);
  const log: string[] = [];
  const summaries: MealSummary[] = [];
  const seen = new Set<string>();

  const cuisineMap: Record<string, string> = {
    Mexican: 'Mexican',
    Italian: 'Italian',
    Indian: 'Indian',
    Chinese: 'Chinese',
    Japanese: 'Japanese',
    Thai: 'Thai',
    Mediterranean: 'Greek',
    American: 'American',
    Korean: 'Korean',
    French: 'French',
  };

  for (const c of input.cuisines ?? []) {
    const area = cuisineMap[c] || c;
    const list = await filterByArea(area);
    for (const m of list.slice(0, 4)) {
      if (!seen.has(m.idMeal)) {
        seen.add(m.idMeal);
        summaries.push(m);
      }
    }
    if (list.length) log.push(`TheMealDB area=${area}: ${list.length} candidates`);
  }

  for (const food of [...(input.likedFoods ?? []), ...(input.pantryNames ?? [])].slice(0, 4)) {
    const token = food.trim().split(/\s+/)[0];
    if (!token) continue;
    const list = await filterByIngredient(token);
    for (const m of list.slice(0, 3)) {
      if (!seen.has(m.idMeal)) {
        seen.add(m.idMeal);
        summaries.push(m);
      }
    }
  }

  if (summaries.length < 3) {
    const fallback = await searchMealsByName('chicken');
    for (const m of fallback.slice(0, 5)) {
      if (!seen.has(m.idMeal)) {
        seen.add(m.idMeal);
        summaries.push({ idMeal: m.idMeal, strMeal: m.strMeal });
      }
    }
    if (fallback.length) log.push('TheMealDB name search fallback: chicken');
  }

  const recipes: Recipe[] = [];
  const ingredients: Ingredient[] = [];
  for (const summary of summaries.slice(0, limit)) {
    const detail = await lookupMeal(summary.idMeal);
    if (!detail) continue;
    const mapped = mealDetailToRecipe(detail);
    if (!mapped) continue;
    recipes.push(mapped.recipe);
    ingredients.push(...mapped.extras);
  }

  log.push(`TheMealDB imported ${recipes.length} recipes (free keyless endpoint).`);
  return { recipes, ingredients, log };
}
