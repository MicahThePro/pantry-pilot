import type { Config } from 'tailwindcss';

/**
 * Tailwind v4 primarily uses CSS @theme in globals.css.
 * This config documents the required font CSS variables from the PantryPilot spec.
 */
const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './context/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-jakarta)', 'sans-serif'],
        sans: ['var(--font-inter)', 'sans-serif'],
        mono: ['var(--font-jetbrains)', 'monospace'],
      },
      colors: {
        accent: {
          DEFAULT: '#065f46',
          hover: '#064e3b',
        },
      },
    },
  },
  plugins: [],
};

export default config;
