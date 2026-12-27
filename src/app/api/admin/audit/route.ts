import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { assertAdmin } from '@/lib/rbac';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(req: NextRequest) {
  try {
    const actor = await getCurrentUser(req);
    assertAdmin(actor);
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('admin_audit_logs')
      .select(
        'id, actor_name, actor_role, action, target_type, target_id, target_label, reason, created_at'
      )
      .order('created_at', { ascending: false })
      .limit(100);

    return NextResponse.json({
      logs: ((data || []) as {
        id: number;
        actor_name: string;
        actor_role: string;
        action: string;
        target_type: string | null;
        target_id: string | null;
        target_label: string | null;
        reason: string | null;
        created_at: string;
      }[]).map((row) => ({
        id: Number(row.id),
        actorName: row.actor_name,
        actorRole: row.actor_role === 'STUDENT' ? 'USER' : row.actor_role,
        action: row.action,
        targetType: row.target_type,
        targetId: row.target_id,
        targetLabel: row.target_label,
        reason: row.reason,
        createdAt: row.created_at,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
