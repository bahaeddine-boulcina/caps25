/**
 * Seed the default admin account into Supabase.
 *
 * Usage:
 *   ADMIN_USERNAME=admin ADMIN_PASSWORD=... SESSION_SECRET=... \
 *   SUPABASE_URL="..." SUPABASE_SERVICE_ROLE_KEY="..." \
 *   node scripts/seed-admin.js
 *
 * Idempotent: does nothing if a user with ADMIN_USERNAME already exists.
 */

import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const PEPPER = process.env.SESSION_SECRET || '';

if (!SUPABASE_URL) {
  console.error('SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) is required');
  process.exit(1);
}
if (!SUPABASE_SERVICE_ROLE_KEY) {
  console.error('SUPABASE_SERVICE_ROLE_KEY is required');
  process.exit(1);
}
if (!ADMIN_PASSWORD || ADMIN_PASSWORD === 'CHANGE_ME') {
  console.error('ADMIN_PASSWORD must be set to a real value');
  process.exit(1);
}
if (!PEPPER) {
  console.error('SESSION_SECRET is required');
  process.exit(1);
}

const ITERATIONS = 100_000;
const KEY_LEN = 64;
const SALT_LEN = 16;

function hashPassword(password) {
  const salt = crypto.randomBytes(SALT_LEN).toString('hex');
  const derived = crypto.pbkdf2Sync(password + PEPPER, salt, ITERATIONS, KEY_LEN, 'sha256');
  return `pbkdf2:${salt}:${ITERATIONS}:${derived.toString('hex')}`;
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

async function main() {
  const { data: existing, error: lookupError } = await supabase
    .from('admins')
    .select('id')
    .eq('username', ADMIN_USERNAME)
    .maybeSingle();

  if (lookupError) {
    console.error('❌ Lookup failed:', lookupError.message);
    process.exit(1);
  }

  if (existing) {
    console.log(`Admin "${ADMIN_USERNAME}" already exists — nothing to do.`);
    return;
  }

  const passwordHash = hashPassword(ADMIN_PASSWORD);
  const { data, error } = await supabase
    .from('admins')
    .insert({
      username: ADMIN_USERNAME,
      password_hash: passwordHash,
      role: 'admin',
    })
    .select('id, username, role')
    .single();

  if (error) {
    console.error('❌ Insert failed:', error.message);
    process.exit(1);
  }

  console.log(`✅ Seeded default admin: ${data.username} (role: ${data.role})`);
}

main().catch((err) => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});
