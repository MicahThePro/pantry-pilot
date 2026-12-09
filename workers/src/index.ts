import { hashPassword, hashToken, randomId, randomToken, verifyPassword } from './crypto';
import {
  createSession,
  deleteSession,
  deleteUserSessions,
  emptyAccountState,
  ensureAccountState,
  findSessionByTokenHash,
  findUserByEmail,
  findUserById,
  findUserByMicrosoftOid,
  getAccountState,
  insertUser,
  isPasswordLoginEnabled,
  linkMicrosoftOid,
  patchAccountState,
  resetAccountState,
  saveAccountState,
  toPublicUser,
} from './db';
import {
  clearCookie,
  error,
  getCookie,
  json,
  readJson,
  setCookie,
  withCors,
} from './http';
import { verifyMicrosoftIdToken } from './microsoft';
import {
  WORKERS_AI_MODEL,
  generateMealsWithWorkersAI,
  type GeneratePrefs,
} from './meals/generate';
import {
  DEFAULT_SUBSCRIPTION,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  type AccountState,
  type Env,
  type MeResponse,
  type SubscriptionState,
  type UserRow,
} from './types';

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isSecureRequest(request: Request): boolean {
  const url = new URL(request.url);
  return url.protocol === 'https:';
}

function requireSecret(env: Env): string | null {
  const secret = env.SESSION_SECRET?.trim();
  return secret ? secret : null;
}

function isCrossOriginRequest(request: Request): boolean {
  const origin = request.headers.get('Origin');
  if (!origin) return false;
  try {
    return new URL(origin).origin !== new URL(request.url).origin;
  } catch {
    return false;
  }
}

/**
 * Cookie attrs for credentialed SPA → API.
 *
 * - Same-site (e.g. localhost:3000 → localhost:8787): Lax, Secure only on HTTPS.
 * - Cross-site HTTPS (localhost → workers.dev): SameSite=None; Secure; Partitioned (CHIPS).
 * - Cross-site HTTP (localhost → 127.0.0.1): cannot set SameSite=None without Secure, and
 *   Secure cookies are rejected over HTTP — use Lax and prefer matching hosts in .env.
 */
function sessionCookieOptions(request: Request): {
  sameSite: 'Lax' | 'None';
  secure: boolean;
  partitioned: boolean;
} {
  const https = isSecureRequest(request);
  const cross = isCrossOriginRequest(request);
  if (cross && https) {
    return { sameSite: 'None', secure: true, partitioned: true };
  }
  return { sameSite: 'Lax', secure: https, partitioned: false };
}

async function createSessionCookie(
  env: Env,
  request: Request,
  userId: string
): Promise<string> {
  const secret = requireSecret(env);
  if (!secret) throw new Error('SESSION_SECRET is not configured');

  const token = randomToken(32);
  const tokenHash = await hashToken(token, secret);
  const expires = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
  await createSession(env, {
    id: randomId(),
    userId,
    tokenHash,
    expiresAt: expires,
  });
  const { sameSite, secure, partitioned } = sessionCookieOptions(request);
  return setCookie(SESSION_COOKIE, token, {
    maxAge: SESSION_TTL_SECONDS,
    httpOnly: true,
    secure,
    sameSite,
    partitioned,
    path: '/',
  });
}

async function authenticate(
  env: Env,
  request: Request
): Promise<{ userId: string; email: string; name: string; sessionId: string } | null> {
  const secret = requireSecret(env);
  if (!secret) return null;
  const token = getCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const tokenHash = await hashToken(token, secret);
  const session = await findSessionByTokenHash(env, tokenHash);
  if (!session) return null;
  if (new Date(session.expires_at).getTime() < Date.now()) {
    await deleteSession(env, session.id);
    return null;
  }
  return {
    userId: session.user_id,
    email: session.email,
    name: session.name,
    sessionId: session.id,
  };
}

