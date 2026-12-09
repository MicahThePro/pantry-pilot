import { BrowserAuthError } from '@azure/msal-browser';

/** User-facing message for MSAL / login failures (incl. user-cancelled). */
export function getMsalErrorMessage(error: unknown): string {
  if (error instanceof BrowserAuthError) {
    if (error.errorCode === 'user_cancelled') {
      return 'Sign-in was cancelled.';
    }
    if (error.errorCode === 'interaction_in_progress') {
      return 'Sign-in is already in progress.';
    }
    return error.message || 'Sign-in failed. Please try again.';
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'Sign-in failed. Please try again.';
}