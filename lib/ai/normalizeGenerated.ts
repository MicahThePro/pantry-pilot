import { INGREDIENT_MAP } from '@/data/ingredients';
import { slugifyFoodName } from '@/lib/catalog';
import { ensureRecipeMacros, macrosAreUsable } from '@/lib/nutrition';
import type {
  DietaryTag,
  GroceryAisle,
  Ingredient,
  MealType,
  Recipe,
  Unit,
} from '@/types';

const UNITS = new Set<Unit>(['g', 'oz', 'ml', 'cup', 'tbsp', 'tsp', 'unit', 'lb']);
const AISLES: GroceryAisle[] = [
  'Produce',
  'Meat & Seafood',
  'Dairy & Eggs',
  'Pantry & Dry Goods',
  'Spices & Oils',
  'Frozen',
];
const DIET_TAGS = new Set<DietaryTag>([
  'high-protein',
  'vegetarian',
  'vegan',
  'gluten-free',
  'dairy-free',
  'nut-free',
  'low-carb',
  'budget',
]);

export interface RawGeneratedIngredient {
  id: string;
  name: string;
  aisle?: string;
  defaultUnit?: string;
  category?: string;
  avgPricePerUnitUSD?: number;
  perishability?: number;
  gramsPerUnit?: number;
}

export interface RawGeneratedRecipe {
  id: string;
  title: string;
  description: string;
  mealType: string;
  cuisine: string;
  prepTimeMins: number;
  cookTimeMins: number;
  servingsPerBatch: number;
  dietaryTags: string[];
  equipment: string[];
  storage: {
    fridgeDays: number;
    freezerFriendly: boolean;
    reheatInstructions: string;
  };
  macrosPerServing: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  };
  ingredients: { ingredientId: string; amount: number; unit: string; prepNote?: string }[];
  instructions: { stepNumber: number; text: string; timerMins?: number; isBatchable: boolean }[];
  batchScalingNotes?: string;
}

function asUnit(raw: string | undefined, fallback: Unit = 'g'): Unit {
  const u = (raw || fallback).toLowerCase() as Unit;
  return UNITS.has(u) ? u : fallback;
}

function asAisle(raw: string | undefined, category?: string): GroceryAisle {
  if (raw && AISLES.includes(raw as GroceryAisle)) return raw as GroceryAisle;
  switch (category) {
    case 'protein':
      return 'Meat & Seafood';
    case 'produce':
      return 'Produce';
    case 'dairy':
      return 'Dairy & Eggs';
    case 'spice':
      return 'Spices & Oils';
    case 'grain':
      return 'Pantry & Dry Goods';
    default:
      return 'Pantry & Dry Goods';
  }
}

function asCategory(raw: string | undefined): Ingredient['category'] {
  const c = (raw || 'other').toLowerCase();
  if (c === 'protein' || c === 'produce' || c === 'grain' || c === 'dairy' || c === 'spice') {
    return c;
  }
  return 'other';
}

function guessCategoryFromId(id: string): Ingredient['category'] {
  if (/chicken|beef|turkey|salmon|shrimp|tofu|tempeh|egg|tuna|lentil|bean|chickpea|protein/.test(id)) {
    return 'protein';
  }
  if (/yogurt|cheese|milk|butter|cottage/.test(id)) return 'dairy';
  if (/rice|oat|quinoa|pasta|bread|tortilla|couscous/.test(id)) return 'grain';
  if (/cumin|paprika|chili|pepper|salt|garlic-powder|oregano|cinnamon/.test(id)) return 'spice';
  if (
    /spinach|kale|broccoli|pepper|onion|tomato|carrot|zucchini|potato|avocado|banana|lemon|lime|cilantro|mushroom|cabbage|bean|berry|ginger|parsley/.test(
      id
    )
  ) {
    return 'produce';
  }
  return 'other';
}

export function stubIngredientFromId(id: string, nameHint?: string): Ingredient {
  const category = guessCategoryFromId(id);
  const defaultUnit: Unit = /egg|onion|pepper|potato|avocado|banana|lemon|lime|tortilla|bread/.test(id)
    ? 'unit'
    : /oil|sauce|milk|vinegar/.test(id)
      ? 'ml'
      : /cumin|paprika|chili|pepper|salt|oregano|cinnamon|tsp|spice/.test(id)
        ? 'tsp'
        : 'g';
  return {
    id,
    name: nameHint || id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    aisle: asAisle(undefined, category),
    defaultUnit,
    gramsPerUnit: defaultUnit === 'unit' ? 100 : 1,
    avgPricePerUnitUSD: defaultUnit === 'unit' ? 0.8 : defaultUnit === 'tsp' ? 0.05 : 0.006,
    perishability: category === 'produce' || category === 'protein' ? 7 : category === 'dairy' ? 6 : 2,
    category,
  };
}

