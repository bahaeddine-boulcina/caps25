/**
 * DELETE /api/admins/:id — delete an admin (admin role only).
 * Protects against self-deletion and deleting the last admin.
 */

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { requireAdmin, requireAdminRole, getCurrentAdmin } from '@/lib/auth';

export async function DELETE(
  _req: Request,
  { params }: { params: { id: string } },
) {
  try {
    const auth = await requireAdminRole();
    if (auth instanceof Response) return auth;

    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Supabase service client not configured' }, { status: 500 });
    }

    const current = await getCurrentAdmin();
    if (!current) {
      return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
    }

    // Cannot delete yourself
    if (params.id === current.id) {
      return NextResponse.json({ error: 'Cannot delete your own account' }, { status: 400 });
    }

    // Prevent deleting the last admin
    const { data: adminCount } = await supabaseAdmin
      .from('admins')
      .select('id', { count: 'exact', head: true })
      .eq("role", 'admin');

    const target = await supabaseAdmin
      .from('admins')
      .select('role')
      .eq('id', params.id)
      .maybeSingle();

    if (target.error) throw target.error;
    if (!target.data) {
      return NextResponse.json({ error: 'Admin not found' }, { status: 404 });
    }

    if (target.data.role === 'admin' && (adminCount?.length ?? 0) <= 1) {
      return NextResponse.json({ error: 'Cannot delete the last admin account' }, { status: 400 });
    }

    const { error } = await supabaseAdmin.from('admins').delete().eq('id', params.id);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error('Error deleting admin:', error);
    return NextResponse.json({ error: 'Failed to delete admin' }, { status: 500 });
  }
}
