'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getRecipe } from '@/data/recipes';
import { fetchAiMealPool } from '@/lib/ai/fetchAiMeals';
import {
  hydrateCatalogFromProfile,
  snapshotCatalogIngredients,
  snapshotCatalogRecipes,
} from '@/lib/catalog';
import {
  aggregateGrocery,
  estimateWastePreventedLbs,
  generateBatchTimeline,
  generateMealPlan,
} from '@/lib/mealEngine';
import { sanitizeProfileTargets } from '@/lib/nutrition';
import {
  fetchSession,
  signIn as authSignIn,
  signInWithMicrosoft as authSignInWithMicrosoft,
  signOut as authSignOut,
  signUp as authSignUp,
  type AuthResult,
  type AuthSession,
} from '@/lib/auth';
import {
  apiActivatePro,
  apiActivateTrial,
  apiPutFullState,
  apiResetState,
  apiSimulateTrialDay,
} from '@/lib/api';
import {
  DEMO_PERSONAS,
  emptyState,
  type DemoPersonaId,
} from '@/lib/storage';
import { normalizeToIngredientDefault } from '@/lib/unitConverter';
import type {
  AppPersistedState,
  BatchPrepStep,
  ConsolidatedGroceryItem,
  CustomGroceryItem,
  DayPlan,
  MealSlot,
  SubscriptionState,
  UserProfile,
} from '@/types';

/** Stable auth machine — gates must not redirect until past `loading`. */
export type AuthStatus = 'loading' | 'authenticated' | 'anonymous' | 'error';

interface AppContextValue {
  hydrated: boolean;
  /** Prefer this over inferring from session during bootstrap (prevents path flicker). */
  authStatus: AuthStatus;
  authError: string | null;
  refreshSession: () => Promise<void>;
  session: AuthSession | null;
  profile: UserProfile | null;
  dayPlans: DayPlan[];
  grocery: ConsolidatedGroceryItem[];
  batchSteps: BatchPrepStep[];
  checkedGroceryIds: Set<string>;
  customGroceryItems: CustomGroceryItem[];
  subscription: SubscriptionState;
  onboardingComplete: boolean;
  trialCardVerified: boolean;
  calculationLog: string[];
  /** Last plan generation path: workers-ai | generative-planner | tiny-static-fallback */
  mealPlanSource: string | null;
  weeklyCostUSD: number;
  wasteEfficiencyPct: number;
  setProfile: (p: UserProfile) => void;
  generatePlan: (
    profile?: UserProfile,
    options?: { onProgress?: (message: string) => void }
  ) => Promise<string[]>;
  updateMealSlot: (slotId: string, patch: Partial<MealSlot>) => void;
  swapMeal: (slotId: string, recipeId: string) => void;
  toggleGroceryChecked: (ingredientId: string) => void;
  markHaveThis: (ingredientId: string) => void;
  addCustomGrocery: (name: string, price: number) => void;
  toggleCustomGrocery: (id: string) => void;
  toggleBatchStep: (id: string) => void;
  markDayCooked: (dayIndex: number) => void;
  loadDemo: (persona?: DemoPersonaId) => void;
  simulateTrialDay: (day: 1 | 28 | 31) => void;
  activatePro: (plan: 'monthly' | 'annual') => void;
  startFreeTrial: () => Promise<void>;
  signUp: (input: { name: string; email: string; password: string }) => Promise<AuthResult>;
  signIn: (input: { email: string; password: string }) => Promise<AuthResult>;
  signInWithMicrosoft: () => Promise<AuthResult>;
  applyAuthResult: (result: Extract<AuthResult, { ok: true }>) => void;
  signOut: () => Promise<void>;
  resetAll: () => Promise<void>;
  setOnboardingComplete: (v: boolean) => void;
  locked: boolean;
}

const AppContext = createContext<AppContextValue | null>(null);

