import type { Env } from './types';

export function json(data: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function error(message: string, status = 400): Response {
  return json({ error: message }, { status });
}

/** Default local SPA origins (localhost vs 127.0.0.1 are different sites). */
export const DEFAULT_CORS_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

export function allowedCorsOrigins(env: Env): string[] {
  const fromEnv = (env.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  // Always allow common local SPA hosts so localhost↔127.0.0.1 doesn't break cookies.
  return Array.from(new Set([...DEFAULT_CORS_ORIGINS, ...fromEnv]));
}

export function corsHeaders(env: Env, request: Request): Headers {
  const origin = request.headers.get('Origin') ?? '';
  const allowed = allowedCorsOrigins(env);
  const headers = new Headers();
  if (origin && allowed.includes(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Credentials', 'true');
    headers.set('Vary', 'Origin');
  }
  headers.set('Access-Control-Allow-Methods', 'GET,POST,PUT,OPTIONS');
  headers.set(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, Cookie'
  );
  headers.set('Access-Control-Max-Age', '86400');
  return headers;
}

export function withCors(env: Env, request: Request, response: Response): Response {
  const headers = new Headers(response.headers);
  const cors = corsHeaders(env, request);
  cors.forEach((value, key) => headers.set(key, value));
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export async function readJson<T>(request: Request): Promise<T | null> {
  try {
    return (await request.json()) as T;
  } catch {
    return null;
  }
}

export function getCookie(request: Request, name: string): string | null {
  const raw = request.headers.get('Cookie');
  if (!raw) return null;
  for (const part of raw.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

export function setCookie(
  name: string,
  value: string,
  options: {
    maxAge: number;
    httpOnly?: boolean;
    secure?: boolean;
    sameSite?: 'Lax' | 'Strict' | 'None';
    path?: string;
    /** CHIPS — required for many browsers when SPA origin ≠ API host (e.g. localhost → workers.dev). */
    partitioned?: boolean;
  }
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${options.path ?? '/'}`,
    `Max-Age=${options.maxAge}`,
    `SameSite=${options.sameSite ?? 'Lax'}`,
  ];
  if (options.httpOnly !== false) parts.push('HttpOnly');
  // Secure is mandatory for SameSite=None; never set Secure on plain HTTP (browser drops the cookie).
  if (options.secure) parts.push('Secure');
  if (options.partitioned && options.secure && options.sameSite === 'None') {
    parts.push('Partitioned');
  }
  return parts.join('; ');
}

export function clearCookie(
  name: string,
  options: {
    secure?: boolean;
    sameSite?: 'Lax' | 'Strict' | 'None';
    partitioned?: boolean;
  } = {}
): string {
  const sameSite = options.sameSite ?? 'Lax';
  const secure = Boolean(options.secure) || sameSite === 'None';
  return setCookie(name, '', {
    maxAge: 0,
    secure,
    sameSite,
    partitioned: options.partitioned,
  });
}
