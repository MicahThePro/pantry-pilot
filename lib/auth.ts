import {
  apiMe,
  apiSignin,
  apiSignout,
  apiSignup,
  apiStateToPersisted,
  type ApiUser,
} from '@/lib/api';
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

export async function signOut(): Promise<void> {
  await apiSignout();
}

export async function fetchSession(): Promise<AuthResult | { ok: true; session: null; state: null }> {
  const result = await apiMe();
  if (!result.ok) {
    if (result.status === 401) return { ok: true, session: null, state: null };
    return { ok: false, error: result.error };
  }
  return {
    ok: true,
    session: toSession(result.data.user),
    state: apiStateToPersisted(result.data.state),
  };
}
