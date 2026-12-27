import { NextResponse } from 'next/server';

const OAUTH_ONLY_MESSAGE =
  'Email confirmation links are disabled. Please continue with GitHub or Azure.';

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

export async function GET() {
  return disabledResponse();
}
