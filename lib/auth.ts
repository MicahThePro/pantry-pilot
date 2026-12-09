import {
  apiMe,
  apiMicrosoftAuth,
  apiSignin,
  apiSignout,
  apiSignup,
  apiStateToPersisted,
  type ApiUser,
} from '@/lib/api';
import { getMsalInstance } from '@/lib/auth/msalClient';
import { getRedirectUri, loginRequest } from '@/lib/auth/msalConfig';
import { getMsalErrorMessage } from '@/lib/auth/msalErrors';
import { ensureMsalRedirectHandled } from '@/lib/auth/msalRedirect';
import type { AppPersistedState } from '@/types';

export interface AuthSession {
  id: string;
  email: string;
  name: string;
}

export type AuthResult =
  | { ok: true; session: AuthSession; state: AppPersistedState }
  | { ok: false; error: string };

function toSession(user: ApiUser): AuthSession {
  return { id: user.id, email: user.email, name: user.name };
}

export function isMicrosoftAuthConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_AZURE_CLIENT_ID?.trim());
}

export async function signUp(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResult> {
  const name = input.name.trim();
  const email = input.email.trim();
  const password = input.password;

  if (!name) return { ok: false, error: 'Enter your name.' };
  if (!email || !email.includes('@')) return { ok: false, error: 'Enter a valid email.' };
  if (password.length < 6) return { ok: false, error: 'Password must be at least 6 characters.' };

  const result = await apiSignup({ name, email, password });
  if (!result.ok) return { ok: false, error: result.error };
  return {
    ok: true,
    session: toSession(result.data.user),
    state: apiStateToPersisted(result.data.state),
  };
}

export async function signIn(input: {
  email: string;
  password: string;
}): Promise<AuthResult> {
  const email = input.email.trim();
  const password = input.password;
  if (!email || !password) {
    return { ok: false, error: 'Enter your email and password.' };
  }

  const result = await apiSignin({ email, password });
  if (!result.ok) return { ok: false, error: result.error };
  return {
    ok: true,
    session: toSession(result.data.user),
    state: apiStateToPersisted(result.data.state),
  };
}

/** Complete Worker session from an already-acquired Microsoft ID token. */
export async function completeMicrosoftAuth(idToken: string): Promise<AuthResult> {
  if (!idToken.trim()) {
    return { ok: false, error: 'Microsoft sign-in did not return an ID token.' };
  }
  const result = await apiMicrosoftAuth({ idToken });
  if (!result.ok) return { ok: false, error: result.error };
  return {
    ok: true,
    session: toSession(result.data.user),
    state: apiStateToPersisted(result.data.state),
  };
}

/**
 * MSAL popup → verify ID token on the Worker → HttpOnly `pp_session` + D1 user link/create.
 */
export async function signInWithMicrosoft(): Promise<AuthResult> {
  if (!isMicrosoftAuthConfigured()) {
    return {
      ok: false,
      error: 'Microsoft sign-in is not configured (set NEXT_PUBLIC_AZURE_CLIENT_ID).',
    };
  }
  if (typeof window === 'undefined') {
    return { ok: false, error: 'Microsoft sign-in is only available in the browser.' };
  }

  try {
    const msal = getMsalInstance();
    // Required before interactive APIs; also clears any stale redirect state.
    await ensureMsalRedirectHandled();
    const result = await msal.loginPopup({
      ...loginRequest,
      // Popup must return to a page that runs the MSAL v5 redirect bridge.
      redirectUri: getRedirectUri(),
    });
    if (result.account) {
      msal.setActiveAccount(result.account);
    }
    const idToken = result.idToken;
    if (!idToken) {
      return { ok: false, error: 'Microsoft sign-in did not return an ID token.' };
    }
    return completeMicrosoftAuth(idToken);
  } catch (err) {
    return { ok: false, error: getMsalErrorMessage(err) };
  }
}

export async function signOutMicrosoftLocal(): Promise<void> {
  if (!isMicrosoftAuthConfigured() || typeof window === 'undefined') return;
  try {
    const msal = getMsalInstance();
    await msal.initialize();
    // Clear active account only; Worker `pp_session` cookie is the app session source of truth.
    msal.setActiveAccount(null);
  } catch {
    // Best-effort local MSAL cleanup.
  }
}

export async function signOut(): Promise<void> {
  await apiSignout();
  await signOutMicrosoftLocal();
}

/**
 * Probe Worker cookie session.
 * - 401 → definitively anonymous
 * - network/CORS/5xx → ok:false (caller must NOT treat as signed-out — avoids auth flicker)
 */
export async function fetchSession(): Promise<
  | { ok: true; session: AuthSession; state: AppPersistedState }
  | { ok: true; session: null; state: null }
  | { ok: false; error: string; status: number }
> {
  const result = await apiMe();
  if (!result.ok) {
    if (result.status === 401) return { ok: true, session: null, state: null };
    return { ok: false, error: result.error, status: result.status };
  }
  return {
    ok: true,
    session: toSession(result.data.user),
    state: apiStateToPersisted(result.data.state),
  };
}