function applyTrialDay(subscription: SubscriptionState, day: number): SubscriptionState {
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

async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  if (!requireSecret(env)) {
    return error('SERVER_MISCONFIGURED: set SESSION_SECRET in .dev.vars or wrangler secrets', 500);
  }

  if (method === 'GET' && path === '/health') {
    return json({
      ok: true,
      service: 'pantrypilot-api',
      aiBinding: Boolean(env.AI),
      aiModel: WORKERS_AI_MODEL,
    });
  }

  // ── Auth ─────────────────────────────────────────────────────────────
  if (method === 'POST' && path === '/auth/signup') {
    const body = await readJson<{ name?: string; email?: string; password?: string }>(request);
    if (!body) return error('Invalid JSON body');
    const name = (body.name ?? '').trim();
    const email = normalizeEmail(body.email ?? '');
    const password = body.password ?? '';
    if (!name) return error('Enter your name.');
    if (!email || !email.includes('@')) return error('Enter a valid email.');
    if (password.length < 6) return error('Password must be at least 6 characters.');

    const existing = await findUserByEmail(env, email);
    if (existing) {
      return error('An account with this email already exists. Sign in instead.', 409);
    }

    const { hash, salt } = await hashPassword(password);
    const userId = randomId();
    await insertUser(env, {
      id: userId,
      email,
      name,
      passwordHash: hash,
      passwordSalt: salt,
    });
    // Fresh accounts: empty plan until onboarding generates one.
    await ensureAccountState(env, userId);

    const cookie = await createSessionCookie(env, request, userId);
    const user = { id: userId, email, name };
    const state = emptyAccountState();
    const payload: MeResponse = { user, state };
    const res = json(payload, { status: 201 });
    res.headers.append('Set-Cookie', cookie);
    return res;
  }

  if (method === 'POST' && path === '/auth/signin') {
    const body = await readJson<{ email?: string; password?: string }>(request);
    if (!body) return error('Invalid JSON body');
    const email = normalizeEmail(body.email ?? '');
    const password = body.password ?? '';
    if (!email || !password) return error('Enter your email and password.');

    const user = await findUserByEmail(env, email);
    if (!user || !isPasswordLoginEnabled(user)) {
      if (user && user.microsoft_oid) {
        return error('This account uses Microsoft sign-in. Use Continue with Microsoft.', 401);
      }
      return error('Email or password is incorrect.', 401);
    }
    if (!(await verifyPassword(password, user.password_salt, user.password_hash))) {
      return error('Email or password is incorrect.', 401);
    }

    await deleteUserSessions(env, user.id);
    const cookie = await createSessionCookie(env, request, user.id);
    const state = await getAccountState(env, user.id);
    const payload: MeResponse = { user: toPublicUser(user), state };
    const res = json(payload);
    res.headers.append('Set-Cookie', cookie);
    return res;
  }

  if (method === 'POST' && path === '/auth/microsoft') {
    const body = await readJson<{ idToken?: string }>(request);
    if (!body?.idToken || typeof body.idToken !== 'string') {
      return error('Expected { idToken } from Microsoft sign-in.');
    }

    const verified = await verifyMicrosoftIdToken(env, body.idToken);
    if (!verified.ok) return error(verified.error, 401);

    const { oid, email, name } = verified.claims;
    let user: UserRow | null = await findUserByMicrosoftOid(env, oid);
    let created = false;

    if (!user) {
      const byEmail = await findUserByEmail(env, email);
      if (byEmail) {
        // Link Microsoft identity to the existing email/password (or prior) account.
        if (byEmail.microsoft_oid && byEmail.microsoft_oid !== oid) {
          return error('This email is already linked to a different Microsoft account.', 409);
        }
        await linkMicrosoftOid(env, byEmail.id, oid, name);
        user = await findUserById(env, byEmail.id);
      } else {
        const userId = randomId();
        // SSO-only: empty password placeholders (password sign-in disabled until they set one later).
        await insertUser(env, {
          id: userId,
          email,
          name,
          passwordHash: '',
          passwordSalt: '',
          microsoftOid: oid,
        });
        await ensureAccountState(env, userId);
        user = await findUserById(env, userId);
        created = true;
      }
    }

    if (!user) return error('Could not create or load account.', 500);

    await deleteUserSessions(env, user.id);
    const cookie = await createSessionCookie(env, request, user.id);
    const state = await getAccountState(env, user.id);
    const payload: MeResponse = { user: toPublicUser(user), state };
    const res = json(payload, { status: created ? 201 : 200 });
    res.headers.append('Set-Cookie', cookie);
    return res;
  }

  if (method === 'POST' && path === '/auth/signout') {
    const auth = await authenticate(env, request);
    if (auth) await deleteSession(env, auth.sessionId);
    const res = json({ ok: true });
    const opts = sessionCookieOptions(request);
    res.headers.append('Set-Cookie', clearCookie(SESSION_COOKIE, opts));
    return res;
  }

  if (method === 'GET' && path === '/auth/me') {
    const auth = await authenticate(env, request);
    if (!auth) return error('Not signed in.', 401);
    const user = await findUserById(env, auth.userId);
    if (!user) return error('Not signed in.', 401);
    const state = await getAccountState(env, user.id);
    const payload: MeResponse = { user: toPublicUser(user), state };
    return json(payload);
  }

  // Everything below requires auth
  const auth = await authenticate(env, request);
  if (!auth) return error('Not signed in.', 401);

  if (method === 'GET' && path === '/state') {
    const state = await getAccountState(env, auth.userId);
    return json({ state });
  }

  if (method === 'PUT' && path === '/state') {
    const body = await readJson<{ state?: Partial<AccountState> }>(request);
    if (!body?.state || typeof body.state !== 'object') return error('Expected { state }');
    const state = await patchAccountState(env, auth.userId, body.state);
    return json({ state });
  }

  if (method === 'GET' && path === '/profile') {
    const state = await getAccountState(env, auth.userId);
    return json({ profile: state.profile });
  }

  if (method === 'PUT' && path === '/profile') {
    const body = await readJson<{ profile?: unknown }>(request);
    if (!('profile' in (body ?? {}))) return error('Expected { profile }');
    const state = await patchAccountState(env, auth.userId, { profile: body!.profile ?? null });
    return json({ profile: state.profile });
  }

  if (method === 'GET' && path === '/meal-plan') {
    const state = await getAccountState(env, auth.userId);
    return json({
      dayPlans: state.dayPlans,
      onboardingComplete: state.onboardingComplete,
    });
  }

  if (method === 'PUT' && path === '/meal-plan') {
    const body = await readJson<{
      dayPlans?: unknown[];
      onboardingComplete?: boolean;
      subscription?: Partial<SubscriptionState>;
      profile?: unknown;
      checkedGroceryIds?: string[];
    }>(request);
    if (!body || !Array.isArray(body.dayPlans)) return error('Expected { dayPlans: [] }');
    const patch: Partial<AccountState> = {
      dayPlans: body.dayPlans,
    };
    if (typeof body.onboardingComplete === 'boolean') {
      patch.onboardingComplete = body.onboardingComplete;
    }
    if (body.profile !== undefined) patch.profile = body.profile;
    if (Array.isArray(body.checkedGroceryIds)) patch.checkedGroceryIds = body.checkedGroceryIds;
    if (body.subscription) {
      const current = await getAccountState(env, auth.userId);
      patch.subscription = { ...current.subscription, ...body.subscription };
    }
    const state = await patchAccountState(env, auth.userId, patch);
    return json({
      dayPlans: state.dayPlans,
      onboardingComplete: state.onboardingComplete,
      subscription: state.subscription,
    });
  }

  if (method === 'GET' && path === '/pantry') {
    const state = await getAccountState(env, auth.userId);
    const profile = state.profile as { pantryInventory?: unknown } | null;
    return json({ pantryInventory: profile?.pantryInventory ?? [] });
  }

  if (method === 'PUT' && path === '/pantry') {
    const body = await readJson<{ pantryInventory?: unknown[] }>(request);
    if (!body || !Array.isArray(body.pantryInventory)) {
      return error('Expected { pantryInventory: [] }');
    }
    const current = await getAccountState(env, auth.userId);
    const profile =
      current.profile && typeof current.profile === 'object'
        ? { ...(current.profile as Record<string, unknown>), pantryInventory: body.pantryInventory }
        : { pantryInventory: body.pantryInventory };
    const state = await patchAccountState(env, auth.userId, { profile });
    return json({
      pantryInventory: (state.profile as { pantryInventory?: unknown })?.pantryInventory ?? [],
    });
  }

  if (method === 'GET' && path === '/grocery/checked') {
    const state = await getAccountState(env, auth.userId);
    return json({
      checkedGroceryIds: state.checkedGroceryIds,
      customGroceryItems: state.customGroceryItems,
    });
  }

  if (method === 'PUT' && path === '/grocery/checked') {
    const body = await readJson<{
      checkedGroceryIds?: string[];
      customGroceryItems?: unknown[];
    }>(request);
    if (!body) return error('Invalid JSON body');
    const patch: Partial<AccountState> = {};
    if (Array.isArray(body.checkedGroceryIds)) patch.checkedGroceryIds = body.checkedGroceryIds;
    if (Array.isArray(body.customGroceryItems)) patch.customGroceryItems = body.customGroceryItems;
    if (!Object.keys(patch).length) {
      return error('Expected checkedGroceryIds and/or customGroceryItems');
    }
    const state = await patchAccountState(env, auth.userId, patch);
    return json({
      checkedGroceryIds: state.checkedGroceryIds,
      customGroceryItems: state.customGroceryItems,
    });
  }

  if (method === 'GET' && path === '/subscription') {
    const state = await getAccountState(env, auth.userId);
    return json({
      subscription: state.subscription,
      trialCardVerified: state.trialCardVerified,
    });
  }

  if (method === 'PUT' && path === '/subscription') {
    const body = await readJson<{
      subscription?: Partial<SubscriptionState>;
      trialCardVerified?: boolean;
    }>(request);
    if (!body) return error('Invalid JSON body');
    const current = await getAccountState(env, auth.userId);
    const patch: Partial<AccountState> = {};
    if (body.subscription) {
      patch.subscription = { ...current.subscription, ...body.subscription };
    }
    if (typeof body.trialCardVerified === 'boolean') {
      patch.trialCardVerified = body.trialCardVerified;
    }
    const state = await patchAccountState(env, auth.userId, patch);
    return json({
      subscription: state.subscription,
      trialCardVerified: state.trialCardVerified,
    });
  }

  if (method === 'POST' && path === '/subscription/activate-trial') {
    const state = await patchAccountState(env, auth.userId, {
      trialCardVerified: true,
      subscription: {
        ...DEFAULT_SUBSCRIPTION,
        ...(await getAccountState(env, auth.userId)).subscription,
        tier: 'TRIAL',
        trialDaysRemaining: 30,
      },
    });
    return json({
      subscription: state.subscription,
      trialCardVerified: state.trialCardVerified,
    });
  }

  if (method === 'POST' && path === '/subscription/simulate-day') {
    const body = await readJson<{ day?: number }>(request);
    const day = body?.day;
    if (day !== 1 && day !== 28 && day !== 31) return error('Expected day: 1 | 28 | 31');
    const current = await getAccountState(env, auth.userId);
    const subscription = applyTrialDay(current.subscription, day);
    const state = await patchAccountState(env, auth.userId, { subscription });
    return json({ subscription: state.subscription });
  }

  if (method === 'POST' && path === '/subscription/activate-pro') {
    const body = await readJson<{ plan?: 'monthly' | 'annual' }>(request);
    if (body?.plan !== 'monthly' && body?.plan !== 'annual') {
      return error('Expected plan: monthly | annual');
    }
    const current = await getAccountState(env, auth.userId);
    const state = await patchAccountState(env, auth.userId, {
      subscription: {
        ...current.subscription,
        tier: 'PRO_ACTIVE',
        trialDaysRemaining: 0,
        plan: body.plan,
      },
    });
    return json({ subscription: state.subscription });
  }

  // ── AI meal generation (Workers AI free tier; no user API keys) ────────
  if (method === 'POST' && path === '/meals/generate') {
    const body = await readJson<{ profile?: GeneratePrefs; prefs?: GeneratePrefs }>(request);
    const prefs = body?.prefs ?? body?.profile;
    if (!prefs || typeof prefs !== 'object') {
      return error('Expected { profile } with diet, allergies, pantry, budget, etc.');
    }
    try {
      // Hard wall-clock budget so the SPA can fail-fast to the on-device planner.
      const result = await generateMealsWithWorkersAI(env, prefs, {
        overallTimeoutMs: 12_000,
      });
      return json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Meal generation failed';
      console.error('meals/generate failed', err);
      const timedOut = /timed? ?out|abort/i.test(message);
      return error(message, timedOut ? 504 : 502);
    }
  }

  if (method === 'POST' && path === '/state/reset') {
    const state = await resetAccountState(env, auth.userId);
    return json({ state });
  }

  if (method === 'PUT' && path === '/state/full') {
    // Full replace used by generatePlan / loadDemo.
    const body = await readJson<{ state?: AccountState }>(request);
    if (!body?.state) return error('Expected { state }');
    const incoming = body.state;
    const next: AccountState = {
      profile: incoming.profile ?? null,
      dayPlans: Array.isArray(incoming.dayPlans) ? incoming.dayPlans : [],
      checkedGroceryIds: Array.isArray(incoming.checkedGroceryIds)
        ? incoming.checkedGroceryIds
        : [],
      customGroceryItems: Array.isArray(incoming.customGroceryItems)
        ? incoming.customGroceryItems
        : [],
      subscription: {
        ...DEFAULT_SUBSCRIPTION,
        ...(incoming.subscription ?? {}),
      },
      onboardingComplete: Boolean(incoming.onboardingComplete),
      trialCardVerified: Boolean(incoming.trialCardVerified),
      demoPersona: incoming.demoPersona ?? null,
    };
    const state = await saveAccountState(env, auth.userId, next);
    return json({ state });
  }

  return error('Not found', 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      const response = await handle(request, env);
      return withCors(env, request, response);
    } catch (err) {
      console.error('Unhandled worker error', err);
      return withCors(env, request, error('Internal server error', 500));
    }
  },
};
