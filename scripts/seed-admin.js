/**
 * Seed the default admin account into Supabase.
 *
 * Usage:
 *   ADMIN_USERNAME=admin ADMIN_PASSWORD=... SESSION_SECRET=... \
 *   DATABASE_URL="..." node scripts/seed-admin.js
 *
 * Reads DATABASE_URL directly (pg) so it works without the Supabase client.
 * Idempotent: does nothing if a user with ADMIN_USERNAME already exists.
 */

import 'dotenv/config';
import { Pool } from 'pg';
import crypto from 'crypto';

const DATABASE_URL = process.env.DATABASE_URL;
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const PEPPER = process.env.SESSION_SECRET || '';

if (!DATABASE_URL) {
  console.error('DATABASE_URL is required');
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

const pool = new Pool({ connectionString: DATABASE_URL, ssl: false });

async function main() {
  const client = await pool.connect();
  try {
    const existing = await client.query('SELECT id FROM admins WHERE username = $1', [
      ADMIN_USERNAME,
    ]);
    if (existing.rows.length > 0) {
      console.log(`Admin "${ADMIN_USERNAME}" already exists — nothing to do.`);
      return;
    }

    const passwordHash = hashPassword(ADMIN_PASSWORD);
    const result = await client.query(
      `INSERT INTO admins (id, username, password_hash, role, created_at)
       VALUES (gen_random_uuid(), $1, $2, 'admin', now())
       RETURNING id, username, role`,
      [ADMIN_USERNAME, passwordHash]
    );
    console.log(`✅ Seeded default admin: ${result.rows[0].username} (role: ${result.rows[0].role})`);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});
