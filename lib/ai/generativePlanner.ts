/**
 * Preference-aware deterministic generative planner.
 * Used when Workers AI is unavailable (local without AI binding, quota, network).
 * Builds recipes from ingredient templates — not by sampling the static recipe corpus.
 */

import { INGREDIENTS } from '@/data/ingredients';
import type {
  DietaryTag,
  Ingredient,
  MealType,
  Recipe,
  UserProfile,
} from '@/types';

interface PlannerResult {
  recipes: Recipe[];
  ingredients: Ingredient[];
  log: string[];
  source: 'generative-planner';
}

type ProteinPick = { id: string; name: string; tags: DietaryTag[] };
type BasePick = { id: string; name: string };
type VegPick = { id: string; name: string; prep?: string };

const CUISINE_FLAVORS: Record<string, { title: string; seasonings: string[]; note: string }> = {
  American: {
    title: 'Herb',
    seasonings: ['garlic', 'black-pepper', 'paprika', 'olive-oil'],
    note: 'simple salt-and-pepper roast with herbs',
  },
  Mexican: {
    title: 'Chili-Lime',
    seasonings: ['cumin', 'chili-powder', 'lime', 'cilantro', 'olive-oil'],
    note: 'cumin, chili, and fresh lime',
  },
  Italian: {
    title: 'Garlic-Herb',
    seasonings: ['garlic', 'oregano', 'olive-oil', 'tomato'],
    note: 'garlic, oregano, and olive oil',
  },
  Indian: {
    title: 'Warm Spice',
    seasonings: ['cumin', 'ginger', 'garlic', 'turmeric', 'onion'],
    note: 'cumin, ginger, and turmeric',
  },
  Chinese: {
    title: 'Ginger-Soy',
    seasonings: ['ginger', 'garlic', 'soy-sauce', 'onion'],
    note: 'ginger-garlic soy glaze',
  },
  Japanese: {
    title: 'Miso-Ginger',
    seasonings: ['ginger', 'soy-sauce', 'sesame-oil', 'onion'],
    note: 'light soy-ginger finish',
  },
  Thai: {
    title: 'Lime-Chili',
    seasonings: ['lime', 'garlic', 'ginger', 'cilantro', 'chili-powder'],
    note: 'bright lime and chili',
  },
  Mediterranean: {
    title: 'Lemon-Herb',
    seasonings: ['lemon', 'garlic', 'oregano', 'olive-oil'],
    note: 'lemon, garlic, and oregano',
  },
  Korean: {
    title: 'Sesame-Garlic',
    seasonings: ['garlic', 'ginger', 'soy-sauce', 'sesame-oil', 'onion'],
    note: 'sesame-garlic marinade',
  },
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length) % arr.length]!;
}

