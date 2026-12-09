import type { Metadata } from 'next';
import Script from 'next/script';
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'PantryPilot — Zero-Waste Meal Prep',
  description:
    'Precision custom meal prep, batch cooking, and grocery optimization that turns fridge leftovers into a weekly plan.',
};

/**
 * Inline hop: Azure SPA redirect is often `http://localhost:3000`.
 * When the popup returns with `#code=...` on `/`, jump to `/redirect` before React
 * paints the landing page so MSAL v5 can broadcast and close the popup.
 */
const MSAL_ROOT_HASH_HOP = `(function(){try{var h=location.hash||"";if(location.pathname==="/"&&/(^|[&#])(code|error|error_description)=/.test(h)){location.replace("/redirect"+location.search+location.hash);}}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body
        className={`${jakarta.variable} ${inter.variable} ${jetbrains.variable} min-h-screen bg-stone-50 text-zinc-900 antialiased`}
      >
        <Script id="msal-root-hash-hop" strategy="beforeInteractive">
          {MSAL_ROOT_HASH_HOP}
        </Script>
        {children}
      </body>
    </html>
  );
}