export function normalizeGeneratedIngredients(
  stubs: RawGeneratedIngredient[] | undefined,
  recipes: RawGeneratedRecipe[]
): Ingredient[] {
  const map = new Map<string, Ingredient>();

  for (const stub of stubs ?? []) {
    const id = slugifyFoodName(stub.id || stub.name);
    if (!id) continue;
    if (INGREDIENT_MAP[id]) continue;
    map.set(id, {
      id,
      name: stub.name || id,
      aisle: asAisle(stub.aisle, stub.category),
      defaultUnit: asUnit(stub.defaultUnit, 'g'),
      gramsPerUnit: stub.gramsPerUnit ?? 1,
      avgPricePerUnitUSD: stub.avgPricePerUnitUSD ?? 0.006,
      perishability: stub.perishability ?? 4,
      category: asCategory(stub.category) || guessCategoryFromId(id),
    });
  }

  for (const recipe of recipes) {
    for (const ref of recipe.ingredients ?? []) {
      const id = slugifyFoodName(ref.ingredientId);
      if (!id || INGREDIENT_MAP[id] || map.has(id)) continue;
      map.set(id, stubIngredientFromId(id));
    }
  }

  return Array.from(map.values());
}

export function normalizeGeneratedRecipes(recipes: RawGeneratedRecipe[]): Recipe[] {
  const out: Recipe[] = [];
  const seen = new Set<string>();

  recipes.forEach((raw, index) => {
    if (!raw?.title || !Array.isArray(raw.ingredients) || raw.ingredients.length < 2) return;
    let id = slugifyFoodName(raw.id || raw.title);
    if (!id.startsWith('ai-')) id = `ai-${id}`;
    if (seen.has(id)) id = `${id}-${index}`;
    seen.add(id);

    const mealType = (['breakfast', 'lunch', 'dinner', 'snack'].includes(raw.mealType)
      ? raw.mealType
      : 'dinner') as MealType;

    const dietaryTags = (raw.dietaryTags ?? [])
      .map((t) => t.toLowerCase().replace(/\s+/g, '-') as DietaryTag)
      .filter((t) => DIET_TAGS.has(t));

    out.push({
      id,
      title: raw.title.trim(),
      description: (raw.description || `${raw.title} — meal-prep friendly.`).trim(),
      mealType,
      cuisine: raw.cuisine || 'American',
      prepTimeMins: Math.max(0, Number(raw.prepTimeMins) || 15),
      cookTimeMins: Math.max(0, Number(raw.cookTimeMins) || 20),
      servingsPerBatch: Math.max(1, Math.round(Number(raw.servingsPerBatch) || 4)),
      dietaryTags,
      equipment: raw.equipment?.length ? raw.equipment.map(String) : ['Stovetop'],
      storage: {
        fridgeDays: Math.max(1, Number(raw.storage?.fridgeDays) || 4),
        freezerFriendly: Boolean(raw.storage?.freezerFriendly ?? true),
        reheatInstructions: raw.storage?.reheatInstructions || 'Microwave until hot.',
      },
      macrosPerServing: {
        calories: Number(raw.macrosPerServing?.calories),
        protein: Number(raw.macrosPerServing?.protein),
        carbs: Number(raw.macrosPerServing?.carbs),
        fat: Number(raw.macrosPerServing?.fat),
        fiber: Number(raw.macrosPerServing?.fiber),
      },
      ingredients: raw.ingredients.map((ref) => ({
        ingredientId: slugifyFoodName(ref.ingredientId),
        amount: Math.max(0.1, Number(ref.amount) || 1),
        unit: asUnit(ref.unit),
        prepNote: ref.prepNote,
      })),
      instructions: (raw.instructions?.length
        ? raw.instructions
        : [
            { stepNumber: 1, text: 'Prep ingredients.', isBatchable: true },
            { stepNumber: 2, text: 'Cook according to method.', isBatchable: true },
            { stepNumber: 3, text: 'Portion into containers.', isBatchable: true },
          ]
      ).map((step, i) => ({
        stepNumber: Number(step.stepNumber) || i + 1,
        text: String(step.text || `Step ${i + 1}`),
        timerMins: step.timerMins ? Number(step.timerMins) : undefined,
        isBatchable: Boolean(step.isBatchable ?? true),
      })),
      batchScalingNotes: raw.batchScalingNotes,
    });
  });

  // Recompute from ingredients when the model returns zeros / nonsense macros.
  return out.map((recipe) => {
    const ensured = ensureRecipeMacros(recipe);
    if (!macrosAreUsable(recipe.macrosPerServing) && macrosAreUsable(ensured.macrosPerServing)) {
      return ensured;
    }
    if (!macrosAreUsable(ensured.macrosPerServing)) {
      return {
        ...ensured,
        macrosPerServing: { calories: 450, protein: 30, carbs: 40, fat: 15, fiber: 6 },
      };
    }
    return ensured;
  });
}
