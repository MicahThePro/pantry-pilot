import {
  DEFAULT_SUBSCRIPTION,
  type AccountState,
  type AccountStateRow,
  type Env,
  type PublicUser,
  type SessionRow,
  type SubscriptionState,
  type UserRow,
} from './types';

function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function rowToAccountState(row: AccountStateRow): AccountState {
  const subscription = {
    ...DEFAULT_SUBSCRIPTION,
    ...parseJson<Partial<SubscriptionState>>(row.subscription_json, {}),
  };
  return {
    profile: parseJson(row.profile_json, null),
    dayPlans: parseJson(row.day_plans_json, []),
    checkedGroceryIds: parseJson(row.checked_grocery_ids_json, []),
    customGroceryItems: parseJson(row.custom_grocery_items_json, []),
    subscription,
    onboardingComplete: Boolean(row.onboarding_complete),
    trialCardVerified: Boolean(row.trial_card_verified),
    demoPersona: row.demo_persona,
  };
}

export function emptyAccountState(): AccountState {
  return {
    profile: null,
    dayPlans: [],
    checkedGroceryIds: [],
    customGroceryItems: [],
    subscription: { ...DEFAULT_SUBSCRIPTION },
    onboardingComplete: false,
    trialCardVerified: false,
    demoPersona: null,
  };
}

export function toPublicUser(user: UserRow): PublicUser {
  return { id: user.id, email: user.email, name: user.name };
}

export async function findUserByEmail(env: Env, email: string): Promise<UserRow | null> {
  return env.DB.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE')
    .bind(email.trim().toLowerCase())
    .first<UserRow>();
}

export async function findUserById(env: Env, id: string): Promise<UserRow | null> {
  return env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<UserRow>();
}

export async function findUserByMicrosoftOid(
  env: Env,
  microsoftOid: string
): Promise<UserRow | null> {
  return env.DB.prepare('SELECT * FROM users WHERE microsoft_oid = ?')
    .bind(microsoftOid)
    .first<UserRow>();
}

export async function insertUser(
  env: Env,
  user: {
    id: string;
    email: string;
    name: string;
    passwordHash: string;
    passwordSalt: string;
    microsoftOid?: string | null;
  }
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO users (id, email, name, password_hash, password_salt, microsoft_oid)
     VALUES (?, ?, ?, ?, ?, ?)`
  )
    .bind(
      user.id,
      user.email,
      user.name,
      user.passwordHash,
      user.passwordSalt,
      user.microsoftOid ?? null
    )
    .run();
}

/** SSO-only accounts use empty password hash/salt placeholders (not usable for password login). */
export function isPasswordLoginEnabled(user: UserRow): boolean {
  return Boolean(user.password_hash && user.password_salt);
}

export async function linkMicrosoftOid(
  env: Env,
  userId: string,
  microsoftOid: string,
  name?: string
): Promise<void> {
  if (name?.trim()) {
    await env.DB.prepare(
      `UPDATE users SET microsoft_oid = ?, name = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE id = ?`
    )
      .bind(microsoftOid, name.trim(), userId)
      .run();
    return;
  }
  await env.DB.prepare(
    `UPDATE users SET microsoft_oid = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = ?`
  )
    .bind(microsoftOid, userId)
    .run();
}

export async function ensureAccountState(env: Env, userId: string): Promise<AccountState> {
  const existing = await env.DB.prepare('SELECT * FROM account_state WHERE user_id = ?')
    .bind(userId)
    .first<AccountStateRow>();
  if (existing) return rowToAccountState(existing);

  const empty = emptyAccountState();
  await env.DB.prepare(
    `INSERT INTO account_state (
      user_id, profile_json, day_plans_json, checked_grocery_ids_json,
      custom_grocery_items_json, subscription_json, onboarding_complete, trial_card_verified
    ) VALUES (?, NULL, '[]', '[]', '[]', ?, 0, 0)`
  )
    .bind(userId, JSON.stringify(empty.subscription))
    .run();
  return empty;
}

export async function getAccountState(env: Env, userId: string): Promise<AccountState> {
  return ensureAccountState(env, userId);
}

export async function saveAccountState(
  env: Env,
  userId: string,
  state: AccountState
): Promise<AccountState> {
  await ensureAccountState(env, userId);
  await env.DB.prepare(
    `UPDATE account_state SET
      profile_json = ?,
      day_plans_json = ?,
      checked_grocery_ids_json = ?,
      custom_grocery_items_json = ?,
      subscription_json = ?,
      onboarding_complete = ?,
      trial_card_verified = ?,
      demo_persona = ?,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE user_id = ?`
  )
    .bind(
      state.profile == null ? null : JSON.stringify(state.profile),
      JSON.stringify(state.dayPlans ?? []),
      JSON.stringify(state.checkedGroceryIds ?? []),
      JSON.stringify(state.customGroceryItems ?? []),
      JSON.stringify(state.subscription),
      state.onboardingComplete ? 1 : 0,
      state.trialCardVerified ? 1 : 0,
      state.demoPersona ?? null,
      userId
    )
    .run();
  return state;
}

export async function patchAccountState(
  env: Env,
  userId: string,
  patch: Partial<AccountState>
): Promise<AccountState> {
  const current = await getAccountState(env, userId);
  const next: AccountState = {
    ...current,
    ...patch,
    subscription: patch.subscription
      ? { ...current.subscription, ...patch.subscription }
      : current.subscription,
  };
  return saveAccountState(env, userId, next);
}

export async function createSession(
  env: Env,
  session: { id: string; userId: string; tokenHash: string; expiresAt: string }
): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)`
  )
    .bind(session.id, session.userId, session.tokenHash, session.expiresAt)
    .run();
}

export async function findSessionByTokenHash(
  env: Env,
  tokenHash: string
): Promise<(SessionRow & { email: string; name: string }) | null> {
  return env.DB.prepare(
    `SELECT s.*, u.email, u.name
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`
  )
    .bind(tokenHash)
    .first<SessionRow & { email: string; name: string }>();
}

export async function deleteSession(env: Env, sessionId: string): Promise<void> {
  await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(sessionId).run();
}

export async function deleteUserSessions(env: Env, userId: string): Promise<void> {
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId).run();
}

export async function resetAccountState(env: Env, userId: string): Promise<AccountState> {
  const empty = emptyAccountState();
  return saveAccountState(env, userId, empty);
}
