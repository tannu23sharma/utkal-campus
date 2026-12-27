import { and, eq, ilike } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { db, userIdentities } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { buildSecurityPayload } from '@/lib/securityPayload';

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
    const rows = await db
      .select({ provider: userIdentities.provider })
      .from(userIdentities)
      .where(eq(userIdentities.userId, user.id));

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

    if (rows.length <= 1) {
      return NextResponse.json(
        {
          error: 'At least one sign-in method required',
          message: 'At least one sign-in method required',
        },
        { status: 400 }
      );
    }

    await db
      .delete(userIdentities)
      .where(
        and(
          eq(userIdentities.userId, user.id),
          ilike(userIdentities.provider, normalized)
        )
      );

    return NextResponse.json({
      ...(await buildSecurityPayload(user)),
      message: `Disconnected ${normalized}.`,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
