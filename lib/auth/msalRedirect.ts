import type { AuthenticationResult } from '@azure/msal-browser';
import { getMsalInstance } from './msalClient';

/** True when the URL hash looks like an Entra/MSAL auth response. */
export function isMsalAuthResponseHash(hash = ''): boolean {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!raw) return false;
  const params = new URLSearchParams(raw);
  return params.has('code') || params.has('error') || params.has('error_description');
}

/**
 * Module-level redirect handling so React Strict Mode remounts share one promise
 * and do not drop a consumed hash response.
 */
let redirectPromise: Promise<AuthenticationResult | null> | null = null;

export async function ensureMsalRedirectHandled(): Promise<AuthenticationResult | null> {
  const msal = getMsalInstance();
  await msal.initialize();
  if (!redirectPromise) {
    redirectPromise = msal.handleRedirectPromise();
  }
  return redirectPromise;
}
