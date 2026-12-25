-- Trek Marathon — Supabase initial schema
-- Run this in your Supabase project's SQL Editor (https://app.supabase.com/project/_/sql)
-- or via the Supabase CLI: supabase db push

-- gen_random_uuid() comes from pgcrypto
create extension if not exists pgcrypto;

-- Admin accounts (username/password, server-side auth only)
create table if not exists admins (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  password_hash text not null,
  role text not null check (role in ('admin', 'manager')) default 'admin',
  created_at timestamptz default now()
);

-- Server-backed admin sessions (httpOnly cookie -> token_hash lookup)
create table if not exists admin_sessions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references admins(id) on delete cascade,
  token_hash text unique not null,
  expires_at timestamptz not null,
  created_at timestamptz default now()
);

create index if not exists admin_sessions_admin_id_idx on admin_sessions(admin_id);
create index if not exists admin_sessions_expires_idx on admin_sessions(expires_at);

-- Marathon registrations with Chargily (Edahabia) payment tracking
create table if not exists submissions (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  date_of_birth date not null,
  submitted_at timestamptz default now(),
  payment_status text not null check (payment_status in ('pending', 'accepted', 'denied')) default 'pending',
  chargily_checkout_id text,     -- Chargily checkout id returned at payment creation
  chargily_payment_id text,      -- Chargily transaction/payment ID (set by webhook)
  chargily_amount integer,       -- amount in DZD
  payment_method text,           -- e.g., 'edahabia', 'CIB' (set by webhook)
  failure_reason text,           -- reason for payment failure (set by webhook)
  chargily_paid_at timestamptz,  -- set by webhook
  email text,                    -- customer email (from checkout form or Chargily webhook)
  phone text,                    -- customer phone (from checkout form or Chargily webhook)
  tshirt_number integer,         -- auto-increment number for t-shirt printing
  created_at timestamptz default now()
);

create index if not exists submissions_name_idx on submissions(first_name, last_name);
create index if not exists submissions_status_idx on submissions(payment_status);
create index if not exists submissions_submitted_at_idx on submissions(submitted_at desc);

-- Row-level security is intentionally NOT enabled: the Next.js server talks to
-- Supabase with the SERVICE_ROLE key (kept server-only), which bypasses RLS.
-- The browser never holds the service role key; it only talks to our Next.js
-- server actions and API routes, which enforce their own authorization.
