export interface Env {
  DB: D1Database;
  SESSION_SECRET: string;
  CORS_ORIGIN: string;
  /** Cloudflare Workers AI binding (free Neuron allocation; no user API keys). */
  AI?: Ai;
  /** Same Entra app (client) ID as NEXT_PUBLIC_AZURE_CLIENT_ID on the frontend. */
  AZURE_CLIENT_ID?: string;
  /** Tenant GUID, or `common` / `organizations` / `consumers`. Optional if AZURE_AUTHORITY is set. */
  AZURE_TENANT_ID?: string;
  /** e.g. https://login.microsoftonline.com/common — used to derive tenant when TENANT_ID unset. */
  AZURE_AUTHORITY?: string;
}

export interface UserRow {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  password_salt: string;
  microsoft_oid: string | null;
  created_at: string;
  updated_at: string;
}

export interface SessionRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: string;
  created_at: string;
}

export interface AccountStateRow {
  user_id: string;
  profile_json: string | null;
  day_plans_json: string;
  checked_grocery_ids_json: string;
  custom_grocery_items_json: string;
  subscription_json: string;
  onboarding_complete: number;
  trial_card_verified: number;
  demo_persona: string | null;
  updated_at: string;
}

export interface SubscriptionState {
  tier: 'TRIAL' | 'PRO_ACTIVE' | 'EXPIRED';
  trialDaysRemaining: number;
  plan?: 'monthly' | 'annual';
  mealsPlanned: number;
  grocerySavedUSD: number;
  wastePreventedLbs: number;
}

export interface AccountState {
  profile: unknown | null;
  dayPlans: unknown[];
  checkedGroceryIds: string[];
  customGroceryItems: unknown[];
  subscription: SubscriptionState;
  onboardingComplete: boolean;
  trialCardVerified: boolean;
  demoPersona?: string | null;
}

export interface PublicUser {
  id: string;
  email: string;
  name: string;
}

export interface MeResponse {
  user: PublicUser;
  state: AccountState;
}

export const DEFAULT_SUBSCRIPTION: SubscriptionState = {
  tier: 'TRIAL',
  trialDaysRemaining: 30,
  mealsPlanned: 0,
  grocerySavedUSD: 0,
  wastePreventedLbs: 0,
};

export const SESSION_COOKIE = 'pp_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days
