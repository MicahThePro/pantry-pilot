import type { Configuration, PopupRequest } from '@azure/msal-browser';

const DEFAULT_AUTHORITY = 'https://login.microsoftonline.com/common';
/**
 * Azure SPA redirect URI for local dev.
 * Prefer registering `http://localhost:3000/redirect` (MSAL v5 bridge page).
 * `http://localhost:3000` still works: root layout hops `#code=...` → `/redirect`.
 */
const DEFAULT_REDIRECT_URI = 'http://localhost:3000';

function requireClientId(): string {
  const clientId = process.env.NEXT_PUBLIC_AZURE_CLIENT_ID;
  if (!clientId) {
    throw new Error(
      'NEXT_PUBLIC_AZURE_CLIENT_ID is not set. Copy .env.example to .env.local and set your Azure app client ID.'
    );
  }
  return clientId;
}

export function getRedirectUri(): string {
  return process.env.NEXT_PUBLIC_AZURE_REDIRECT_URI?.trim() || DEFAULT_REDIRECT_URI;
}

/** MSAL configuration sourced from environment variables (see `.env.example`). */
export function getMsalConfig(): Configuration {
  const redirectUri = getRedirectUri();

  return {
    auth: {
      clientId: requireClientId(),
      authority: process.env.NEXT_PUBLIC_AZURE_AUTHORITY?.trim() || DEFAULT_AUTHORITY,
      redirectUri,
      postLogoutRedirectUri: redirectUri,
    },
    cache: {
      cacheLocation: 'sessionStorage',
    },
  };
}

/** Scopes for sign-in (openid profile via ID token; User.Read optional for Graph). */
export const loginRequest: PopupRequest = {
  scopes: ['openid', 'profile', 'email', 'User.Read'],
};

export const msalEnvDefaults = {
  authority: DEFAULT_AUTHORITY,
  redirectUri: DEFAULT_REDIRECT_URI,
} as const;