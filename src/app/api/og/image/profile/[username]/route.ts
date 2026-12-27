import { NextRequest } from 'next/server';
import { GET as handleProfileOg } from '@/app/api/og/profile/[handle]/route';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  const { username } = await context.params;
  return handleProfileOg(req, { params: Promise.resolve({ handle: username }) });
}