function shuffle<T>(rng: () => number, arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function hasAny(tags: string[], needles: string[]): boolean {
  const set = new Set(tags.map((t) => t.toLowerCase()));
  return needles.some((n) => set.has(n));
}

function filterDisliked(ids: string[], disliked: Set<string>): string[] {
  return ids.filter((id) => !disliked.has(id));
}

function proteinPool(profile: UserProfile, disliked: Set<string>): ProteinPick[] {
  const vegan = hasAny(profile.dietaryRestrictions, ['vegan']);
  const vegetarian = vegan || hasAny(profile.dietaryRestrictions, ['vegetarian']);
  const all: ProteinPick[] = [
    { id: 'chicken-breast', name: 'Chicken Breast', tags: ['high-protein'] },
    { id: 'chicken-thigh', name: 'Chicken Thighs', tags: ['high-protein'] },
    { id: 'ground-turkey', name: 'Ground Turkey', tags: ['high-protein'] },
    { id: 'salmon-fillet', name: 'Salmon', tags: ['high-protein'] },
    { id: 'shrimp', name: 'Shrimp', tags: ['high-protein'] },
    { id: 'eggs', name: 'Eggs', tags: ['high-protein', 'vegetarian'] },
    { id: 'greek-yogurt', name: 'Greek Yogurt', tags: ['high-protein', 'vegetarian'] },
    { id: 'cottage-cheese', name: 'Cottage Cheese', tags: ['high-protein', 'vegetarian'] },
    { id: 'tofu-firm', name: 'Firm Tofu', tags: ['high-protein', 'vegetarian', 'vegan'] },
    { id: 'tempeh', name: 'Tempeh', tags: ['high-protein', 'vegetarian', 'vegan'] },
    { id: 'chickpeas-canned', name: 'Chickpeas', tags: ['vegetarian', 'vegan', 'budget'] },
    { id: 'black-beans-canned', name: 'Black Beans', tags: ['vegetarian', 'vegan', 'budget'] },
    { id: 'lentils-dry', name: 'Lentils', tags: ['vegetarian', 'vegan', 'budget', 'high-protein'] },
    { id: 'tuna-canned', name: 'Tuna', tags: ['high-protein', 'budget'] },
  ];
  return all.filter((p) => {
    if (disliked.has(p.id)) return false;
    if (vegan && !p.tags.includes('vegan')) return false;
    if (vegetarian && !p.tags.includes('vegetarian') && !p.tags.includes('vegan')) return false;
    if (hasAny(profile.dietaryRestrictions, ['dairy-free']) && ['greek-yogurt', 'cottage-cheese'].includes(p.id)) {
      return false;
    }
    return true;
  });
}

function basePool(profile: UserProfile, disliked: Set<string>): BasePick[] {
  const gf = hasAny(profile.dietaryRestrictions, ['gluten-free']);
  const all: BasePick[] = [
    { id: 'rice-brown', name: 'Brown Rice' },
    { id: 'rice-jasmine', name: 'Jasmine Rice' },
    { id: 'quinoa', name: 'Quinoa' },
    { id: 'sweet-potato', name: 'Sweet Potato' },
    { id: 'potato', name: 'Potato' },
    { id: 'oats', name: 'Oats' },
    { id: 'pasta-whole-wheat', name: 'Whole-Wheat Pasta' },
    { id: 'tortilla-corn', name: 'Corn Tortillas' },
    { id: 'flour-tortilla', name: 'Flour Tortillas' },
    { id: 'bread-whole-wheat', name: 'Whole-Wheat Bread' },
  ];
  return all.filter((b) => {
    if (disliked.has(b.id)) return false;
    if (gf && ['pasta-whole-wheat', 'flour-tortilla', 'bread-whole-wheat', 'oats'].includes(b.id)) {
      return false;
    }
    return true;
  });
}

function vegPool(disliked: Set<string>): VegPick[] {
  const all: VegPick[] = [
    { id: 'broccoli', name: 'Broccoli', prep: 'florets' },
    { id: 'spinach', name: 'Spinach' },
    { id: 'bell-pepper', name: 'Bell Pepper', prep: 'sliced' },
    { id: 'zucchini', name: 'Zucchini', prep: 'sliced' },
    { id: 'carrot', name: 'Carrots', prep: 'diced' },
    { id: 'kale', name: 'Kale', prep: 'chopped' },
    { id: 'cabbage', name: 'Cabbage', prep: 'shredded' },
    { id: 'green-beans', name: 'Green Beans' },
    { id: 'mushrooms', name: 'Mushrooms', prep: 'sliced' },
    { id: 'tomato', name: 'Tomato', prep: 'diced' },
    { id: 'onion', name: 'Onion', prep: 'diced' },
    { id: 'cucumber', name: 'Cucumber', prep: 'sliced' },
  ];
  return all.filter((v) => !disliked.has(v.id));
}

function cuisineList(profile: UserProfile): string[] {
  const prefs = profile.cuisinePreferences?.length
    ? profile.cuisinePreferences
    : ['American', 'Mediterranean', 'Mexican'];
  return prefs.filter((c) => CUISINE_FLAVORS[c]).length
    ? prefs.filter((c) => CUISINE_FLAVORS[c])
    : ['American'];
}

function mealTypesNeeded(mealsPerDay: number): MealType[] {
  if (mealsPerDay === 2) return ['lunch', 'dinner'];
  if (mealsPerDay === 3) return ['breakfast', 'lunch', 'dinner'];
  return ['breakfast', 'lunch', 'dinner', 'snack'];
}

function spiceAdj(level: UserProfile['spiceLevel']): string {
  if (level === 'mild') return 'mild';
  if (level === 'hot') return 'spicy';
  return 'medium-heat';
}

function macroFor(
  profile: UserProfile,
  mealType: MealType
): Recipe['macrosPerServing'] {
  const meals = profile.mealsPerDay || 3;
  const cal = profile.dailyTargets.calories / meals;
  const protein = profile.dailyTargets.protein / meals;
  const carbs = profile.dailyTargets.carbs / meals;
  const fat = profile.dailyTargets.fat / meals;
  const factor =
    mealType === 'breakfast' ? 0.9 : mealType === 'snack' ? 0.55 : mealType === 'dinner' ? 1.1 : 1;
  return {
    calories: Math.round(cal * factor),
    protein: Math.round(protein * factor),
    carbs: Math.round(carbs * factor),
    fat: Math.round(fat * factor),
    fiber: Math.round(8 * factor),
  };
}

function buildRecipe(opts: {
  index: number;
  mealType: MealType;
  cuisine: string;
  protein: ProteinPick;
  base: BasePick;
  vegs: VegPick[];
  profile: UserProfile;
  pantryIds: Set<string>;
}): Recipe {
  const flavor = CUISINE_FLAVORS[opts.cuisine] ?? CUISINE_FLAVORS.American!;
  const spice = spiceAdj(opts.profile.spiceLevel);
  const cookCap = opts.profile.cookTimeCapMins > 0 ? opts.profile.cookTimeCapMins : 45;
  const prepTimeMins = Math.min(20, Math.max(8, Math.round(cookCap * 0.3)));
  const cookTimeMins = Math.min(cookCap - prepTimeMins, opts.mealType === 'breakfast' ? 15 : 25);

  const titleParts = [flavor.title, opts.protein.name];
  if (opts.mealType === 'breakfast' && opts.protein.id === 'eggs') {
    titleParts[0] = opts.cuisine === 'Mexican' ? 'Ranchero' : 'Skillet';
  }
  const title = `${titleParts.join(' ')} ${opts.mealType === 'breakfast' ? 'Bowl' : opts.mealType === 'snack' ? 'Plate' : '& ' + opts.base.name}`.replace(
    /\s+/g,
    ' '
  );

  const seasonings = filterDisliked(flavor.seasonings, new Set(opts.profile.dislikedIngredientIds));
  const ingredients: Recipe['ingredients'] = [];

  const proteinAmount =
    opts.protein.id === 'eggs'
      ? 4
      : opts.protein.id.includes('yogurt') || opts.protein.id.includes('cottage')
        ? 300
        : 500;
  const proteinUnit = opts.protein.id === 'eggs' ? 'unit' : 'g';

  ingredients.push({
    ingredientId: opts.protein.id,
    amount: proteinAmount,
    unit: proteinUnit as 'g' | 'unit',
    prepNote: opts.pantryIds.has(opts.protein.id) ? 'from pantry' : undefined,
  });

  if (opts.mealType !== 'snack') {
    ingredients.push({
      ingredientId: opts.base.id,
      amount: opts.base.id.includes('tortilla') || opts.base.id.includes('bread') ? 4 : 300,
      unit: opts.base.id.includes('tortilla') || opts.base.id.includes('bread') ? 'unit' : 'g',
    });
  }

  for (const veg of opts.vegs.slice(0, 2)) {
    ingredients.push({
      ingredientId: veg.id,
      amount: veg.id === 'bell-pepper' || veg.id === 'onion' || veg.id === 'zucchini' ? 2 : 200,
      unit: veg.id === 'bell-pepper' || veg.id === 'onion' || veg.id === 'zucchini' ? 'unit' : 'g',
      prepNote: veg.prep,
    });
  }

  for (const s of seasonings.slice(0, 4)) {
    const unit = ['olive-oil', 'soy-sauce', 'sesame-oil'].includes(s)
      ? 'tbsp'
      : ['lemon', 'lime', 'onion', 'garlic', 'tomato'].includes(s)
        ? 'unit'
        : 'tsp';
    const amount = unit === 'tbsp' ? 2 : unit === 'unit' ? (s === 'garlic' ? 3 : 1) : 1;
    if (!ingredients.some((i) => i.ingredientId === s)) {
      ingredients.push({ ingredientId: s, amount, unit: unit as 'tsp' | 'tbsp' | 'unit' });
    }
  }

  const tags = new Set<DietaryTag>(opts.protein.tags);
  if (hasAny(opts.profile.dietaryRestrictions, ['gluten-free'])) tags.add('gluten-free');
  if (hasAny(opts.profile.dietaryRestrictions, ['dairy-free'])) tags.add('dairy-free');
  if (opts.profile.goal === 'budget-saver') tags.add('budget');

  const equipment =
    opts.profile.availableEquipment?.length > 0
      ? opts.profile.availableEquipment.slice(0, 3)
      : ['Oven', 'Stovetop', 'Skillet'];

  const id = `ai-gen-${opts.mealType}-${opts.index}-${opts.protein.id}-${opts.base.id}`.slice(0, 64);

  return {
    id,
    title,
    description: `A ${spice} ${opts.cuisine.toLowerCase()}-style ${opts.mealType} with ${flavor.note}. Built for batch prep and leftover-friendly grocery overlap.`,
    mealType: opts.mealType,
    cuisine: opts.cuisine,
    prepTimeMins,
    cookTimeMins: Math.max(5, cookTimeMins),
    servingsPerBatch: opts.profile.cookingStyle === 'strict-batch' ? 5 : 4,
    dietaryTags: Array.from(tags),
    equipment,
    storage: {
      fridgeDays: 4,
      freezerFriendly: opts.mealType !== 'breakfast' || opts.protein.id !== 'eggs',
      reheatInstructions: 'Microwave covered until hot, stirring once.',
    },
    macrosPerServing: macroFor(opts.profile, opts.mealType),
    ingredients,
    instructions: [
      {
        stepNumber: 1,
        text: `Prep ${opts.vegs.map((v) => v.name.toLowerCase()).join(' and ')} and portion ${opts.protein.name.toLowerCase()}.`,
        isBatchable: true,
      },
      {
        stepNumber: 2,
        text: `Cook ${opts.protein.name.toLowerCase()} with ${flavor.note}; cook ${opts.base.name.toLowerCase()} alongside.`,
        timerMins: Math.max(8, cookTimeMins - 5),
        isBatchable: true,
      },
      {
        stepNumber: 3,
        text: 'Assemble bowls/containers, cool, label, and refrigerate.',
        isBatchable: true,
      },
    ],
    batchScalingNotes: 'Double protein and veg together; keep grains in one pot.',
  };
}

function ensureIngredientExists(id: string): Ingredient | null {
  return INGREDIENTS.find((i) => i.id === id) ?? null;
}

/**
 * Generate a varied recipe pool from full user preferences (no static recipe DB sampling).
 */
export function generateRecipesFromPreferences(profile: UserProfile, seedExtra = ''): PlannerResult {
  const log: string[] = [];
  const seed = hashSeed(
    [
      profile.goal,
      profile.daysToPrep,
      profile.mealsPerDay,
      profile.weeklyBudgetUSD,
      profile.spiceLevel,
      (profile.dietaryRestrictions ?? []).join(','),
      (profile.allergies ?? []).join(','),
      (profile.cuisinePreferences ?? []).join(','),
      (profile.likedFoods ?? []).join(','),
      (profile.dislikedIngredientIds ?? []).join(','),
      seedExtra || String(Date.now() % 100000),
    ].join('|')
  );
  const rng = mulberry32(seed);
  const disliked = new Set(profile.dislikedIngredientIds ?? []);
  for (const a of profile.allergies ?? []) {
    const needle = a.toLowerCase().replace(/\s+/g, '-');
    for (const ing of INGREDIENTS) {
      if (ing.id.includes(needle) || ing.name.toLowerCase().includes(a.toLowerCase())) {
        disliked.add(ing.id);
      }
    }
  }

  const proteins = shuffle(rng, proteinPool(profile, disliked));
  const bases = shuffle(rng, basePool(profile, disliked));
  const vegs = shuffle(rng, vegPool(disliked));
  const cuisines = shuffle(rng, cuisineList(profile));
  const types = mealTypesNeeded(profile.mealsPerDay);
  const pantryIds = new Set(profile.pantryInventory.map((p) => p.ingredientId));

  // Prefer pantry proteins first
  proteins.sort((a, b) => Number(pantryIds.has(b.id)) - Number(pantryIds.has(a.id)));

  const slots = profile.daysToPrep * profile.mealsPerDay;
  const target = Math.min(16, Math.max(8, Math.ceil(slots * 0.9) + 2));
  const recipes: Recipe[] = [];
  const usedTitles = new Set<string>();

  log.push(
    `Generative planner seed ${seed}: building ${target} recipes from preferences (not the static recipe DB)…`
  );

  if (!proteins.length || !bases.length || !vegs.length) {
    log.push('WARN: preference filters left too few building blocks.');
    return { recipes: [], ingredients: [], log, source: 'generative-planner' };
  }

  for (let i = 0; i < target; i++) {
    const mealType = types[i % types.length]!;
    let protein = proteins[i % proteins.length]!;
    let base = bases[i % bases.length]!;

    if (mealType === 'breakfast') {
      const breakfastFriendly = proteins.filter((p) =>
        ['eggs', 'greek-yogurt', 'cottage-cheese', 'tofu-firm', 'oats'].includes(p.id) ||
        p.tags.includes('vegetarian')
      );
      if (breakfastFriendly.length) protein = breakfastFriendly[i % breakfastFriendly.length]!;
      const oat = bases.find((b) => b.id === 'oats');
      if (oat && rng() > 0.4) base = oat;
    }

    if (mealType === 'snack') {
      protein =
        proteins.find((p) => ['greek-yogurt', 'cottage-cheese', 'chickpeas-canned', 'tuna-canned'].includes(p.id)) ??
        protein;
    }

    const cuisine = cuisines[i % cuisines.length]!;
    const vegPair = [vegs[i % vegs.length]!, vegs[(i + 3) % vegs.length]!];

    // Boost liked foods into the mix when possible
    for (const liked of profile.likedIngredientIds ?? []) {
      if (disliked.has(liked)) continue;
      if (proteins.some((p) => p.id === liked) && rng() > 0.5) {
        protein = proteins.find((p) => p.id === liked) ?? protein;
      }
    }

    const recipe = buildRecipe({
      index: i,
      mealType,
      cuisine,
      protein,
      base,
      vegs: vegPair,
      profile,
      pantryIds,
    });

    if (usedTitles.has(recipe.title)) {
      recipe.title = `${recipe.title} (${cuisine})`;
      recipe.id = `${recipe.id}-${cuisine.toLowerCase()}`.slice(0, 64);
    }
    usedTitles.add(recipe.title);
    recipes.push(recipe);
  }

  // Collect any missing ingredient stubs (should be rare — templates use known IDs)
  const needed = new Set<string>();
  for (const r of recipes) {
    for (const ref of r.ingredients) needed.add(ref.ingredientId);
  }
  const ingredients: Ingredient[] = [];
  for (const id of needed) {
    if (!ensureIngredientExists(id)) {
      // Skip unknown seasoning aliases by remapping in-place is handled via known IDs only
      // Drop refs that don't exist from recipes
    }
  }

  // Drop seasoning IDs that aren't in the catalog (e.g. turmeric, sesame-oil, green-onion may be missing)
  const known = new Set(INGREDIENTS.map((i) => i.id));
  for (const recipe of recipes) {
    recipe.ingredients = recipe.ingredients.filter((ref) => known.has(ref.ingredientId));
    // Ensure still >= 2 ingredients
    if (recipe.ingredients.length < 2) {
      recipe.ingredients.push(
        { ingredientId: 'olive-oil', amount: 1, unit: 'tbsp' },
        { ingredientId: 'onion', amount: 1, unit: 'unit', prepNote: 'diced' }
      );
      recipe.ingredients = recipe.ingredients.filter((ref) => known.has(ref.ingredientId));
    }
  }

  log.push(`Generative planner created ${recipes.length} unique recipes.`);
  return { recipes, ingredients, log, source: 'generative-planner' };
}

/** Tiny last-resort: a few local catalog recipes if even the generative planner fails mid-flow. */
export function tinyStaticFallbackPool(profile: UserProfile): Recipe[] {
  // Lazy require to avoid making the static DB the default path.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { RECIPES } = require('@/data/recipes') as typeof import('@/data/recipes');
  const disliked = new Set(profile.dislikedIngredientIds ?? []);
  const vegan = hasAny(profile.dietaryRestrictions, ['vegan']);
  const vegetarian = vegan || hasAny(profile.dietaryRestrictions, ['vegetarian']);

  return (RECIPES as Recipe[])
    .filter((r) => {
      if (r.ingredients.some((i) => disliked.has(i.ingredientId))) return false;
      if (vegan && !r.dietaryTags.includes('vegan')) return false;
      if (vegetarian && !r.dietaryTags.includes('vegetarian') && !r.dietaryTags.includes('vegan')) {
        return false;
      }
      return true;
    })
    .slice(0, 12);
}

// silence unused pick in some builds
void pick;
