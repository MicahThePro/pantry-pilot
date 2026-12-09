'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AccountInfo } from '@azure/msal-browser';
import { loginRequest } from '@/lib/auth/msalConfig';
import { getMsalErrorMessage } from '@/lib/auth/msalErrors';
import { getMsalInstance } from '@/lib/auth/msalClient';
import type { AuthAccount } from '@/lib/auth/types';

interface AuthContextValue {
  ready: boolean;
  configured: boolean;
  account: AuthAccount | null;
  error: string | null;
  clearError: () => void;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mapAccount(account: AccountInfo | null): AuthAccount | null {
  if (!account) return null;
  return {
    name: account.name ?? null,
    email: account.username ?? null,
  };
}

function isClientIdConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_AZURE_CLIENT_ID?.trim());
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isClientIdConfigured();
  const [ready, setReady] = useState(!configured);
  const [account, setAccount] = useState<AuthAccount | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!configured) return;

    let cancelled = false;
    const msal = getMsalInstance();

    void (async () => {
      try {
        await msal.initialize();
        const result = await msal.handleRedirectPromise();
        if (cancelled) return;
        const active = result?.account ?? msal.getActiveAccount() ?? msal.getAllAccounts()[0] ?? null;
        if (active) {
          msal.setActiveAccount(active);
          setAccount(mapAccount(active));
        }
      } catch (err) {
        if (!cancelled) {
          setError(getMsalErrorMessage(err));
        }
      } finally {
        if (!cancelled) {
          setReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [configured]);

  const clearError = useCallback(() => setError(null), []);

  const signIn = useCallback(async () => {
    if (!configured) {
      setError('Microsoft sign-in is not configured (missing NEXT_PUBLIC_AZURE_CLIENT_ID).');
      return;
    }
    setError(null);
    try {
      const msal = getMsalInstance();
      await msal.loginRedirect(loginRequest);
    } catch (err) {
      setError(getMsalErrorMessage(err));
    }
  }, [configured]);

  const signOut = useCallback(async () => {
    if (!configured) return;
    setError(null);
    try {
      const msal = getMsalInstance();
      const active = msal.getActiveAccount();
      await msal.logoutRedirect(active ? { account: active } : undefined);
      setAccount(null);
    } catch (err) {
      setError(getMsalErrorMessage(err));
    }
  }, [configured]);

  const value = useMemo(
    () => ({
      ready,
      configured,
      account,
      error,
      clearError,
      signIn,
      signOut,
    }),
    [ready, configured, account, error, clearError, signIn, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useMicrosoftAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useMicrosoftAuth must be used within AuthProvider');
  }
  return ctx;
}