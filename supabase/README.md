# Supabase setup — Trek Marathon

The old Neon/Render stack is replaced by Supabase. You need to do this once
(you, the project owner — I cannot create the project in your Supabase account).

## 1. Create the project

1. Go to https://app.supabase.com and create a new project, e.g. `trek-marathon`.
2. Wait for it to be ready, then open **Project Settings → API**.
3. Copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role** secret key → `SUPABASE_SERVICE_ROLE_KEY` (server-only!)

## 2. Create the tables

Open **SQL Editor** in the Supabase dashboard, paste the contents of
`supabase/migrations/001_initial_schema.sql` and run it.

This creates: `admins`, `admin_sessions`, `submissions` (+ indexes).

## 3. Environment variables

Copy `.env.example` to `.env.local` and fill in every value (see the
**"Environment variables"** section of SETUP.md / the end of this document).

The default admin account is created automatically on first login attempt when
the `admins` table is empty, using `ADMIN_USERNAME` / `ADMIN_PASSWORD` from
`.env.local`. Change both before shipping.

## 4. Developing locally

```bash
npm run dev
# open http://localhost:3000
```

## 5. Deploying

Deploy the Next.js app to Vercel (or any Next.js host) — NOT Render — and set
all the server environment variables (`SUPABASE_SERVICE_ROLE_KEY`,
`ADMIN_PASSWORD`, `SESSION_SECRET`, `CHARGILY_*`, `HCAPTCHA_*`, …) in the
hosting dashboard. The `NEXT_PUBLIC_*` variables are also needed at build time.

Re-point `CHARGILY_SUCCESS_URL` / `CHARGILY_FAILURE_URL` to your deployed app,
e.g. `https://trek.vercel.app/success`, and register the webhook URL
`https://trek.vercel.app/api/webhooks/chargily` in your Chargily dashboard.
