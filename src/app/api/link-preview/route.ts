import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/errors';
import { fetchLinkPreview } from '@/lib/linkPreview';

export async function GET(req: NextRequest) {
  try {
    const url = req.nextUrl.searchParams.get('url') || '';
    const preview = await fetchLinkPreview(url);
    if (!preview) {
      return NextResponse.json({ unavailable: true });
    }
    return NextResponse.json(preview);
  } catch (err) {
    return handleApiError(err);
  }
}
