/**
 * Free meal generation via Cloudflare Workers AI (no user API keys, no paid plans).
 * Uses the account's free Neuron allocation (binding — secrets stay off the client).
 */

import type { Env } from '../types';

export const WORKERS_AI_MODEL = '@cf/meta/llama-3.1-8b-instruct';

/** Compact preference payload the Worker accepts from the Next app. */
export interface GeneratePrefs {
  goal?: string;
  dailyTargets?: { calories?: number; protein?: number; carbs?: number; fat?: number };
  daysToPrep?: number;
  mealsPerDay?: number;
  dietaryRestrictions?: string[];
  allergies?: string[];
  dislikedIngredientIds?: string[];
  dislikedNames?: string[];
  likedFoods?: string[];
  likedIngredientIds?: string[];
  cuisinePreferences?: string[];
  spiceLevel?: string;
  cookTimeCapMins?: number;
  availableEquipment?: string[];
  weeklyBudgetUSD?: number;
  cookingStyle?: string;
  householdSize?: number;
  pantrySummary?: { id: string; name?: string; expiresInDays?: number }[];
  seed?: string;
}

export interface GeneratedIngredientStub {
  id: string;
  name: string;
  aisle?: string;
  defaultUnit?: string;
  category?: string;
  avgPricePerUnitUSD?: number;
  perishability?: number;
  gramsPerUnit?: number;
}

export interface GeneratedRecipe {
  id: string;
  title: string;
  description: string;
  mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack';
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

export interface GenerateMealsResult {
  recipes: GeneratedRecipe[];
  ingredients: GeneratedIngredientStub[];
  source: 'workers-ai';
  model: string;
  log: string[];
}

const RECIPE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    recipes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          description: { type: 'string' },
          mealType: { type: 'string', enum: ['breakfast', 'lunch', 'dinner', 'snack'] },
          cuisine: { type: 'string' },
          prepTimeMins: { type: 'number' },
          cookTimeMins: { type: 'number' },
          servingsPerBatch: { type: 'number' },
          dietaryTags: { type: 'array', items: { type: 'string' } },
          equipment: { type: 'array', items: { type: 'string' } },
          storage: {
            type: 'object',
            properties: {
              fridgeDays: { type: 'number' },
              freezerFriendly: { type: 'boolean' },
              reheatInstructions: { type: 'string' },
            },
            required: ['fridgeDays', 'freezerFriendly', 'reheatInstructions'],
          },
          macrosPerServing: {
            type: 'object',
            properties: {
              calories: { type: 'number' },
              protein: { type: 'number' },
              carbs: { type: 'number' },
              fat: { type: 'number' },
              fiber: { type: 'number' },
            },
            required: ['calories', 'protein', 'carbs', 'fat', 'fiber'],
          },
          ingredients: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                ingredientId: { type: 'string' },
                amount: { type: 'number' },
                unit: { type: 'string' },
                prepNote: { type: 'string' },
              },
              required: ['ingredientId', 'amount', 'unit'],
            },
          },
          instructions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                stepNumber: { type: 'number' },
                text: { type: 'string' },
                timerMins: { type: 'number' },
                isBatchable: { type: 'boolean' },
              },
              required: ['stepNumber', 'text', 'isBatchable'],
            },
          },
        },
        required: [
          'id',
          'title',
          'description',
          'mealType',
          'cuisine',
          'prepTimeMins',
          'cookTimeMins',
          'servingsPerBatch',
          'dietaryTags',
          'equipment',
          'storage',
          'macrosPerServing',
          'ingredients',
          'instructions',
        ],
      },
    },
    ingredients: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          aisle: { type: 'string' },
          defaultUnit: { type: 'string' },
          category: { type: 'string' },
        },
        required: ['id', 'name'],
      },
    },
  },
  required: ['recipes'],
} as const;

const KNOWN_INGREDIENT_HINT = `
Prefer these ingredientId slugs when possible:
chicken-breast, chicken-thigh, ground-turkey, ground-beef, salmon-fillet, shrimp, eggs, tofu-firm, tempeh,
chickpeas-canned, black-beans-canned, lentils-dry, greek-yogurt, cottage-cheese, tuna-canned,
spinach, kale, broccoli, bell-pepper, onion, garlic, tomato, carrot, zucchini, sweet-potato, potato,
avocado, banana, blueberries, lemon, lime, cilantro, mushrooms, cabbage, green-beans,
rice-brown, rice-jasmine, quinoa, oats, pasta-whole-wheat, bread-whole-wheat, tortilla-corn, flour-tortilla,
olive-oil, soy-sauce, cumin, paprika, chili-powder, black-pepper, salt, peanut-butter, almond-butter,
cheddar, mozzarella, feta, milk, coconut-milk, salsa, hummus.
If you invent a new food, add it to "ingredients" with id (kebab-case), name, aisle, defaultUnit, category.
Units must be one of: g, oz, ml, cup, tbsp, tsp, unit, lb.
`.trim();

