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
import { useApp } from '@/context/AppContext';
import { completeMicrosoftAuth, isMicrosoftAuthConfigured } from '@/lib/auth';
import { getMsalErrorMessage } from '@/lib/auth/msalErrors';
import { getMsalInstance } from '@/lib/auth/msalClient';
import type { AuthAccount } from '@/lib/auth/types';

interface AuthContextValue {
  ready: boolean;
  configured: boolean;
  account: AuthAccount | null;
  error: string | null;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Initializes MSAL and completes Worker session exchange after a redirect-based Microsoft login.
 * Popup SSO on signup/signin goes through AppContext.signInWithMicrosoft instead.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isMicrosoftAuthConfigured();
  const { hydrated, session, applyAuthResult } = useApp();
  const [ready, setReady] = useState(!configured);
  const [account, setAccount] = useState<AuthAccount | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!configured) {
      setReady(true);
      return;
    }
    // Wait for Worker session hydrate so we don't double-exchange over an existing cookie.
    if (!hydrated) return;

    let cancelled = false;
    const msal = getMsalInstance();

    void (async () => {
      try {
        await msal.initialize();
        const result = await msal.handleRedirectPromise();
        if (cancelled) return;

        if (result?.account) {
          msal.setActiveAccount(result.account);
          setAccount({
            name: result.account.name ?? null,
            email: result.account.username ?? null,
          });
        }

        // If MSAL redirect returned an ID token and we don't have a Worker session yet, exchange it.
        if (result?.idToken && !session) {
          const auth = await completeMicrosoftAuth(result.idToken);
          if (cancelled) return;
          if (auth.ok) {
            applyAuthResult(auth);
          } else {
            setError(auth.error);
          }
        } else {
          const active = result?.account ?? msal.getActiveAccount() ?? msal.getAllAccounts()[0] ?? null;
          if (active) {
            msal.setActiveAccount(active);
            setAccount({
              name: active.name ?? null,
              email: active.username ?? null,
            });
          }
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
    // Bootstrap once after AppContext hydration; ignore later session flips.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [configured, hydrated]);

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo(
    () => ({
      ready,
      configured,
      account,
      error,
      clearError,
    }),
    [ready, configured, account, error, clearError]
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
