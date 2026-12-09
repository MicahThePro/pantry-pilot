# PantryPilot

Precision custom meal prep, batch-cooking, and zero-waste grocery optimization.

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS v4
- Lucide React icons
- Client-side meal engine (`unitConverter`, `mealEngine`)
- **Cloudflare Workers + D1** API for email/password + Microsoft Entra SSO and account persistence (profile, meal plan, pantry, grocery checks, trial)
- **MSAL (auth code + PKCE)** on signup/signin; Worker verifies ID tokens and issues `pp_session` cookies
- **Keyless food data**: large local ingredient + recipe catalog; optional [Open Food Facts](https://world.openfoodfacts.org/) and [TheMealDB](https://www.themealdb.com/) (no API-key signup, no paid plans)

## Food & recipe data (no API keys)

PantryPilot does **not** require USDA FoodData Central, Spoonacular, or any paid food API.

| Source | Auth | Used for |
|--------|------|----------|
| Local catalog (`data/ingredients.ts`, `data/recipes.ts`) | None | Primary pantry search, dislikes/likes, meal generation |
| Open Food Facts | None (send a descriptive `User-Agent`) | Optional extra ingredient search hits |
| TheMealDB free endpoints | None (public test key `1` in the URL path) | Optional recipe pool enrichment |

If remotes are down or rate-limited, generation falls back to the local catalog automatically. Nothing in onboarding or plan generation is blocked on API keys.

### Optional remote endpoints (built-in)

- `GET /api/foods/search?q=…` — local-first search, then Open Food Facts
- `POST /api/recipes/pool` — local recipes + optional TheMealDB imports

## Run locally (Next + Worker)

### 1. Install

```bash
npm install
npm install --prefix workers
```

### 2. Worker secrets (local)

```bash
cp workers/.dev.vars.example workers/.dev.vars
```

`SESSION_SECRET` must be set for cookie sessions. The example value is fine for local only.

### 3. Apply D1 migrations (local SQLite via Wrangler)

```bash
npm run api:db:migrate:local
```

This uses Wrangler’s **local** D1 binding — no Cloudflare login required.

### 4. Start API + app

```bash
# terminal A — Worker on http://127.0.0.1:8787
npm run api:dev

# terminal B — Next.js
cp .env.example .env.local   # sets NEXT_PUBLIC_API_URL=http://127.0.0.1:8787
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

New signups get an **empty meal plan** until onboarding runs **Generate plan**. Trial card state, profile, pantry, and plans persist in D1 (not `localStorage`).

### Scripts

| Script | What it does |
|--------|----------------|
| `npm run dev` | Next.js frontend |
| `npm run build` | Production Next build |
| `npm run api:dev` | `wrangler dev` for the Worker |
| `npm run api:db:migrate:local` | Apply D1 migrations locally |
| `npm run api:db:migrate:remote` | Apply migrations to remote D1 (**needs login**) |
| `npm run api:deploy` | Deploy Worker (**needs login**) |

## Cloudflare account setup (you run these)

Local `wrangler dev` + local migrations work **without** logging in. Deploying to your Cloudflare account is interactive:

### A. Log in (once per machine)

```bash
cd workers
npx wrangler login
```

Wrangler opens a browser OAuth flow against your Cloudflare account. Complete it, then confirm with:

```bash
npx wrangler whoami
```

### B. Create the remote D1 database

```bash
cd workers
npx wrangler d1 create pantrypilot
```

Copy the printed `database_id` into `workers/wrangler.jsonc` under `d1_databases[0].database_id` (replace the placeholder UUID).

### C. Migrate remote D1 + set secrets

```bash
cd workers
npx wrangler d1 migrations apply pantrypilot --remote
npx wrangler secret put SESSION_SECRET
# paste a long random string when prompted
```

Optionally set production CORS (comma-separated origins) in `wrangler.jsonc` `vars.CORS_ORIGIN`, e.g. `https://your-frontend.example.com`, then redeploy.

### D. Deploy the Worker

```bash
cd workers
npx wrangler deploy
```

Point the frontend at the deployed URL:

```bash
# .env.local / hosting env
NEXT_PUBLIC_API_URL=https://pantrypilot-api.<your-subdomain>.workers.dev
```

Rebuild/redeploy the Next app after changing `NEXT_PUBLIC_API_URL`.

## API surface

| Method | Path | Notes |
|--------|------|--------|
| POST | `/auth/signup` | `{ name, email, password }` → session cookie + empty state |
| POST | `/auth/signin` | `{ email, password }` |
| POST | `/auth/microsoft` | `{ idToken }` from MSAL → verify Entra JWT, link/create D1 user, set session cookie |
| POST | `/auth/signout` | Clears session |
| GET | `/auth/me` | Current user + account state |
| GET/PUT | `/profile` | Onboarding profile |
| GET/PUT | `/meal-plan` | Day plans + onboarding flag |
| GET/PUT | `/pantry` | Pantry inventory |
| GET/PUT | `/grocery/checked` | Checked + custom grocery lines |
| GET/PUT | `/subscription` | Trial / Pro status |
| POST | `/subscription/activate-trial` | Mock card → trial persisted |
| PUT | `/state/full` | Full account snapshot (frontend sync) |

Auth uses **PBKDF2-SHA256** password hashes (Web Crypto) and an **HttpOnly** `pp_session` cookie (HMAC’d token stored in D1).

## Microsoft sign-in (alongside email/password)

Both **email/password** and **Microsoft Entra (MSAL)** are first-class. Microsoft login verifies the ID token on the Worker, then **links or creates** a D1 user and sets the same HttpOnly `pp_session` cookie.

### 1. Azure app registration

1. Azure Portal → **Microsoft Entra ID** → **App registrations** → **New registration**
2. Name: e.g. `PantryPilot`
3. Supported account types: match your audience (single tenant, or multitenant + personal)
4. Redirect URI: platform **Single-page application (SPA)** → prefer `http://localhost:3000/redirect` (MSAL v5 popup bridge). `http://localhost:3000` is also fine (the app hops `#code=...` to `/redirect`). Add production URLs later.
5. Overview → copy **Application (client) ID**
6. (Optional) Authentication → enable ID tokens if prompted for your SPA setup
7. API permissions: Microsoft Graph `openid`, `profile`, `email`, `User.Read` (delegated) — admin consent if required

No client secret is needed (public SPA + PKCE).

MSAL Browser **v5** popup login requires a **redirect bridge** page (`/redirect`) that calls `broadcastResponseToMainFrame()` and closes the popup. Do not point the popup at the marketing landing page alone — that leaves `#code=...` stuck in the popup while signup stays signed out.

### 2. Frontend env (`.env.local`)

Copy from `.env.example`:

| Variable | Purpose |
|----------|---------|
| `NEXT_PUBLIC_AZURE_CLIENT_ID` | Application (client) ID |
| `NEXT_PUBLIC_AZURE_AUTHORITY` | `https://login.microsoftonline.com/common` or `.../{tenant-id}` |
| `NEXT_PUBLIC_AZURE_REDIRECT_URI` | Must match an SPA redirect URI (default `http://localhost:3000`) |

If `NEXT_PUBLIC_AZURE_CLIENT_ID` is empty, Microsoft buttons stay hidden; email/password still works.

### 3. Worker env (`workers/.dev.vars` or Wrangler secrets/vars)

| Variable | Purpose |
|----------|---------|
| `AZURE_CLIENT_ID` | **Same** client ID as the frontend (required to verify ID tokens) |
| `AZURE_TENANT_ID` | Tenant GUID, or `common` / `organizations` / `consumers` (default `common`) |
| `AZURE_AUTHORITY` | Optional; used to derive tenant if `AZURE_TENANT_ID` is unset |

```bash
cp workers/.dev.vars.example workers/.dev.vars
# fill AZURE_CLIENT_ID (+ tenant) then:
npm run api:db:migrate:local   # applies microsoft_oid migration
npm run api:dev
```

Production: set `AZURE_CLIENT_ID` as a Worker var/secret (same value as the public client ID — it is not a secret, but keep tenant config with the API).

### 4. Account linking behavior

- New Microsoft login → creates a D1 user (SSO-only until they also set a password via email signup on a different path)
- Existing email/password account with the same email → **links** `microsoft_oid` and signs into that account
- Already-linked Microsoft OID → signs in and restores D1 state

## Product flows

1. Landing → Sign up / Sign in
2. Mock card → start free trial (persisted in D1)
3. 4-step onboarding → **Generate plan** (first plan for new accounts)
4. Dashboard: Meal Plan, Grocery, Batch Prep, Pantry
5. Dev Controls (dashboard) for personas / trial day simulation

## Data

- 200+ ingredients in `data/ingredients.ts` (local primary catalog)
- 60+ meal-prep recipes in `data/recipes.ts` (local primary catalog)
- Optional enrichment via Open Food Facts + TheMealDB (keyless; never required)
- Onboarding extras: cuisine tags, spice level, cook-time cap, liked/weird tastes, budget up to $500, catalog search for pantry & dislikes
