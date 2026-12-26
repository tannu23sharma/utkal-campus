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
    throw new ApiError(400, 'VALIDATION_FAILED', 'Unable to store file.');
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

export async function createSignedUrl(
  bucket: string,
  objectKey: string,
  expiresInSeconds: number = getDefaultSignedUrlTtl()
): Promise<string | null> {
  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(objectKey, expiresInSeconds);
    if (error || !data?.signedUrl) return null;

    const base = getSupabaseUrl();
    let signed = data.signedUrl;
    if (signed.startsWith(base)) {
      signed = signed.slice(base.length);
    }
    if (signed.startsWith('/storage/v1/')) return signed;
    if (signed.startsWith('/object/')) return `/storage/v1${signed}`;
    return signed;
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
  const signed = await createSignedUrl(
    parsed[0],
    parsed[1],
    getDefaultSignedUrlTtl()
  );
  return signed ?? ref;
}
