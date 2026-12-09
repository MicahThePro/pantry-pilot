import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Signing in — PantryPilot',
  robots: { index: false, follow: false },
};

/** Bridge route stays outside AppProvider / AuthProvider (see root layout). */
export default function RedirectLayout({ children }: { children: ReactNode }) {
  return children;
}
