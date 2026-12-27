import { NextResponse } from 'next/server';

const OAUTH_ONLY_MESSAGE =
  'Password management is disabled. Sign in with Google, GitHub, or Microsoft.';

function disabledResponse() {
  return NextResponse.json(
    {
      code: 'ACCESS_DENIED',
      message: OAUTH_ONLY_MESSAGE,
      error: OAUTH_ONLY_MESSAGE,
    },
    { status: 403 }
  );
}

export async function POST() {
  return disabledResponse();
}

export async function DELETE() {
  return disabledResponse();
}
