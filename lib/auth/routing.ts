/**
 * Single source of truth for where a signed-in user should land.
 * Avoids path-dependent races between AuthGate, signin, signup, and trial pages.
 */

export type AuthRouteState = {
  trialCardVerified: boolean;
  onboardingComplete: boolean;
  dayPlansLength: number;
};

export function nextPathAfterAuth(state: AuthRouteState): '/trial' | '/onboarding' | '/dashboard' {
  if (!state.trialCardVerified) return '/trial';
  if (state.onboardingComplete || state.dayPlansLength > 0) return '/dashboard';
  return '/onboarding';
}

/** Public auth entry pages (aliases normalize here). */
export const SIGN_IN_PATH = '/signin';
export const SIGN_UP_PATH = '/signup';
