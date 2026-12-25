# Trek Marathon — Next.js + Supabase

This is the Next.js 15 (App Router) + Supabase rewrite of the Trek Marathon
registration system. It replaces the old Express + PostgreSQL + Prisma/Neon
stack.

**Stack**
- **Frontend & API:** Next.js 15 App Router (React 19)
- **Database & Auth storage:** Supabase (PostgreSQL)
- **Sessions:** httpOnly cookie + `admin_sessions` table in Supabase
- **Payments:** Chargily (Edahabia) checkout + webhook
- **Styling:** `app/globals.css` (ported from the original `style.css`, 3-language + RTL)
- **i18n:** English / French / Arabic (`components/lang-provider.tsx`)

## What changed

| Before (old) | After (new) |
|---|---|
| Express server (`server.js`) | Next.js API Routes (`app/api/*`) |
| Plain HTML/CSS/JS pages | Next.js App Router pages (`app/*/page.tsx`) |
| PostgreSQL + Prisma 8 | Supabase (PostgreSQL) |
| In-memory sessions | Supabase `admin_sessions` + httpOnly cookie |
| Neon / Render hosting | Vercel (or any Next.js host) — **NOT Render** |
| File-upload payment proof | Chargily checkout (payment handled by Chargily) |

The Chargily payment flow that was broken has been fixed:
- `POST /api/payments/checkout` validates input, creates a Chargily checkout
  session, stores the submission as `pending` with the Chargily checkout id,
  and returns the checkout URL.
- `POST /api/webhooks/chargily` receives Chargily payment events and flips the
  submission to `accepted` or `denied`.
- `/success` and `/failure` pages handle the payer's return from Chargily.

## 1. Create the Supabase project

1. Go to https://app.supabase.com and create a new project (e.g. `trek-marathon`).
2. Open **Project Settings → API** and copy:
   - **Project URL**
   - **anon public** key
   - **service_role** secret key (server-only — never expose to the browser)
3. Open **SQL Editor**, paste the contents of
   `supabase/migrations/001_initial_schema.sql` and run it.
   This creates the `admins`, `admin_sessions`, and `submissions` tables.

See `supabase/README.md` for the detailed steps.

## 2. Environment variables

Copy `.env.example` to `.env.local` and fill in every value.

**What to add and where:**

| Variable | Where to get it | Example |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → Project URL | `https://abcdef.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API → anon public key | `eyJhbGci…` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → service_role secret key | `eyJhbGci…` (server-only!) |
| `NEXT_PUBLIC_APP_URL` | Your app's public URL | `http://localhost:3000` (dev) / `https://trek.vercel.app` (prod) |
| `DATABASE_URL` | Only needed by `scripts/seed-admin.js`; Supabase → Database → connection string | `postgresql://postgres:…@db.…supabase.co:5432/postgres` |
| `ADMIN_USERNAME` | You choose | `admin` |
| `ADMIN_PASSWORD` | You choose (change before shipping) | a strong password |
| `SESSION_SECRET` | Random string, e.g. `openssl rand -base64 24` | a random secret (password hashing pepper) |
| `HCAPTCHA_SITE_KEY` | https://hcaptcha.com | site key (leave empty to disable in dev) |
| `HCAPTCHA_SECRET_KEY` | https://hcaptcha.com | secret key (server-only) |
| `CHARGILY_API_KEY` | https://dashboard.chargily.com/ | your Chargily API key |
| `CHARGILY_API_BASE` | Your Chargily dashboard (sandbox may differ) | `https://api.chargily.com` |
| `CHARGILY_MODE` | `test` or `live` (informational) | `test` |
| `CHARGILY_PRICE_ID` | Chargily dashboard → Prices (pre-created price) | your price id |
| `CHARGILY_SUCCESS_URL` | Your app + `/success` | `https://trek.vercel.app/success` |
| `CHARGILY_FAILURE_URL` | Your app + `/failure` | `https://trek.vercel.app/failure` |

**Where to add them:**
- **Local development:** `.env.local` (gitignored, never commit).
- **Production (Vercel):** Project Settings → Environment Variables. Add every
  variable above. The `NEXT_PUBLIC_*` ones are also needed at build time.

## 3. Seed the default admin

After running the migration, create the first admin account:

```bash
npm run db:setup
# i.e. ADMIN_USERNAME=admin ADMIN_PASSWORD=... SESSION_SECRET=... \
#   DATABASE_URL="..." node scripts/seed-admin.js
```

The seed script is idempotent: it does nothing if `ADMIN_USERNAME` already
exists. You can also create additional admins through the dashboard once logged
in, or directly in Supabase.