function buildPrompt(prefs: GeneratePrefs): { system: string; user: string } {
  const days = prefs.daysToPrep ?? 5;
  const meals = prefs.mealsPerDay ?? 3;
  const slots = days * meals;
  // Generate enough unique recipes for variety (+ a few extras for swaps)
  const targetRecipes = Math.min(16, Math.max(8, Math.ceil(slots * 0.85) + 2));

  const system = [
    'You are PantryPilot\'s meal planner.',
    'Create practical batch-cook friendly recipes as JSON only.',
    'Respect diet, allergies, dislikes, cuisine, spice, cook-time, budget, equipment, and pantry.',
    'Favor ingredient overlap across recipes to reduce waste.',
    'Vary titles — do not repeat the same dish.',
    'Use plain language. No fitness jargon.',
    KNOWN_INGREDIENT_HINT,
  ].join(' ');

  const pantry =
    prefs.pantrySummary
      ?.map((p) => `${p.name || p.id}${p.expiresInDays != null ? ` (expires ~${p.expiresInDays}d)` : ''}`)
      .join(', ') || 'none listed';

  const user = JSON.stringify(
    {
      task: `Generate ${targetRecipes} distinct meal-prep recipes covering breakfast/lunch/dinner${meals >= 4 ? '/snack' : ''}.`,
      preferences: {
        goal: prefs.goal,
        dailyTargets: prefs.dailyTargets,
        daysToPrep: days,
        mealsPerDay: meals,
        householdSize: prefs.householdSize ?? 1,
        dietaryRestrictions: prefs.dietaryRestrictions ?? [],
        allergies: prefs.allergies ?? [],
        dislikedIngredientIds: prefs.dislikedIngredientIds ?? [],
        dislikedNames: prefs.dislikedNames ?? [],
        likedFoods: prefs.likedFoods ?? [],
        likedIngredientIds: prefs.likedIngredientIds ?? [],
        cuisinePreferences: prefs.cuisinePreferences ?? [],
        spiceLevel: prefs.spiceLevel ?? 'medium',
        cookTimeCapMins: prefs.cookTimeCapMins ?? 45,
        availableEquipment: prefs.availableEquipment ?? [],
        weeklyBudgetUSD: prefs.weeklyBudgetUSD ?? 100,
        cookingStyle: prefs.cookingStyle ?? 'variety',
        pantry,
        seed: prefs.seed ?? 'default',
      },
      rules: [
        'Never include allergens or disliked ingredients.',
        'Stay within cook-time cap when possible.',
        'Match cuisine preferences when possible.',
        'Macros should roughly fit dailyTargets / mealsPerDay.',
        'servingsPerBatch should be 3–6 for meal prep.',
        'ids must be unique kebab-case strings starting with ai-.',
      ],
    },
    null,
    0
  );

  return { system, user };
}

function extractJsonObject(raw: unknown): unknown {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    if ('recipes' in obj) return obj;
    if (typeof obj.response === 'string') {
      return extractJsonObject(obj.response);
    }
    if (obj.response && typeof obj.response === 'object') {
      return obj.response;
    }
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    const candidate = fence ? fence[1].trim() : trimmed;
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
  }
  throw new Error('Model did not return JSON recipes');
}

