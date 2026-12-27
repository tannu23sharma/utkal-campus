import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/errors';
import { resolveOgMeta } from '@/lib/ogService';

export async function GET(req: NextRequest) {
  try {
    const path = req.nextUrl.searchParams.get('path') || '/';
    const origin =
      process.env.FRONTEND_URL?.replace(/\/$/, '') || req.nextUrl.origin;
    const meta = await resolveOgMeta(path, origin);
    return NextResponse.json(meta);
  } catch (err) {
    return handleApiError(err);
  }
}
