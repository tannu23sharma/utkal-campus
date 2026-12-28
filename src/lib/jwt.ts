const DEV_FALLBACK_SECRET = 'utkal-campus-local-dev-secret-key-at-least-32-chars';

function getSecretString(): string {
  const raw = process.env.JWT_SECRET;
  if (!raw || raw.trim().length < 32) {
    if (
      process.env.NODE_ENV === 'production' &&
      process.env.APP_ENV === 'production'
    ) {
      throw new Error(
        'JWT_SECRET must be configured with at least 32 characters in production'
      );
    }
    return DEV_FALLBACK_SECRET;
  }
  return raw.trim();
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function importHmacKey(): Promise<CryptoKey> {
  const secretBytes = new TextEncoder().encode(getSecretString());
  return crypto.subtle.importKey(
    'raw',
    secretBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

export interface JwtUserPayload {
  email: string;
  role: string;
  iat?: number;
}

export async function signAppJwt(user: JwtUserPayload): Promise<string> {
  const expMs = Number(process.env.JWT_EXPIRATION || '86400000');
  const expSeconds = Math.max(60, Math.floor(expMs / 1000));
  const nowSec = Math.floor(Date.now() / 1000);

  const encoder = new TextEncoder();
  const headerB64 = toBase64Url(
    encoder.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  );
  const payloadB64 = toBase64Url(
    encoder.encode(
      JSON.stringify({
        sub: user.email,
        role: user.role,
        iat: nowSec,
        exp: nowSec + expSeconds,
      })
    )
  );
  const signingInput = `${headerB64}.${payloadB64}`;
  const key = await importHmacKey();
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(signingInput));
  return `${signingInput}.${toBase64Url(new Uint8Array(sig))}`;
}

export async function verifyAppJwt(token: string): Promise<JwtUserPayload | null> {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    const key = await importHmacKey();
    const sigBytes = fromBase64Url(sigB64);
    const dataBytes = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const valid = await crypto.subtle.verify(
      'HMAC',
      key,
      sigBytes.buffer as ArrayBuffer,
      dataBytes
    );
    if (!valid) return null;

    const payloadJson = new TextDecoder().decode(fromBase64Url(payloadB64));
    const payload = JSON.parse(payloadJson) as {
      sub?: unknown;
      role?: unknown;
      exp?: unknown;
      iat?: unknown;
    };
    if (typeof payload.sub !== 'string' || !payload.sub) return null;
    if (
      typeof payload.exp === 'number' &&
      payload.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    const role = typeof payload.role === 'string' ? payload.role : 'STUDENT';
    const iat = typeof payload.iat === 'number' ? payload.iat : undefined;
    return { email: payload.sub, role, iat };
  } catch {
    return null;
  }
}
