import { NextResponse } from 'next/server';

const OAUTH_ONLY_MESSAGE =
  'Password management is disabled. Sign in with Google, GitHub, or Microsoft.';

export async function POST() {
  return NextResponse.json(
    {
      code: 'ACCESS_DENIED',
      message: OAUTH_ONLY_MESSAGE,
      error: OAUTH_ONLY_MESSAGE,
    },
    { status: 403 }
  );
}
