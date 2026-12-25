/**
 * GET /api/admins — list admins (no password hashes) (admin only).
 * POST /api/admins — create a new admin (admin role only).
 */

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { requireAdmin, requireAdminRole, hashPassword } from '@/lib/auth';
import crypto from 'crypto';

function toCamel(row: any) {
  return { id: row.id, username: row.username, role: row.role, createdAt: row.created_at };
}

// ---------------------------------------------------------------------------
// GET
// ---------------------------------------------------------------------------
export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth instanceof Response) return auth;

    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase service client not configured' }, { status: 500 });
    }

    const { data, error } = await supabaseAdmin
      .from('admins')
      .select('id, username, role, created_at')
      .order('created_at', { ascending: false });

    if (error) throw error;

    return NextResponse.json({ admins: (data || []).map(toCamel) });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error('Error listing admins:', error);
    return NextResponse.json({ error: 'Failed to list admins' }, { status: 500 });
  }
}

// ---------------------------------------------------------------------------
// POST
// ---------------------------------------------------------------------------
export async function POST(req: Request) {
  try {
    const auth = await requireAdminRole();
    if (auth instanceof Response) return auth;

    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase service client not configured' }, { status: 500 });
    }

    const { username, password, role } = (await req.json()) as {
      username?: string;
      password?: string;
      role?: string;
    };

    if (!username || !password) {
      return NextResponse.json({ error: 'Username and password are required' }, { status: 400 });
    }

    if (!role || !['admin', 'manager'].includes(role)) {
      return NextResponse.json({ error: 'Role must be: admin or manager' }, { status: 400 });
    }

    const passwordHash = hashPassword(password);

    const { data, error } = await supabaseAdmin
      .from('admins')
      .insert({
        id: crypto.randomUUID(),
        username,
        password_hash: passwordHash,
        role,
      })
      .select('id, username, role, created_at')
      .single();

    if (error) {
      // Duplicate username
      return NextResponse.json({ error: 'Username already exists' }, { status: 409 });
    }

    return NextResponse.json({ admin: toCamel(data) }, { status: 201 });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error('Error creating admin:', error);
    return NextResponse.json({ error: 'Failed to create admin' }, { status: 500 });
  }
}
