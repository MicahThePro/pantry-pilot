# PantryPilot

Precision custom meal prep, batch-cooking, and zero-waste grocery optimization.

## Stack

- Next.js App Router + TypeScript
- Tailwind CSS v4
- Lucide React icons
- Client-side meal engine (`unitConverter`, `mealEngine`) for scoring, grocery consolidation, price-per-serving, and batch timelines
- **Cloudflare Workers + D1** API for email/password + Microsoft Entra SSO and account persistence (profile, meal plan, pantry, grocery checks, trial)
- **MSAL (auth code + PKCE)** on signup/signin; Worker verifies ID tokens and issues `pp_session` cookies
- **AI-only meal generation** via **Cloudflare Workers AI** (free daily Neurons; no user API keys, no paid food APIs)

## AI meal generation (free path)

Plan generation does **not** rely on a big static recipe database or paid LLM keys.

| Layer | What it does | Cost / keys |
|-------|----------------|-------------|
| **Primary** — `POST /meals/generate` on the Worker | Cloudflare Workers AI (`@cf/zai-org/glm-4.7-flash`) with JSON schema (+ `json_object` retry); receives full preferences (diet, allergies, dislikes, cuisines, spice, budget, cook time, household, goals, pantry) and returns a fresh recipe pool | Cloudflare free Neuron allocation (binding — nothing on the client) |
| **Fallback** — `lib/ai/generativePlanner.ts` | Preference-aware deterministic generative planner (builds recipes from ingredient templates; not sampling the static DB) | Fully offline / free |
| **Tiny last resort** | Small static slice only if generation fails mid-flow | Free |

Existing engines still run on the AI pool: pantry/synergy scoring, grocery consolidation + pantry credit, price-per-serving, weekly macros, batch-prep timeline.

**Why Workers AI (not Groq/Gemini/user keys):** binding keeps secrets off the browser; free tier needs no user signup; fits the existing `pantrypilot-api` Worker. A high-quality generative planner covers local/dev when the AI binding is offline.

### Optional food search (not used for plan generation)

- `GET /api/foods/search?q=…` — local-first pantry/dislike search, then Open Food Facts (keyless)
- Local ingredient dictionary still powers unit conversion + grocery aisles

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
# terminal A — Worker on http://localhost:8787
npm run api:dev

# terminal B — Next.js
cp .env.example .env.local   # sets NEXT_PUBLIC_API_URL=http://localhost:8787
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

**Session cookies:** keep the SPA host and `NEXT_PUBLIC_API_URL` on the same site locally (`localhost` with `localhost`, not `localhost` → `127.0.0.1`). Cross-site HTTPS (e.g. localhost → `*.workers.dev`) uses `SameSite=None; Secure; Partitioned`.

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
| POST | `/meals/generate` | Auth required. Body `{ profile }` → Workers AI recipe pool (`recipes`, optional `ingredients`, `log`) |

Auth uses **PBKDF2-SHA256** password hashes (Web Crypto) and an **HttpOnly** `pp_session` cookie (HMAC’d token stored in D1).

### Workers AI binding

`workers/wrangler.jsonc` includes `"ai": { "binding": "AI" }`. Model: `@cf/zai-org/glm-4.7-flash` (free-tier catalog model). Older `@cf/meta/llama-3.1-8b-instruct` was **removed** from Workers AI (410 Gone) — redeploy after pulling this fix.

```bash
npm run api:deploy
```

Local `npm run api:dev` uses the same binding (requires Wrangler login for real model calls). Without it, the app automatically uses the on-device generative planner.

#### Cloudflare dashboard steps (Micah)

1. **Workers AI access** — Cloudflare Dashboard → **AI** → **Workers AI**. Accept terms / enable Workers AI on the account if prompted. Free plan includes **10,000 Neurons/day**.
2. **Confirm binding** — after `wrangler deploy`, open the `pantrypilot-api` Worker → **Settings** → **Bindings** and verify `AI` is listed.
3. **CORS for your frontend** — set `vars.CORS_ORIGIN` in `workers/wrangler.jsonc` to your real frontend origin(s), comma-separated (e.g. `http://localhost:3000,https://your-app.example.com`), then redeploy. The Worker always allows `http://localhost:3000` and `http://127.0.0.1:3000`. Credentialed browser calls fail without a matching origin.
4. **Frontend API URL** — set `NEXT_PUBLIC_API_URL` to `https://pantrypilot-api.<subdomain>.workers.dev` and rebuild the Next app. Session cookie is `SameSite=None; Secure; Partitioned` for that cross-site setup.
5. **Smoke check** — `GET /health` should return `{ "aiBinding": true, "aiModel": "@cf/zai-org/glm-4.7-flash", ... }`. After signup, **Build my meal plan** should finish within ~15s (Workers AI or on-device fallback) — it must not hang on “Asking free Workers AI…”.
6. **If still falling back** — Dashboard → Workers AI → usage/errors (neuron quota, 429, model 403 paid-only). Browser Network tab: `POST /meals/generate` should be `200` with `source: "workers-ai"`, or `504`/`408` then the on-device planner.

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
3. 2-step onboarding (advanced options collapsed) → **Build my meal plan** (AI / generative)
4. Dashboard: Meal Plan, Grocery, Batch Prep, Pantry
5. Dev Controls (dashboard) for personas / trial day simulation (mock card trial stays; no Instant Demo account)

## Data

- Ingredient dictionary in `data/ingredients.ts` (units, aisles, prices — used by engines + pantry search)
- Static `data/recipes.ts` is **not** the plan-generation source (tiny mid-flow fallback only)
- AI / generative recipes register into the runtime catalog for grocery + batch engines
- Onboarding: diet, allergies, dislikes, pantry, schedule, budget, household; advanced = cuisine, spice, cook-time, likes, tools
