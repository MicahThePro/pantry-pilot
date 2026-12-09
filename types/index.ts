export type Unit = 'g' | 'oz' | 'ml' | 'cup' | 'tbsp' | 'tsp' | 'unit' | 'lb';

export type GroceryAisle =
  | 'Produce'
  | 'Meat & Seafood'
  | 'Dairy & Eggs'
  | 'Pantry & Dry Goods'
  | 'Spices & Oils'
  | 'Frozen';

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type DietaryTag =
  | 'high-protein'
  | 'vegetarian'
  | 'vegan'
  | 'gluten-free'
  | 'dairy-free'
  | 'nut-free'
  | 'low-carb'
  | 'budget';

export type Goal = 'cut' | 'bulk' | 'recomp' | 'budget-saver';
export type CookingStyle = 'variety' | 'strict-batch';
export type DaysToPrep = 3 | 5 | 7;
export type MealsPerDay = 2 | 3 | 4;
export type SpiceLevel = 'mild' | 'medium' | 'hot';

export interface CatalogFoodHit {
  id: string;
  name: string;
  source: 'local' | 'openfoodfacts' | 'themealdb';
  aisle?: GroceryAisle;
  category?: Ingredient['category'];
  brand?: string;
  /** Present when the hit is not already in the static local dictionary. */
  ingredient?: Ingredient;
}

export interface Ingredient {
  id: string;
  name: string;
  aisle: GroceryAisle;
  defaultUnit: Unit;
  /** Grams (or ml for liquids) per 1 defaultUnit when defaultUnit is volumetric/count. */
  gramsPerUnit: number;
  avgPricePerUnitUSD: number;
  /** 1 = shelf-stable, 10 = spoils very fast */
  perishability: number;
  category: 'protein' | 'produce' | 'grain' | 'dairy' | 'spice' | 'other';
  densityGPerMl?: number;
}

export interface IngredientRef {
  ingredientId: string;
  amount: number;
  unit: Unit;
  prepNote?: string;
}

export interface RecipeInstruction {
  stepNumber: number;
  text: string;
  timerMins?: number;
  isBatchable: boolean;
}

export interface Recipe {
  id: string;
  title: string;
  description: string;
  mealType: MealType;
  cuisine: string;
  prepTimeMins: number;
  cookTimeMins: number;
  servingsPerBatch: number;
  dietaryTags: DietaryTag[];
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
  ingredients: IngredientRef[];
  instructions: RecipeInstruction[];
  batchScalingNotes?: string;
}

export interface PantryItem {
  ingredientId: string;
  quantity: number;
  unit: Unit;
  expiresInDays?: number;
}

export interface UserProfile {
  goal: Goal;
  dailyTargets: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
  daysToPrep: DaysToPrep;
  mealsPerDay: MealsPerDay;
  dietaryRestrictions: string[];
  /** Free-text allergies (also mirrored into dislike filtering for the AI path). */
  allergies?: string[];
  dislikedIngredientIds: string[];
  /** Foods / flavors the user likes (free-text + resolved catalog ids). */
  likedFoods: string[];
  likedIngredientIds: string[];
  cuisinePreferences: string[];
  spiceLevel: SpiceLevel;
  /** Soft cap on prep+cook minutes per recipe (0 = no cap). */
  cookTimeCapMins: number;
  availableEquipment: string[];
  weeklyBudgetUSD: number;
  /** People eating the plan (scales batch servings / grocery). */
  householdSize?: number;
  pantryInventory: PantryItem[];
  cookingStyle: CookingStyle;
  displayName?: string;
  /** Dynamic catalog rows from Open Food Facts / TheMealDB (no API keys). */
  catalogIngredients?: Ingredient[];
  catalogRecipes?: Recipe[];
}

export interface MealSlot {
  id: string;
  dayIndex: number;
  mealType: MealType;
  recipeId: string;
  servings: number;
  usesExpiring: boolean;
}

export interface DayPlan {
  dayIndex: number;
  label: string;
  meals: MealSlot[];
}

export interface ConsolidatedGroceryItem {
  ingredientId: string;
  name: string;
  aisle: GroceryAisle;
  totalNeeded: number;
  pantryOwned: number;
  netToBuy: number;
  unit: Unit;
  displayAmount: string;
  estimatedPriceUSD: number;
  moneySavedUSD: number;
  recipeAttributions: string[];
  isPartialPackageRisk: boolean;
  packageHint?: string;
}

export interface BatchPrepStep {
  id: string;
  phase: 1 | 2 | 3;
  phaseLabel: string;
  text: string;
  timerMins?: number;
  recipeIds: string[];
  ingredientIds?: string[];
  completed?: boolean;
}

export type SubscriptionTier = 'TRIAL' | 'PRO_ACTIVE' | 'EXPIRED';

export interface SubscriptionState {
  tier: SubscriptionTier;
  trialDaysRemaining: number;
  plan?: 'monthly' | 'annual';
  mealsPlanned: number;
  grocerySavedUSD: number;
  wastePreventedLbs: number;
}

export interface CustomGroceryItem {
  id: string;
  name: string;
  estimatedPriceUSD: number;
  checked: boolean;
}

export interface AppPersistedState {
  version: number;
  profile: UserProfile | null;
  dayPlans: DayPlan[];
  checkedGroceryIds: string[];
  customGroceryItems: CustomGroceryItem[];
  subscription: SubscriptionState;
  onboardingComplete: boolean;
  /** Mock card collected; free trial is active. */
  trialCardVerified: boolean;
  demoPersona?: string;
}

export interface ScoredRecipe {
  recipe: Recipe;
  score: number;
  pantryMatch: number;
  synergy: number;
  macroBudgetFit: number;
  reasons: string[];
}

export interface MealEngineResult {
  dayPlans: DayPlan[];
  grocery: ConsolidatedGroceryItem[];
  batchSteps: BatchPrepStep[];
  weeklyMacros: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    fiber: number;
  };
  weeklyCostUSD: number;
  wasteEfficiencyPct: number;
  calculationLog: string[];
}
