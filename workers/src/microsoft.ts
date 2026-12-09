import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import type { Env } from './types';

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function tenantFromAuthority(authority: string | undefined): string {
  const raw = (authority ?? '').trim();
  if (!raw) return 'common';
  try {
    const url = new URL(raw);
    const parts = url.pathname.split('/').filter(Boolean);
    return parts[0] || 'common';
  } catch {
    return 'common';
  }
}

function jwksForTenant(tenant: string) {
  const key = tenant.toLowerCase();
  let jwks = jwksCache.get(key);
  if (!jwks) {
    jwks = createRemoteJWKSet(
      new URL(`https://login.microsoftonline.com/${tenant}/discovery/v2.0/keys`)
    );
    jwksCache.set(key, jwks);
  }
  return jwks;
}

export interface MicrosoftIdClaims {
  oid: string;
  email: string;
  name: string;
  tid?: string;
}

function pickEmail(payload: JWTPayload): string | null {
  const preferred = typeof payload.preferred_username === 'string' ? payload.preferred_username : '';
  const email = typeof payload.email === 'string' ? payload.email : '';
  const upn = typeof payload.upn === 'string' ? payload.upn : '';
  const candidate = (email || preferred || upn).trim().toLowerCase();
  if (!candidate || !candidate.includes('@')) return null;
  return candidate;
}

function pickName(payload: JWTPayload, email: string): string {
  if (typeof payload.name === 'string' && payload.name.trim()) return payload.name.trim();
  const given = typeof payload.given_name === 'string' ? payload.given_name.trim() : '';
  const family = typeof payload.family_name === 'string' ? payload.family_name.trim() : '';
  const combined = `${given} ${family}`.trim();
  if (combined) return combined;
  return email.split('@')[0] || 'PantryPilot user';
}

/**
 * Verify a Microsoft Entra ID token (MSAL public client, auth code + PKCE).
 * Requires env.AZURE_CLIENT_ID (same app registration as NEXT_PUBLIC_AZURE_CLIENT_ID).
 */
export async function verifyMicrosoftIdToken(
  env: Env,
  idToken: string
): Promise<{ ok: true; claims: MicrosoftIdClaims } | { ok: false; error: string }> {
  const clientId = env.AZURE_CLIENT_ID?.trim();
  if (!clientId) {
    return {
      ok: false,
      error: 'Microsoft sign-in is not configured on the API (set AZURE_CLIENT_ID).',
    };
  }

  const tenant = env.AZURE_TENANT_ID?.trim() || tenantFromAuthority(env.AZURE_AUTHORITY) || 'common';
  const jwks = jwksForTenant(tenant);

  try {
    const { payload } = await jwtVerify(idToken, jwks, {
      audience: clientId,
      clockTolerance: 60,
    });

    const issuer = typeof payload.iss === 'string' ? payload.iss : '';
    const tid = typeof payload.tid === 'string' ? payload.tid : '';
    if (!isAllowedIssuer(issuer, tenant, tid)) {
      return { ok: false, error: 'Microsoft sign-in token issuer is not allowed.' };
    }

    const oid = typeof payload.oid === 'string' ? payload.oid.trim() : '';
    if (!oid) {
      return { ok: false, error: 'Microsoft token is missing oid claim.' };
    }
    const email = pickEmail(payload);
    if (!email) {
      return {
        ok: false,
        error: 'Microsoft account did not return an email. Grant the email scope and try again.',
      };
    }

    return {
      ok: true,
      claims: {
        oid,
        email,
        name: pickName(payload, email),
        tid: tid || undefined,
      },
    };
  } catch (err) {
    console.error('Microsoft ID token verification failed', err);
    return { ok: false, error: 'Microsoft sign-in token was invalid or expired.' };
  }
}

function isAllowedIssuer(issuer: string, tenant: string, tid: string): boolean {
  if (!issuer) return false;
  const singleTenant = tenant !== 'common' && tenant !== 'organizations' && tenant !== 'consumers';
  if (singleTenant) {
    return (
      issuer === `https://login.microsoftonline.com/${tenant}/v2.0` ||
      issuer === `https://sts.windows.net/${tenant}/`
    );
  }
  if (tid) {
    return (
      issuer === `https://login.microsoftonline.com/${tid}/v2.0` ||
      issuer === `https://sts.windows.net/${tid}/`
    );
  }
  return (
    /^https:\/\/login\.microsoftonline\.com\/[0-9a-fA-F-]{36}\/v2\.0$/.test(issuer) ||
    /^https:\/\/sts\.windows\.net\/[0-9a-fA-F-]{36}\/?$/.test(issuer)
  );
}
