'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useApp } from '@/context/AppContext';
import { completeMicrosoftAuth, isMicrosoftAuthConfigured } from '@/lib/auth';
import { getMsalErrorMessage } from '@/lib/auth/msalErrors';
import { ensureMsalRedirectHandled } from '@/lib/auth/msalRedirect';
import { getMsalInstance } from '@/lib/auth/msalClient';
import type { AuthAccount } from '@/lib/auth/types';

interface AuthContextValue {
  /** True only after MSAL init + Worker session hydrate (and any pending token exchange). */
  ready: boolean;
  configured: boolean;
  account: AuthAccount | null;
  error: string | null;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Initializes MSAL and completes Worker session exchange after a redirect-based Microsoft login.
 * Popup SSO uses loginPopup + `/redirect` bridge; this provider must not run on `/redirect`.
 *
 * Ready is gated on AppProvider authStatus so UI doesn't flicker signed-in/out across routes.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isMicrosoftAuthConfigured();
  const { authStatus, session, applyAuthResult } = useApp();
  const [msalReady, setMsalReady] = useState(!configured);
  const [account, setAccount] = useState<AuthAccount | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingIdToken, setPendingIdToken] = useState<string | null>(null);
  const [exchanging, setExchanging] = useState(false);
  const exchangeStarted = useRef(false);

  // Process MSAL redirect response once (do not wait for Worker hydrate).
  useEffect(() => {
    if (!configured) {
      setMsalReady(true);
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        const result = await ensureMsalRedirectHandled();
        if (cancelled) return;

        if (result?.account) {
          const msal = getMsalInstance();
          msal.setActiveAccount(result.account);
          setAccount({
            name: result.account.name ?? null,
            email: result.account.username ?? null,
          });
        }

        if (result?.idToken) {
          setPendingIdToken(result.idToken);
        } else {
          const msal = getMsalInstance();
          const active =
            result?.account ?? msal.getActiveAccount() ?? msal.getAllAccounts()[0] ?? null;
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
          setMsalReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [configured]);

  // Exchange redirect ID token for Worker session once hydrate knows cookie state.
  useEffect(() => {
    if (!pendingIdToken) return;
    if (authStatus === 'loading') return;

    if (session || authStatus === 'authenticated') {
      setPendingIdToken(null);
      setExchanging(false);
      exchangeStarted.current = false;
      return;
    }

    if (exchangeStarted.current) return;
    exchangeStarted.current = true;
    setExchanging(true);

    let cancelled = false;
    void (async () => {
      const auth = await completeMicrosoftAuth(pendingIdToken);
      if (cancelled) return;
      setPendingIdToken(null);
      setExchanging(false);
      if (auth.ok) {
        applyAuthResult(auth);
      } else {
        setError(auth.error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pendingIdToken, authStatus, session, applyAuthResult]);

  const clearError = useCallback(() => setError(null), []);

  const ready = msalReady && authStatus !== 'loading' && !exchanging && !pendingIdToken;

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