function recomputeDerived(
  dayPlans: DayPlan[],
  profile: UserProfile | null
): {
  grocery: ConsolidatedGroceryItem[];
  batchSteps: BatchPrepStep[];
  weeklyCostUSD: number;
  wasteEfficiencyPct: number;
} {
  if (!profile || dayPlans.length === 0) {
    return { grocery: [], batchSteps: [], weeklyCostUSD: 0, wasteEfficiencyPct: 100 };
  }
  const grocery = aggregateGrocery(dayPlans, profile.pantryInventory);
  const batchSteps = generateBatchTimeline(dayPlans);
  const weeklyCostUSD = grocery.reduce((s, g) => s + (g.netToBuy > 0 ? g.estimatedPriceUSD : 0), 0);
  const totalNeeded = grocery.reduce((s, g) => s + g.totalNeeded, 0);
  const owned = grocery.reduce((s, g) => s + Math.min(g.pantryOwned, g.totalNeeded), 0);
  const wasteEfficiencyPct = totalNeeded > 0 ? Math.round((owned / totalNeeded) * 1000) / 10 : 100;
  return { grocery, batchSteps, weeklyCostUSD, wasteEfficiencyPct };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading');
  const [authError, setAuthError] = useState<string | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [state, setState] = useState<AppPersistedState>(emptyState);
  const [calculationLog, setCalculationLog] = useState<string[]>([]);
  const [mealPlanSource, setMealPlanSource] = useState<string | null>(null);
  const [batchCompleted, setBatchCompleted] = useState<Set<string>>(new Set());
  const skipNextPersist = useRef(true);
  const persistTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydrateGen = useRef(0);

  const queuePersist = useCallback((next: AppPersistedState) => {
    if (!session) return;
    if (persistTimer.current) clearTimeout(persistTimer.current);
    persistTimer.current = setTimeout(() => {
      void apiPutFullState(next);
    }, 350);
  }, [session]);

  const applyHydratedSession = useCallback(async (sess: AuthSession, rawState: AppPersistedState) => {
    skipNextPersist.current = true;
    const hydratedState = rawState.profile
      ? {
          ...rawState,
          profile: sanitizeProfileTargets(rawState.profile),
        }
      : rawState;
    hydrateCatalogFromProfile(hydratedState.profile);
    // Repair zero macros on catalog recipes restored from D1.
    if (hydratedState.profile?.catalogRecipes?.length) {
      const { ensureRecipeMacros } = await import('@/lib/nutrition');
      const { registerRecipes } = await import('@/lib/catalog');
      const fixed = hydratedState.profile.catalogRecipes.map((r) => ensureRecipeMacros(r));
      registerRecipes(fixed);
      hydratedState.profile = {
        ...hydratedState.profile,
        catalogRecipes: fixed,
      };
    }
    setSession(sess);
    setState(hydratedState);
    setAuthStatus('authenticated');
    setAuthError(null);
  }, []);

  const refreshSession = useCallback(async () => {
    const gen = ++hydrateGen.current;
    setAuthStatus((prev) => (prev === 'authenticated' ? prev : 'loading'));
    setAuthError(null);
    const result = await fetchSession();
    if (gen !== hydrateGen.current) return;

    if (result.ok && result.session && result.state) {
      await applyHydratedSession(result.session, result.state);
      setHydrated(true);
      return;
    }
    if (result.ok && result.session === null) {
      // Confirmed anonymous (401) — only clear if we are not mid sign-in.
      setSession(null);
      setState(emptyState());
      setAuthStatus('anonymous');
      setAuthError(null);
      setHydrated(true);
      return;
    }
    // Network / CORS / 5xx: do NOT flip authenticated → anonymous (path flicker).
    const message = !result.ok ? result.error : 'Session check failed';
    setAuthError(message);
    setAuthStatus((prev) => (prev === 'authenticated' ? 'authenticated' : 'error'));
    setHydrated(true);
  }, [applyHydratedSession]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    if (!hydrated) return;
    if (skipNextPersist.current) {
      skipNextPersist.current = false;
      return;
    }
    queuePersist(state);
  }, [state, hydrated, queuePersist]);

  useEffect(() => {
    return () => {
      if (persistTimer.current) clearTimeout(persistTimer.current);
    };
  }, []);

  const derived = useMemo(
    () => recomputeDerived(state.dayPlans, state.profile),
    [state.dayPlans, state.profile]
  );

  const batchSteps = useMemo(
    () =>
      derived.batchSteps.map((s) => ({
        ...s,
        completed: batchCompleted.has(s.id),
      })),
    [derived.batchSteps, batchCompleted]
  );

  const persist = useCallback((patch: Partial<AppPersistedState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const generatePlan = useCallback(
    async (
      profileOverride?: UserProfile,
      options?: { onProgress?: (message: string) => void }
    ) => {
      const base = profileOverride ?? state.profile;
      if (!base) return [];

      const normalized = sanitizeProfileTargets({
        ...base,
        allergies: base.allergies ?? [],
        householdSize: base.householdSize ?? 1,
        likedFoods: base.likedFoods ?? [],
        likedIngredientIds: base.likedIngredientIds ?? [],
        cuisinePreferences: base.cuisinePreferences ?? [],
        spiceLevel: base.spiceLevel ?? 'medium',
        cookTimeCapMins: base.cookTimeCapMins ?? 45,
      });

      options?.onProgress?.('Reading your preferences (diet, allergies, pantry, budget)…');
      hydrateCatalogFromProfile(normalized);
      const aiPool = await fetchAiMealPool(normalized, { onProgress: options?.onProgress });

      // AI / generative recipes only — engines handle scoring, grocery, batch, macros.
      options?.onProgress?.('Scoring pantry match, leftovers, and daily targets…');
      const result = generateMealPlan(normalized, { recipes: aiPool.recipes });

      // Re-snapshot after mealEngine re-registers ingredient-based macros.
      const profile: UserProfile = {
        ...normalized,
        catalogIngredients: snapshotCatalogIngredients(),
        catalogRecipes: snapshotCatalogRecipes(),
      };
      hydrateCatalogFromProfile(profile);

      options?.onProgress?.('Building grocery list + batch-prep timeline…');
      const saved = result.grocery.reduce((s, g) => s + g.moneySavedUSD, 0);
      const waste = estimateWastePreventedLbs(result.grocery);
      const meals = result.dayPlans.reduce((s, d) => s + d.meals.length, 0);
      const calculationLog = [
        ...aiPool.log,
        `Plan source: ${aiPool.source}`,
        ...result.calculationLog,
      ];
      setCalculationLog(calculationLog);
      setMealPlanSource(aiPool.source);
      setBatchCompleted(new Set());
      setState((prev) => ({
        ...prev,
        profile,
        dayPlans: result.dayPlans,
        checkedGroceryIds: [],
        onboardingComplete: true,
        subscription: {
          ...prev.subscription,
          mealsPlanned: prev.subscription.mealsPlanned + meals,
          grocerySavedUSD: Math.round((prev.subscription.grocerySavedUSD + saved) * 100) / 100,
          wastePreventedLbs: Math.round((prev.subscription.wastePreventedLbs + waste) * 10) / 10,
        },
      }));
      return calculationLog;
    },
    [state.profile]
  );

  const setProfile = useCallback(
    (p: UserProfile) => {
      persist({ profile: sanitizeProfileTargets(p) });
    },
    [persist]
  );

  const updateMealSlot = useCallback(
    (slotId: string, patch: Partial<MealSlot>) => {
      if (state.subscription.tier === 'EXPIRED') return;
      setState((prev) => ({
        ...prev,
        dayPlans: prev.dayPlans.map((day) => ({
          ...day,
          meals: day.meals.map((m) => (m.id === slotId ? { ...m, ...patch } : m)),
        })),
      }));
    },
    [state.subscription.tier]
  );

  const swapMeal = useCallback(
    (slotId: string, recipeId: string) => {
      updateMealSlot(slotId, { recipeId, usesExpiring: false });
    },
    [updateMealSlot]
  );

  const toggleGroceryChecked = useCallback((ingredientId: string) => {
    setState((prev) => {
      const set = new Set(prev.checkedGroceryIds);
      if (set.has(ingredientId)) set.delete(ingredientId);
      else set.add(ingredientId);
      return { ...prev, checkedGroceryIds: Array.from(set) };
    });
  }, []);

  const markHaveThis = useCallback(
    (ingredientId: string) => {
      setState((prev) => {
        if (!prev.profile) return prev;
        const item = derived.grocery.find((g) => g.ingredientId === ingredientId);
        if (!item) return prev;
        const pantry = [...prev.profile.pantryInventory];
        const idx = pantry.findIndex((p) => p.ingredientId === ingredientId);
        if (idx >= 0) {
          pantry[idx] = {
            ...pantry[idx],
            quantity: pantry[idx].quantity + item.netToBuy,
          };
        } else {
          pantry.push({
            ingredientId,
            quantity: item.totalNeeded,
            unit: item.unit,
          });
        }
        return {
          ...prev,
          profile: { ...prev.profile, pantryInventory: pantry },
        };
      });
    },
    [derived.grocery]
  );

  const addCustomGrocery = useCallback((name: string, price: number) => {
    const id = `custom-${Date.now()}`;
    setState((prev) => ({
      ...prev,
      customGroceryItems: [
        ...prev.customGroceryItems,
        { id, name, estimatedPriceUSD: price, checked: false },
      ],
    }));
  }, []);

  const toggleCustomGrocery = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      customGroceryItems: prev.customGroceryItems.map((c) =>
        c.id === id ? { ...c, checked: !c.checked } : c
      ),
    }));
  }, []);

  const toggleBatchStep = useCallback((id: string) => {
    setBatchCompleted((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const markDayCooked = useCallback((dayIndex: number) => {
    setState((prev) => {
      if (!prev.profile) return prev;
      const day = prev.dayPlans.find((d) => d.dayIndex === dayIndex);
      if (!day) return prev;
      const pantry = prev.profile.pantryInventory.map((p) => ({ ...p }));
      for (const meal of day.meals) {
        const recipe = getRecipe(meal.recipeId);
        const scale = meal.servings / recipe.servingsPerBatch;
        for (const ref of recipe.ingredients) {
          const idx = pantry.findIndex((p) => p.ingredientId === ref.ingredientId);
          if (idx < 0) continue;
          const used = normalizeToIngredientDefault(
            ref.amount * scale,
            ref.unit,
            ref.ingredientId
          ).amount;
          pantry[idx] = {
            ...pantry[idx],
            quantity: Math.max(0, pantry[idx].quantity - used),
          };
        }
      }
      return {
        ...prev,
        profile: { ...prev.profile, pantryInventory: pantry },
      };
    });
  }, []);

  const loadDemo = useCallback((persona: DemoPersonaId = 'gym-bro') => {
    const demo = DEMO_PERSONAS[persona];
    hydrateCatalogFromProfile(demo.profile);
    const log = generateMealPlan(demo.profile);
    setCalculationLog(log.calculationLog);
    setMealPlanSource('catalog');
    setBatchCompleted(new Set());
    setState({
      ...emptyState(),
      profile: demo.profile,
      dayPlans: log.dayPlans,
      onboardingComplete: true,
      trialCardVerified: true,
      demoPersona: persona,
      subscription: {
        ...emptyState().subscription,
        mealsPlanned: log.dayPlans.reduce((s, d) => s + d.meals.length, 0),
        grocerySavedUSD: log.grocery.reduce((s, g) => s + g.moneySavedUSD, 0),
        wastePreventedLbs: estimateWastePreventedLbs(log.grocery),
      },
    });
  }, []);

  const simulateTrialDay = useCallback((day: 1 | 28 | 31) => {
    void (async () => {
      const result = await apiSimulateTrialDay(day);
      if (result.ok) {
        setState((cur) => ({ ...cur, subscription: result.data.subscription }));
      }
    })();
  }, []);

  const activatePro = useCallback((plan: 'monthly' | 'annual') => {
    setState((prev) => ({
      ...prev,
      subscription: {
        ...prev.subscription,
        tier: 'PRO_ACTIVE',
        trialDaysRemaining: 0,
        plan,
      },
    }));
    void apiActivatePro(plan);
  }, []);

  const startFreeTrial = useCallback(async () => {
    const result = await apiActivateTrial();
    if (result.ok) {
      skipNextPersist.current = true;
      setState((prev) => ({
        ...prev,
        trialCardVerified: result.data.trialCardVerified,
        subscription: result.data.subscription,
      }));
      return;
    }
    // Optimistic local fallback if API briefly unavailable after signup.
    setState((prev) => ({
      ...prev,
      trialCardVerified: true,
      subscription: {
        ...prev.subscription,
        tier: 'TRIAL',
        trialDaysRemaining: 30,
      },
    }));
  }, []);

  const applyAuthResult = useCallback((result: Extract<AuthResult, { ok: true }>) => {
    skipNextPersist.current = true;
    hydrateGen.current += 1; // invalidate in-flight refresh that could wipe the new session
    const next = result.state.profile
      ? { ...result.state, profile: sanitizeProfileTargets(result.state.profile) }
      : result.state;
    hydrateCatalogFromProfile(next.profile);
    setSession(result.session);
    setState(next);
    setAuthStatus('authenticated');
    setAuthError(null);
    setHydrated(true);
  }, []);

  const signUp = useCallback(
    async (input: { name: string; email: string; password: string }): Promise<AuthResult> => {
      const result = await authSignUp(input);
      if (result.ok) applyAuthResult(result);
      return result;
    },
    [applyAuthResult]
  );

  const signIn = useCallback(
    async (input: { email: string; password: string }): Promise<AuthResult> => {
      const result = await authSignIn(input);
      if (result.ok) applyAuthResult(result);
      return result;
    },
    [applyAuthResult]
  );

  const signInWithMicrosoft = useCallback(async (): Promise<AuthResult> => {
    const result = await authSignInWithMicrosoft();
    if (result.ok) applyAuthResult(result);
    return result;
  }, [applyAuthResult]);

  const signOut = useCallback(async () => {
    if (persistTimer.current) clearTimeout(persistTimer.current);
    hydrateGen.current += 1;
    await authSignOut();
    skipNextPersist.current = true;
    setSession(null);
    setState(emptyState());
    setBatchCompleted(new Set());
    setCalculationLog([]);
    setMealPlanSource(null);
    setAuthStatus('anonymous');
    setAuthError(null);
    setHydrated(true);
  }, []);

  const resetAll = useCallback(async () => {
    if (persistTimer.current) clearTimeout(persistTimer.current);
    hydrateGen.current += 1;
    await authSignOut();
    if (session) {
      await apiResetState().catch(() => undefined);
    }
    skipNextPersist.current = true;
    setBatchCompleted(new Set());
    setCalculationLog([]);
    setMealPlanSource(null);
    setSession(null);
    setState(emptyState());
    setAuthStatus('anonymous');
    setAuthError(null);
    setHydrated(true);
  }, [session]);

  const setOnboardingComplete = useCallback(
    (v: boolean) => {
      persist({ onboardingComplete: v });
    },
    [persist]
  );

  const value: AppContextValue = {
    hydrated,
    authStatus,
    authError,
    refreshSession,
    session,
    profile: state.profile,
    dayPlans: state.dayPlans,
    grocery: derived.grocery,
    batchSteps,
    checkedGroceryIds: new Set(state.checkedGroceryIds),
    customGroceryItems: state.customGroceryItems,
    subscription: state.subscription,
    onboardingComplete: state.onboardingComplete,
    trialCardVerified: state.trialCardVerified,
    calculationLog,
    mealPlanSource,
    weeklyCostUSD: derived.weeklyCostUSD,
    wasteEfficiencyPct: derived.wasteEfficiencyPct,
    setProfile,
    generatePlan,
    updateMealSlot,
    swapMeal,
    toggleGroceryChecked,
    markHaveThis,
    addCustomGrocery,
    toggleCustomGrocery,
    toggleBatchStep,
    markDayCooked,
    loadDemo,
    simulateTrialDay,
    activatePro,
    startFreeTrial,
    signUp,
    signIn,
    signInWithMicrosoft,
    applyAuthResult,
    signOut,
    resetAll,
    setOnboardingComplete,
    locked: state.subscription.tier === 'EXPIRED',
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
