import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { buildSecurityPayload, hasActivePassword } from '@/lib/securityPayload';
import { getSupabaseAdmin } from '@/lib/supabase';

const SUPPORTED_PROVIDERS = new Set(['google', 'github', 'microsoft', 'azure']);

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ provider: string }> }
) {
  try {
    const { provider } = await context.params;
    const normalized = (provider || '').trim().toLowerCase();
    if (!SUPPORTED_PROVIDERS.has(normalized)) {
      return NextResponse.json(
        {
          error: "This sign-in option isn't supported.",
          message: "This sign-in option isn't supported.",
        },
        { status: 400 }
      );
    }

    const user = await getCurrentUser(req);
    const supabase = getSupabaseAdmin();
    const { data } = await supabase
      .from('user_identities')
      .select('provider')
      .eq('user_id', user.id);

    const rows = (data || []) as { provider: string }[];
    const isConnected = rows.some(
      (i) => i.provider.toLowerCase() === normalized
    );
    if (!isConnected) {
      return NextResponse.json(
        {
          error: 'Provider is not connected.',
          message: 'Provider is not connected.',
        },
        { status: 404 }
      );
    }

    const activeMethods = (hasActivePassword(user) ? 1 : 0) + rows.length;
    if (activeMethods <= 1) {
      return NextResponse.json(
        {
          error: 'At least one sign-in method required',
          message: 'At least one sign-in method required',
        },
        { status: 400 }
      );
    }

    await supabase
      .from('user_identities')
      .delete()
      .eq('user_id', user.id)
      .ilike('provider', normalized);

    return NextResponse.json({
      ...(await buildSecurityPayload(user)),
      message: `Disconnected ${normalized}.`,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