function asNumber(v: unknown, fallback: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeRecipe(raw: Record<string, unknown>, index: number): GeneratedRecipe | null {
  const title = String(raw.title ?? '').trim();
  if (!title) return null;
  const mealTypeRaw = String(raw.mealType ?? 'dinner').toLowerCase();
  const mealType = (['breakfast', 'lunch', 'dinner', 'snack'].includes(mealTypeRaw)
    ? mealTypeRaw
    : 'dinner') as GeneratedRecipe['mealType'];

  const ingredientsRaw = Array.isArray(raw.ingredients) ? raw.ingredients : [];
  const ingredients = ingredientsRaw
    .map((row) => {
      if (!row || typeof row !== 'object') return null;
      const r = row as Record<string, unknown>;
      const ingredientId = String(r.ingredientId ?? '')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '');
      if (!ingredientId) return null;
      return {
        ingredientId,
        amount: Math.max(0.1, asNumber(r.amount, 1)),
        unit: String(r.unit ?? 'g'),
        prepNote: r.prepNote ? String(r.prepNote) : undefined,
      };
    })
    .filter(Boolean) as GeneratedRecipe['ingredients'];

  if (ingredients.length < 2) return null;

  const instructionsRaw = Array.isArray(raw.instructions) ? raw.instructions : [];
  const instructions =
    instructionsRaw.length > 0
      ? instructionsRaw.map((row, i) => {
          const r = (row && typeof row === 'object' ? row : {}) as Record<string, unknown>;
          return {
            stepNumber: asNumber(r.stepNumber, i + 1),
            text: String(r.text ?? `Step ${i + 1}`),
            timerMins: r.timerMins != null ? asNumber(r.timerMins, 0) || undefined : undefined,
            isBatchable: Boolean(r.isBatchable ?? true),
          };
        })
      : [
          { stepNumber: 1, text: 'Prep ingredients.', isBatchable: true },
          { stepNumber: 2, text: 'Cook according to method.', isBatchable: true },
          { stepNumber: 3, text: 'Portion into containers and label.', isBatchable: true },
        ];

  const macros =
    raw.macrosPerServing && typeof raw.macrosPerServing === 'object'
      ? (raw.macrosPerServing as Record<string, unknown>)
      : {};
  const storage =
    raw.storage && typeof raw.storage === 'object'
      ? (raw.storage as Record<string, unknown>)
      : {};

  const idBase = String(raw.id ?? title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const id = (idBase.startsWith('ai-') ? idBase : `ai-${idBase || `recipe-${index}`}`).slice(0, 64);

  return {
    id,
    title,
    description: String(raw.description ?? `${title} — meal-prep friendly.`),
    mealType,
    cuisine: String(raw.cuisine ?? 'American'),
    prepTimeMins: Math.max(0, asNumber(raw.prepTimeMins, 15)),
    cookTimeMins: Math.max(0, asNumber(raw.cookTimeMins, 20)),
    servingsPerBatch: Math.max(1, Math.round(asNumber(raw.servingsPerBatch, 4))),
    dietaryTags: Array.isArray(raw.dietaryTags) ? raw.dietaryTags.map(String) : [],
    equipment: Array.isArray(raw.equipment) ? raw.equipment.map(String) : ['Stovetop'],
    storage: {
      fridgeDays: Math.max(1, asNumber(storage.fridgeDays, 4)),
      freezerFriendly: Boolean(storage.freezerFriendly ?? true),
      reheatInstructions: String(storage.reheatInstructions ?? 'Microwave until hot.'),
    },
    macrosPerServing: (() => {
      const calories = asNumber(macros.calories, NaN);
      const protein = asNumber(macros.protein, NaN);
      const carbs = asNumber(macros.carbs, NaN);
      const fat = asNumber(macros.fat, NaN);
      const fiber = asNumber(macros.fiber, NaN);
      const usable =
        Number.isFinite(calories) &&
        calories >= 50 &&
        Number.isFinite(protein) &&
        protein > 0 &&
        Number.isFinite(fat) &&
        fat >= 0 &&
        Number.isFinite(carbs) &&
        carbs >= 0;
      // Zeros / missing → sensible defaults; client also recomputes from ingredients.
      if (!usable) {
        return { calories: 450, protein: 30, carbs: 40, fat: 15, fiber: 6 };
      }
      return {
        calories: Math.round(calories),
        protein: Math.round(protein),
        carbs: Math.round(carbs),
        fat: Math.round(fat),
        fiber: Math.max(0, Math.round(Number.isFinite(fiber) ? fiber : 6)),
      };
    })(),
    ingredients,
    instructions,
    batchScalingNotes: raw.batchScalingNotes ? String(raw.batchScalingNotes) : undefined,
  };
}

export async function generateMealsWithWorkersAI(
  env: Env,
  prefs: GeneratePrefs
): Promise<GenerateMealsResult> {
  const log: string[] = [];
  if (!env.AI) {
    throw new Error('Workers AI binding is not configured');
  }

  const { system, user } = buildPrompt(prefs);
  log.push(`Calling Workers AI (${WORKERS_AI_MODEL}) for preference-aware recipes…`);

  const result = await env.AI.run(WORKERS_AI_MODEL, {
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    max_tokens: 4096,
    temperature: 0.7,
    response_format: {
      type: 'json_schema',
      json_schema: RECIPE_JSON_SCHEMA,
    },
  });

  const parsed = extractJsonObject(result) as Record<string, unknown>;
  const recipesRaw = Array.isArray(parsed.recipes) ? parsed.recipes : [];
  const recipes: GeneratedRecipe[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < recipesRaw.length; i++) {
    const row = recipesRaw[i];
    if (!row || typeof row !== 'object') continue;
    const recipe = normalizeRecipe(row as Record<string, unknown>, i);
    if (!recipe) continue;
    let id = recipe.id;
    if (seen.has(id)) id = `${id}-${i}`;
    seen.add(id);
    recipes.push({ ...recipe, id });
  }

  if (recipes.length < 4) {
    throw new Error(`Workers AI returned too few recipes (${recipes.length})`);
  }

  const ingredientsRaw = Array.isArray(parsed.ingredients) ? parsed.ingredients : [];
  const ingredients: GeneratedIngredientStub[] = ingredientsRaw
    .map((row) => {
      if (!row || typeof row !== 'object') return null;
      const r = row as Record<string, unknown>;
      const id = String(r.id ?? '')
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '');
      const name = String(r.name ?? '').trim();
      if (!id || !name) return null;
      return {
        id,
        name,
        aisle: r.aisle ? String(r.aisle) : undefined,
        defaultUnit: r.defaultUnit ? String(r.defaultUnit) : undefined,
        category: r.category ? String(r.category) : undefined,
      };
    })
    .filter(Boolean) as GeneratedIngredientStub[];

  log.push(`Workers AI produced ${recipes.length} recipes (${ingredients.length} extra ingredient stubs).`);

  return {
    recipes,
    ingredients,
    source: 'workers-ai',
    model: WORKERS_AI_MODEL,
    log,
  };
}
