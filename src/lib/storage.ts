import crypto from 'node:crypto';
import { ApiError } from './errors';
import { getSupabaseAdmin, getSupabaseUrl } from './supabase';

export const RESOURCES_BUCKET = 'utkal-resources';
export const RESOURCE_PREVIEWS_BUCKET = 'utkal-resource-previews';
export const MEDIA_BUCKET = 'utkal-media';
export const AVATARS_BUCKET = 'utkal-avatars';
export const STORAGE_PREFIX = 'storage://';

function getDefaultSignedUrlTtl(): number {
  const raw = Number(process.env.SUPABASE_SIGNED_URL_TTL || '900');
  return Number.isFinite(raw) && raw > 0 ? raw : 900;
}

export function toStorageRef(bucket: string, objectKey: string): string {
  return `${STORAGE_PREFIX}${bucket}/${objectKey}`;
}

export function parseStorageRef(
  ref: string | null | undefined
): [string, string] | null {
  if (!ref || !ref.startsWith(STORAGE_PREFIX)) {
    return null;
  }
  const rest = ref.slice(STORAGE_PREFIX.length);
  const slash = rest.indexOf('/');
  if (slash <= 0 || slash >= rest.length - 1) {
    return null;
  }
  const bucket = rest.slice(0, slash);
  const key = rest.slice(slash + 1);
  if (key.includes('..') || key.includes('\\')) {
    return null;
  }
  return [bucket, key];
}

export async function uploadObject(
  bucket: string,
  objectKey: string,
  bytes: Uint8Array | Buffer,
  contentType: string
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.storage
    .from(bucket)
    .upload(objectKey, bytes, {
      contentType: contentType || 'application/octet-stream',
      upsert: true,
    });
  if (error) {
    throw new ApiError(400, 'VALIDATION_FAILED', "Couldn't save that file.");
  }
}

export async function downloadObject(
  bucket: string,
  objectKey: string
): Promise<Uint8Array> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.storage
    .from(bucket)
    .download(objectKey);
  if (error || !data) {
    throw new ApiError(404, 'NOT_FOUND');
  }
  const ab = await data.arrayBuffer();
  return new Uint8Array(ab);
}

export async function deleteStorageRef(
  ref: string | null | undefined
): Promise<void> {
  const parsed = parseStorageRef(ref);
  if (!parsed) return;
  try {
    const supabase = getSupabaseAdmin();
    await supabase.storage.from(parsed[0]).remove([parsed[1]]);
  } catch {
  }
}

export function extractMediaJsonRefs(
  mediaJson: string | null | undefined
): string[] {
  if (!mediaJson || !mediaJson.trim()) return [];
  try {
    const parsed = JSON.parse(mediaJson) as unknown;
    if (!Array.isArray(parsed)) return [];
    const refs: string[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const url = (item as { url?: unknown }).url;
      if (typeof url === 'string' && parseStorageRef(url)) {
        refs.push(url);
      }
    }
    return refs;
  } catch {
    return [];
  }
}

const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();

function normalizeSignedPath(rawSignedUrl: string): string {
  const base = getSupabaseUrl().replace(/\/$/, '');
  let signed = rawSignedUrl.trim();
  if (!signed) return signed;
  if (signed.startsWith(base)) {
    signed = signed.slice(base.length);
  }
  if (signed.startsWith('/storage/v1/')) return signed;
  if (signed.startsWith('/object/')) return `/storage/v1${signed}`;
  return signed;
}

function getCachedSignedUrl(cacheKey: string): string | null {
  const entry = signedUrlCache.get(cacheKey);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    signedUrlCache.delete(cacheKey);
    return null;
  }
  return entry.url;
}

function setCachedSignedUrl(
  cacheKey: string,
  url: string,
  expiresInSeconds: number
) {
  const cacheSeconds = Math.min(Math.max(expiresInSeconds - 60, 0), 300);
  if (cacheSeconds <= 0) return;
  signedUrlCache.set(cacheKey, {
    url,
    expiresAt: Date.now() + cacheSeconds * 1000,
  });
}

export async function createSignedUploadUrl(
  bucket: string,
  objectKey: string
): Promise<{ signedUrl: string; token: string; path: string }> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUploadUrl(objectKey, { upsert: false });
  if (error || !data?.signedUrl || !data?.token || !data?.path) {
    throw new ApiError(500, 'UNKNOWN', "Couldn't prepare file upload.");
  }
  return {
    signedUrl: data.signedUrl,
    token: data.token,
    path: data.path,
  };
}

export type UploadPurpose =
  | 'resource'
  | 'resource-preview'
  | 'post-image'
  | 'comment-media';

export interface UploadReceiptPayload {
  userId: number;
  bucket: string;
  path: string;
  purpose: UploadPurpose;
  contentType: string;
  sizeBytes: number;
  originalName: string;
  exp: number;
}

