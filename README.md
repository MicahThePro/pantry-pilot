# PantryPilot

Precision custom meal prep, batch-cooking, and zero-waste grocery optimization.

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS v4
- Lucide React icons
- Client-side meal engine (`unitConverter`, `mealEngine`)
- **Cloudflare Workers + D1** API for email/password auth and account persistence (profile, meal plan, pantry, grocery checks, trial)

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

## Microsoft sign-in (optional)

Email/password against the Worker is the primary account path. MSAL remains available if configured:

1. Set `NEXT_PUBLIC_AZURE_CLIENT_ID` (and related vars) in `.env.local`.
2. Register the SPA redirect URI in Azure Portal.

## Product flows

1. Landing → Sign up / Sign in
2. Mock card → start free trial (persisted in D1)
3. 4-step onboarding → **Generate plan** (first plan for new accounts)
4. Dashboard: Meal Plan, Grocery, Batch Prep, Pantry
5. Dev Controls (dashboard) for personas / trial day simulation

## Data

- 60+ ingredients in `data/ingredients.ts`
- 24+ recipes in `data/recipes.ts`
