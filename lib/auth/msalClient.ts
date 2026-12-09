import { PublicClientApplication } from '@azure/msal-browser';
import { getMsalConfig } from './msalConfig';

let instance: PublicClientApplication | null = null;

/** Browser-only singleton MSAL public client (auth code + PKCE, no client secret). */
export function getMsalInstance(): PublicClientApplication {
  if (typeof window === 'undefined') {
    throw new Error('MSAL can only be used in the browser.');
  }
  if (!instance) {
    instance = new PublicClientApplication(getMsalConfig());
  }
  return instance;
}