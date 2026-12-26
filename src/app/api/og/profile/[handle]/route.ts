import { NextRequest } from 'next/server';
import { renderDefaultOgImage, renderOgImage } from '@/lib/ogRenderer';
import { findPublicProfile } from '@/lib/ogService';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ handle: string }> }
) {
  const { handle } = await context.params;
  const clean = handle.endsWith('.png') ? handle.slice(0, -4) : handle;
  try {
    const profile = await findPublicProfile(decodeURIComponent(clean));
    if (!profile) {
      return renderDefaultOgImage();
    }
    return renderOgImage({
      title: profile.full_name || 'Utkal Student',
      subtitle: `@${profile.username}`,
      avatarName: profile.full_name || 'Utkal Student',
      avatarUrl: profile.profile_picture_url,
      titleSize: 54,
    });
  } catch {
    return renderDefaultOgImage();
  }
}