function getUploadReceiptSecret(): string {
  const secret = (
    process.env.JWT_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    ''
  ).trim();
  if (!secret) {
    throw new ApiError(500, 'UNKNOWN');
  }
  return secret;
}

export function signUploadReceipt(
  payload: Omit<UploadReceiptPayload, 'exp'>,
  ttlSeconds: number = 900
): string {
  const fullPayload: UploadReceiptPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', getUploadReceiptSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyUploadReceipt(
  token: string,
  expectedUserId: number,
  expectedPurpose: UploadPurpose
): UploadReceiptPayload {
  if (typeof token !== 'string' || !token.includes('.')) {
    throw new ApiError(400, 'VALIDATION_FAILED', 'Invalid upload token.');
  }
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) {
    throw new ApiError(400, 'VALIDATION_FAILED', 'Invalid upload token.');
  }
  const expectedSig = crypto
    .createHmac('sha256', getUploadReceiptSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    throw new ApiError(400, 'VALIDATION_FAILED', 'Invalid upload token.');
  }
  let parsed: UploadReceiptPayload;
  try {
    parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as UploadReceiptPayload;
  } catch {
    throw new ApiError(400, 'VALIDATION_FAILED', 'Invalid upload token.');
  }
  if (parsed.exp < Math.floor(Date.now() / 1000)) {
    throw new ApiError(
      400,
      'VALIDATION_FAILED',
      'Upload link expired. Please try again.'
    );
  }
  if (parsed.userId !== expectedUserId) {
    throw new ApiError(403, 'ACCESS_DENIED');
  }
  if (parsed.purpose !== expectedPurpose) {
    throw new ApiError(400, 'VALIDATION_FAILED', 'Invalid upload token.');
  }
  return parsed;
}

export async function createSignedUrl(
  bucket: string,
  objectKey: string,
  expiresInSeconds: number = getDefaultSignedUrlTtl()
): Promise<string | null> {
  const cacheKey = `${bucket}/${objectKey}:${expiresInSeconds}`;
  const cached = getCachedSignedUrl(cacheKey);
  if (cached) return cached;

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(objectKey, expiresInSeconds);
    if (error || !data?.signedUrl) return null;

    const normalized = normalizeSignedPath(data.signedUrl);
    setCachedSignedUrl(cacheKey, normalized, expiresInSeconds);
    return normalized;
  } catch {
    return null;
  }
}

export async function resolveSignedUrl(
  ref: string | null | undefined
): Promise<string | null> {
  if (!ref || !ref.trim()) return ref ?? null;
  const parsed = parseStorageRef(ref);
  if (!parsed) return ref;
  return createSignedUrl(parsed[0], parsed[1], getDefaultSignedUrlTtl());
}

export async function resolveSignedUrls(
  refs: Array<string | null | undefined>
): Promise<Array<string | null>> {
  const ttl = getDefaultSignedUrlTtl();
  const results: Array<string | null> = refs.map((ref) => {
    if (!ref || !ref.trim()) return ref ?? null;
    if (parseStorageRef(ref)) return null;
    return ref;
  });
  const byBucket = new Map<string, Map<string, number[]>>();

  refs.forEach((ref, idx) => {
    if (!ref || !ref.trim()) return;
    const parsed = parseStorageRef(ref);
    if (!parsed) return;
    const [bucket, key] = parsed;
    const cacheKey = `${bucket}/${key}:${ttl}`;
    const cached = getCachedSignedUrl(cacheKey);
    if (cached) {
      results[idx] = cached;
      return;
    }
    let keyMap = byBucket.get(bucket);
    if (!keyMap) {
      keyMap = new Map<string, number[]>();
      byBucket.set(bucket, keyMap);
    }
    const indices = keyMap.get(key);
    if (indices) {
      indices.push(idx);
    } else {
      keyMap.set(key, [idx]);
    }
  });

  if (byBucket.size === 0) return results;

  const supabase = getSupabaseAdmin();
  await Promise.all(
    Array.from(byBucket.entries()).map(async ([bucket, keyMap]) => {
      const keys = Array.from(keyMap.keys());
      try {
        const { data, error } = await supabase.storage
          .from(bucket)
          .createSignedUrls(keys, ttl);
        if (error || !Array.isArray(data)) return;
        for (const item of data) {
          if (!item?.path || !item.signedUrl) continue;
          const normalized = normalizeSignedPath(item.signedUrl);
          setCachedSignedUrl(`${bucket}/${item.path}:${ttl}`, normalized, ttl);
          const indices = keyMap.get(item.path);
          if (indices) {
            for (const idx of indices) {
              results[idx] = normalized;
            }
          }
        }
      } catch {
      }
    })
  );

  return results;
}
