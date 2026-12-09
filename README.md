# PantryPilot

Precision custom meal prep, batch-cooking, and zero-waste grocery optimization.

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS v4
- Lucide React icons
- Client-side engines: `unitConverter`, `mealEngine`, `localStorage` persistence

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Microsoft sign-in (local)

1. Copy `.env.example` to `.env.local` and adjust if needed.
2. In Azure Portal, register the app as **Single-page application (SPA)** with redirect URI `http://localhost:3000` (must match `NEXT_PUBLIC_AZURE_REDIRECT_URI`).
3. `npm run dev` — use **Sign in with Microsoft** in the header (auth code + PKCE via `@azure/msal-browser`; no client secret).

## Scripts

- `npm run dev` — development server
- `npm run build` — production build
- `npm start` — serve production build

## Product flows

1. Landing page with savings calculator and demo load
2. 4-step onboarding (pantry → macros → kitchen → schedule)
3. Dashboard: Meal Plan, Smart Grocery List, Batch Prep, Pantry & Waste
4. Trial/paywall simulation via Demo controls (bottom-right)

## Data

- 60+ ingredients in `data/ingredients.ts`
- 24+ recipes in `data/recipes.ts`
