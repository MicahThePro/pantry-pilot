import type {
  AppPersistedState,
  CustomGroceryItem,
  DayPlan,
  SubscriptionState,
  UserProfile,
} from '@/types';
import { DEFAULT_SUBSCRIPTION, STORAGE_VERSION, emptyState } from '@/lib/storage';

export interface ApiUser {
  id: string;
  email: string;
  name: string;
}

export interface ApiAccountState {
  profile: UserProfile | null;
  dayPlans: DayPlan[];
  checkedGroceryIds: string[];
  customGroceryItems: CustomGroceryItem[];
  subscription: SubscriptionState;
  onboardingComplete: boolean;
  trialCardVerified: boolean;
  demoPersona?: string | null;
}

export interface MeResponse {
  user: ApiUser;
  state: ApiAccountState;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string; status: number };

export type ApiRequestOptions = RequestInit & {
  /** Abort / fail the fetch after this many ms (client-side). */
  timeoutMs?: number;
};

function apiBase(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
  // Prefer localhost over 127.0.0.1 so SPA at http://localhost:3000 stays same-site with the API.
  return (raw && raw.replace(/\/+$/, '')) || 'http://localhost:8787';
}

async function request<T>(
  path: string,
  init: ApiRequestOptions = {}
): Promise<ApiResult<T>> {
  const url = `${apiBase()}${path.startsWith('/') ? path : `/${path}`}`;
  const { timeoutMs, signal: outerSignal, ...rest } = init;

  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const onOuterAbort = () => controller.abort(outerSignal?.reason);
  if (outerSignal) {
    if (outerSignal.aborted) controller.abort(outerSignal.reason);
    else outerSignal.addEventListener('abort', onOuterAbort, { once: true });
  }
  if (timeoutMs && timeoutMs > 0) {
    timer = setTimeout(() => controller.abort(new Error(`Request timed out after ${timeoutMs}ms`)), timeoutMs);
  }

  try {
    const res = await fetch(url, {
      ...rest,
      // Always send/store cookies — required for pp_session across SPA ↔ Worker hosts.
      credentials: 'include',
      mode: 'cors',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(rest.headers ?? {}),
      },
    });
    const text = await res.text();
    let body: unknown = null;
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = { error: text };
      }
    }
    if (!res.ok) {
      const message =
        body && typeof body === 'object' && 'error' in body && typeof (body as { error: unknown }).error === 'string'
          ? (body as { error: string }).error
          : `Request failed (${res.status})`;
      return { ok: false, error: message, status: res.status };
    }
    return { ok: true, data: body as T };
  } catch (err) {
    const aborted =
      (err instanceof DOMException && err.name === 'AbortError') ||
      (err instanceof Error && /timed out|aborted/i.test(err.message));
    if (aborted) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : `Request timed out after ${timeoutMs ?? '?'}ms`,
        status: 408,
      };
    }
    return {
      ok: false,
      error: `Cannot reach API at ${apiBase()}. Start the Worker with npm run api:dev.`,
      status: 0,
    };
  } finally {
    if (timer) clearTimeout(timer);
    if (outerSignal) outerSignal.removeEventListener('abort', onOuterAbort);
  }
}

export function apiStateToPersisted(state: ApiAccountState): AppPersistedState {
  return {
    version: STORAGE_VERSION,
    profile: state.profile ?? null,
    dayPlans: Array.isArray(state.dayPlans) ? state.dayPlans : [],
    checkedGroceryIds: Array.isArray(state.checkedGroceryIds) ? state.checkedGroceryIds : [],
    customGroceryItems: Array.isArray(state.customGroceryItems) ? state.customGroceryItems : [],
    subscription: { ...DEFAULT_SUBSCRIPTION, ...(state.subscription ?? {}) },
    onboardingComplete: Boolean(state.onboardingComplete),
    trialCardVerified: Boolean(state.trialCardVerified),
    demoPersona: state.demoPersona ?? undefined,
  };
}

export function persistedToApiState(state: AppPersistedState): ApiAccountState {
  return {
    profile: state.profile,
    dayPlans: state.dayPlans,
    checkedGroceryIds: state.checkedGroceryIds,
    customGroceryItems: state.customGroceryItems,
    subscription: state.subscription,
    onboardingComplete: state.onboardingComplete,
    trialCardVerified: state.trialCardVerified,
    demoPersona: state.demoPersona ?? null,
  };
}

export async function apiSignup(input: {
  name: string;
  email: string;
  password: string;
}): Promise<ApiResult<MeResponse>> {
  return request<MeResponse>('/auth/signup', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function apiSignin(input: {
  email: string;
  password: string;
}): Promise<ApiResult<MeResponse>> {
  return request<MeResponse>('/auth/signin', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

/** Exchange a Microsoft Entra ID token for a Worker `pp_session` cookie (+ link/create D1 user). */
export async function apiMicrosoftAuth(input: {
  idToken: string;
}): Promise<ApiResult<MeResponse>> {
  return request<MeResponse>('/auth/microsoft', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function apiSignout(): Promise<ApiResult<{ ok: boolean }>> {
  return request<{ ok: boolean }>('/auth/signout', { method: 'POST', body: '{}' });
}

export async function apiMe(): Promise<ApiResult<MeResponse>> {
  return request<MeResponse>('/auth/me');
}

export async function apiPutFullState(
  state: AppPersistedState
): Promise<ApiResult<{ state: ApiAccountState }>> {
  return request<{ state: ApiAccountState }>('/state/full', {
    method: 'PUT',
    body: JSON.stringify({ state: persistedToApiState(state) }),
  });
}

export async function apiActivateTrial(): Promise<
  ApiResult<{ subscription: SubscriptionState; trialCardVerified: boolean }>
> {
  return request('/subscription/activate-trial', { method: 'POST', body: '{}' });
}

export async function apiSimulateTrialDay(
  day: 1 | 28 | 31
): Promise<ApiResult<{ subscription: SubscriptionState }>> {
  return request('/subscription/simulate-day', {
    method: 'POST',
    body: JSON.stringify({ day }),
  });
}

export async function apiActivatePro(
  plan: 'monthly' | 'annual'
): Promise<ApiResult<{ subscription: SubscriptionState }>> {
  return request('/subscription/activate-pro', {
    method: 'POST',
    body: JSON.stringify({ plan }),
  });
}

export async function apiResetState(): Promise<ApiResult<{ state: ApiAccountState }>> {
  return request('/state/reset', { method: 'POST', body: '{}' });
}

/** Client budget for Workers AI — must be ≤ Worker overall timeout + network slack. */
export const AI_MEALS_CLIENT_TIMEOUT_MS = 14_000;

/** Preference-aware meal generation via Worker → Cloudflare Workers AI (free Neurons). */
export async function apiGenerateMeals(
  profile: Record<string, unknown>,
  options: { timeoutMs?: number; signal?: AbortSignal } = {}
): Promise<
  ApiResult<{
    recipes: unknown[];
    ingredients?: unknown[];
    source: string;
    model?: string;
    log?: string[];
  }>
> {
  return request('/meals/generate', {
    method: 'POST',
    body: JSON.stringify({ profile }),
    timeoutMs: options.timeoutMs ?? AI_MEALS_CLIENT_TIMEOUT_MS,
    signal: options.signal,
  });
}

export function freshLocalState(): AppPersistedState {
  return emptyState();
}
