import { NextResponse } from 'next/server';

const OAUTH_ONLY_MESSAGE =
  'Email and password registration is disabled. Please continue with GitHub or Azure.';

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