The default admin is seeded automatically on first use when the `admins` table
is empty and `ADMIN_USERNAME`/`ADMIN_PASSWORD` are set.

## 4. Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000 — the public registration page.

Admin:
- Login: http://localhost:3000/login
- Dashboard: http://localhost:3000/dashboard (requires a valid session)

## 5. Chargily webhook (production)

Register this URL in your Chargily dashboard as the webhook endpoint:

```
https://your-app.vercel.app/api/webhooks/chargily
```

Also set `CHARGILY_SUCCESS_URL` and `CHARGILY_FAILURE_URL` to your deployed
`/success` and `/failure` pages.

## 6. Deploy

Deploy to Vercel (recommended for Next.js):

1. Push the repo to GitHub.
2. Import it in Vercel.
3. Add all the environment variables from the table above in
   **Vercel → Project Settings → Environment Variables**.
4. Deploy. Re-point `CHARGILY_*_URL` to your Vercel URL and register the
   webhook in Chargily.

Do **not** deploy to Render — this project no longer uses the Render stack.

## 7. Project structure

```
trek/
├── app/
│   ├── layout.tsx              # Root layout (CSS, lang provider, header)
│   ├── page.tsx                # Public registration form (/)
│   ├── login/page.tsx          # Admin login (/login)
│   ├── dashboard/page.tsx      # Admin dashboard (/dashboard)
│   ├── success/page.tsx        # Payment success (/success)
│   ├── failure/page.tsx        # Payment failure (/failure)
│   ├── globals.css             # Ported styles (3-language + RTL)
│   └── api/
│       ├── auth/login/route.ts
│       ├── auth/verify/route.ts
│       ├── auth/logout/route.ts
│       ├── payments/checkout/route.ts   # Chargily checkout creation
│       ├── webhooks/chargily/route.ts   # Chargily payment webhook
│       ├── submissions/route.ts         # list + create
│       ├── submissions/stats/route.ts   # counts by status
│       ├── submissions/[id]/route.ts    # get / update status / delete
│       ├── admins/route.ts              # list + create admin
│       ├── admins/[id]/route.ts         # delete admin
│       └── health/route.ts              # health check
├── components/
│   ├── lang-provider.tsx       # i18n provider (EN/FR/AR + RTL)
│   ├── header.tsx              # Shared header + language switcher
│   └── translations.ts         # Translation strings
├── lib/
│   ├── supabase.ts             # Supabase clients (anon + service role)
│   └── auth.ts                 # Password hashing + session helpers
├── scripts/
│   └── seed-admin.js           # Seed default admin into Supabase
├── supabase/
│   ├── migrations/
│   │   └── 001_initial_schema.sql
│   └── README.md               # Supabase setup steps
├── next.config.ts
├── tsconfig.json
├── package.json
├── .env.example                # Copy to .env.local and fill in secrets
├── .env.local                  # Local secrets (gitignored)
├── .gitignore
└── SETUP.md                    # this file
```

## 8. API endpoints

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | none | Health check |
| POST | `/api/auth/login` | none | Admin login (sets httpOnly session cookie) |
| GET | `/api/auth/verify` | cookie | Verify session |
| POST | `/api/auth/logout` | cookie | Logout (clears session) |
| POST | `/api/payments/checkout` | none | Create Chargily checkout + pending submission |
| POST | `/api/webhooks/chargily` | none | Chargily payment webhook |
| GET | `/api/submissions` | admin | List submissions (filter, search, paginate) |
| POST | `/api/submissions` | admin | Create a pending submission |
| GET | `/api/submissions/:id` | admin | Get one submission |
| PATCH | `/api/submissions/:id` | admin | Update payment status |
| DELETE | `/api/submissions/:id` | admin role | Delete submission |
| GET | `/api/admins` | admin | List admins |
| POST | `/api/admins` | admin role | Create admin |
| DELETE | `/api/admins/:id` | admin role | Delete admin |

## 9. Features

- ✅ Registration form with custom validation + RTL (EN/FR/AR)
- ✅ Chargily (Edahabia) checkout + webhook (payment flow fixed)
- ✅ Success / failure return pages
- ✅ Admin login with httpOnly session cookie (works on serverless)
- ✅ Admin dashboard: stats, search, filter, pagination
- ✅ Accept / Deny / Mark Pending + print list + image modal
- ✅ Admin management (create/delete, lockout protection)

## Security notes

- `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD`, `SESSION_SECRET`,
  `HCAPTCHA_SECRET_KEY`, `CHARGILY_API_KEY` are **server-only** — never commit
  them and never expose them to the browser.
- `.env.local` is gitignored. On your host, set these as platform environment
  variables, not in the repo.
- Change `ADMIN_PASSWORD` and `SESSION_SECRET` before shipping.
