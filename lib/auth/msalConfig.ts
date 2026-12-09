import type { Configuration } from '@azure/msal-browser';

const DEFAULT_AUTHORITY = 'https://login.microsoftonline.com/common';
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

/** MSAL configuration sourced from environment variables (see `.env.example`). */
export function getMsalConfig(): Configuration {
  const redirectUri =
    process.env.NEXT_PUBLIC_AZURE_REDIRECT_URI?.trim() || DEFAULT_REDIRECT_URI;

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
export const loginRequest = {
  scopes: ['openid', 'profile', 'email', 'User.Read'],
};

export const msalEnvDefaults = {
  authority: DEFAULT_AUTHORITY,
  redirectUri: DEFAULT_REDIRECT_URI,
} as const;