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

export function loadState(): AppPersistedState {
  if (typeof window === 'undefined') return emptyState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as AppPersistedState;
    if (!parsed || parsed.version !== STORAGE_VERSION) {
      return emptyState();
    }
    return {
      ...emptyState(),
      ...parsed,
      subscription: { ...DEFAULT_SUBSCRIPTION, ...parsed.subscription },
      trialCardVerified: Boolean(parsed.trialCardVerified),
    };
  } catch {
    return emptyState();
  }
}

export function saveState(state: AppPersistedState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // quota / private mode
  }
}

export function resetState(): AppPersistedState {
  const fresh = emptyState();
  saveState(fresh);
  return fresh;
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
      dislikedIngredientIds: [],
      availableEquipment: ['Oven', 'Skillet', 'Air Fryer', 'Stovetop', 'Blender'],
      weeklyBudgetUSD: 95,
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
      dislikedIngredientIds: ['mushrooms'],
      availableEquipment: ['Oven', 'Skillet', 'Stovetop', 'Instant Pot'],
      weeklyBudgetUSD: 55,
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
      dislikedIngredientIds: [],
      availableEquipment: ['Oven', 'Sheet Pan', 'Skillet', 'Stovetop', 'Instant Pot', 'Air Fryer'],
      weeklyBudgetUSD: 140,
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
