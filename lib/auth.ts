export const AUTH_ACCOUNTS_KEY = 'pantrypilot.auth.accounts';
export const AUTH_SESSION_KEY = 'pantrypilot.auth.session';

export interface AuthAccount {
  email: string;
  password: string;
  name: string;
}

export interface AuthSession {
  email: string;
  name: string;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function readAccounts(): Record<string, AuthAccount> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(AUTH_ACCOUNTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, AuthAccount>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAccounts(accounts: Record<string, AuthAccount>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUTH_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // quota / private mode
  }
}

export function loadSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.email) return null;
    return { email: parsed.email, name: parsed.name || parsed.email };
  } catch {
    return null;
  }
}

export function saveSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!session) {
      window.localStorage.removeItem(AUTH_SESSION_KEY);
      return;
    }
    window.localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
  } catch {
    // quota / private mode
  }
}

export function clearSession(): void {
  saveSession(null);
}

export type AuthResult =
  | { ok: true; session: AuthSession }
  | { ok: false; error: string };

export function signUp(input: {
  name: string;
  email: string;
  password: string;
}): AuthResult {
  const email = normalizeEmail(input.email);
  const name = input.name.trim();
  const password = input.password;

  if (!name) return { ok: false, error: 'Enter your name.' };
  if (!email || !email.includes('@')) return { ok: false, error: 'Enter a valid email.' };
  if (password.length < 6) return { ok: false, error: 'Password must be at least 6 characters.' };

  const accounts = readAccounts();
  if (accounts[email]) {
    return { ok: false, error: 'An account with this email already exists. Sign in instead.' };
  }

  const account: AuthAccount = { email, password, name };
  accounts[email] = account;
  writeAccounts(accounts);

  const session: AuthSession = { email, name };
  saveSession(session);
  return { ok: true, session };
}

export function signIn(input: { email: string; password: string }): AuthResult {
  const email = normalizeEmail(input.email);
  const password = input.password;

  if (!email || !password) {
    return { ok: false, error: 'Enter your email and password.' };
  }

  const accounts = readAccounts();
  const account = accounts[email];
  if (!account || account.password !== password) {
    return { ok: false, error: 'Email or password is incorrect.' };
  }

  const session: AuthSession = { email: account.email, name: account.name };
  saveSession(session);
  return { ok: true, session };
}

export function signOut(): void {
  clearSession();
}
