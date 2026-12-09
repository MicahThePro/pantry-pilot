import type {
  AppPersistedState,
  DayPlan,
  SubscriptionState,
  UserProfile,
} from '@/types';

export const STORAGE_KEY = 'pantrypilot.v1';
export const STORAGE_VERSION = 1;

export const DEFAULT_SUBSCRIPTION: SubscriptionState = {
  tier: 'TRIAL',
  trialDaysRemaining: 30,
  mealsPlanned: 0,
  grocerySavedUSD: 0,
  wastePreventedLbs: 0,
};

export function emptyState(): AppPersistedState {
  return {
    version: STORAGE_VERSION,
    profile: null,
    dayPlans: [],
    checkedGroceryIds: [],
    customGroceryItems: [],
    subscription: { ...DEFAULT_SUBSCRIPTION },
    onboardingComplete: false,
    trialCardVerified: false,
  };
}

/** @deprecated Account state is persisted via the Cloudflare Worker + D1 API. */
export function loadState(): AppPersistedState {
  return emptyState();
}

/** @deprecated Account state is persisted via the Cloudflare Worker + D1 API. */
export function saveState(state: AppPersistedState): void {
  void state;
  // no-op — kept for transitional imports
}

export function resetState(): AppPersistedState {
  return emptyState();
}

export type DemoPersonaId = 'gym-bro' | 'veg-student' | 'family-batch';

export const DEMO_PERSONAS: Record<
  DemoPersonaId,
  { label: string; profile: UserProfile }
> = {
  'gym-bro': {
    label: 'Busy Gym Bro ($95/wk)',
    profile: {
      displayName: 'Gym Bro',
      goal: 'bulk',
      dailyTargets: { calories: 2800, protein: 180, carbs: 300, fat: 80 },
      daysToPrep: 5,
      mealsPerDay: 4,
      dietaryRestrictions: ['high-protein'],
      allergies: [],
      dislikedIngredientIds: [],
      likedFoods: ['chicken', 'eggs', 'rice'],
      likedIngredientIds: ['chicken-breast', 'eggs'],
      cuisinePreferences: ['American', 'Mexican'],
      spiceLevel: 'medium',
      cookTimeCapMins: 45,
      availableEquipment: ['Oven', 'Skillet', 'Air Fryer', 'Stovetop', 'Blender'],
      weeklyBudgetUSD: 95,
      householdSize: 1,
      cookingStyle: 'variety',
      pantryInventory: [
        { ingredientId: 'chicken-breast', quantity: 500, unit: 'g', expiresInDays: 2 },
        { ingredientId: 'eggs', quantity: 6, unit: 'unit', expiresInDays: 8 },
        { ingredientId: 'spinach', quantity: 100, unit: 'g', expiresInDays: 2 },
        { ingredientId: 'rice-brown', quantity: 400, unit: 'g' },
        { ingredientId: 'oats', quantity: 300, unit: 'g' },
        { ingredientId: 'greek-yogurt', quantity: 500, unit: 'g', expiresInDays: 4 },
      ],
    },
  },
  'veg-student': {
    label: 'Vegetarian Budget Student ($55/wk)',
    profile: {
      displayName: 'Budget Student',
      goal: 'budget-saver',
      dailyTargets: { calories: 2000, protein: 100, carbs: 250, fat: 60 },
      daysToPrep: 5,
      mealsPerDay: 3,
      dietaryRestrictions: ['vegetarian'],
      allergies: [],
      dislikedIngredientIds: ['mushrooms'],
      likedFoods: ['chickpeas', 'tofu', 'rice'],
      likedIngredientIds: ['chickpeas-canned', 'tofu-firm'],
      cuisinePreferences: ['Indian', 'Mediterranean'],
      spiceLevel: 'mild',
      cookTimeCapMins: 40,
      availableEquipment: ['Oven', 'Skillet', 'Stovetop', 'Instant Pot'],
      weeklyBudgetUSD: 55,
      householdSize: 1,
      cookingStyle: 'strict-batch',
      pantryInventory: [
        { ingredientId: 'chickpeas-canned', quantity: 400, unit: 'g' },
        { ingredientId: 'black-beans-canned', quantity: 200, unit: 'g' },
        { ingredientId: 'rice-jasmine', quantity: 500, unit: 'g' },
        { ingredientId: 'onion', quantity: 2, unit: 'unit' },
        { ingredientId: 'spinach', quantity: 80, unit: 'g', expiresInDays: 1 },
        { ingredientId: 'tofu-firm', quantity: 300, unit: 'g', expiresInDays: 3 },
      ],
    },
  },
  'family-batch': {
    label: 'Family Batch Prep',
    profile: {
      displayName: 'Family Prep',
      goal: 'recomp',
      dailyTargets: { calories: 2200, protein: 140, carbs: 220, fat: 70 },
      daysToPrep: 7,
      mealsPerDay: 3,
      dietaryRestrictions: [],
      allergies: [],
      dislikedIngredientIds: [],
      likedFoods: ['chicken', 'pasta', 'sheet pan'],
      likedIngredientIds: ['chicken-thigh'],
      cuisinePreferences: ['American', 'Italian', 'Mexican'],
      spiceLevel: 'medium',
      cookTimeCapMins: 60,
      availableEquipment: ['Oven', 'Sheet Pan', 'Skillet', 'Stovetop', 'Instant Pot', 'Air Fryer'],
      weeklyBudgetUSD: 140,
      householdSize: 4,
      cookingStyle: 'strict-batch',
      pantryInventory: [
        { ingredientId: 'chicken-thigh', quantity: 800, unit: 'g', expiresInDays: 2 },
        { ingredientId: 'bell-pepper', quantity: 3, unit: 'unit', expiresInDays: 3 },
        { ingredientId: 'cilantro', quantity: 20, unit: 'g', expiresInDays: 2 },
        { ingredientId: 'potato', quantity: 4, unit: 'unit' },
        { ingredientId: 'olive-oil', quantity: 10, unit: 'tbsp' },
      ],
    },
  },
};

export function applyTrialDay(subscription: SubscriptionState, day: number): SubscriptionState {
  if (day <= 0) {
    return { ...subscription, trialDaysRemaining: 30, tier: 'TRIAL' };
  }
  if (day >= 31) {
    return { ...subscription, trialDaysRemaining: 0, tier: 'EXPIRED' };
  }
  const remaining = Math.max(0, 30 - (day - 1));
  return {
    ...subscription,
    trialDaysRemaining: remaining,
    tier: remaining <= 0 ? 'EXPIRED' : 'TRIAL',
  };
}

export type { DayPlan, UserProfile };
