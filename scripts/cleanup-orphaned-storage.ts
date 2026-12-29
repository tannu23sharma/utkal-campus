import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import postgres from 'postgres';

const BUCKETS = [
  'utkal-media',
  'utkal-resources',
  'utkal-resource-previews',
  'utkal-avatars',
];

const STORAGE_PREFIX = 'storage://';
const DEFAULT_MIN_AGE_HOURS = 24;

function parseStorageRef(ref: string | null | undefined): string | null {
  if (!ref || !ref.startsWith(STORAGE_PREFIX)) return null;
  const rest = ref.slice(STORAGE_PREFIX.length);
  return rest.includes('/') ? rest : null;
}

function extractMediaJsonRefs(mediaJson: string | null | undefined): string[] {
  if (!mediaJson || !mediaJson.trim()) return [];
  try {
    const parsed = JSON.parse(mediaJson) as unknown;
    if (!Array.isArray(parsed)) return [];
    const refs: string[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const url = (item as { url?: unknown }).url;
      if (typeof url === 'string') {
        const key = parseStorageRef(url);
        if (key) refs.push(key);
      }
    }
    return refs;
  } catch {
    return [];
  }
}

async function listBucketObjects(
  supabase: SupabaseClient,
  bucket: string,
  prefix = ''
): Promise<Array<{ path: string; createdAt: number }>> {
  const results: Array<{ path: string; createdAt: number }> = [];
  let offset = 0;
  const limit = 1000;

  while (true) {
    const { data, error } = await supabase.storage.from(bucket).list(prefix, {
      limit,
      offset,
    });
    if (error) {
      throw new Error(`Failed to list ${bucket}/${prefix}: ${error.message}`);
    }
    if (!data || data.length === 0) break;

    for (const entry of data) {
      const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.id === null) {
        const nested = await listBucketObjects(supabase, bucket, fullPath);
        results.push(...nested);
      } else {
        const ts = entry.created_at ? Date.parse(entry.created_at) : Date.now();
        results.push({ path: fullPath, createdAt: ts });
      }
    }

    if (data.length < limit) break;
    offset += limit;
  }

  return results;
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const minAgeHours = Number(process.env.ORPHAN_MIN_AGE_HOURS || DEFAULT_MIN_AGE_HOURS);
  const cutoffMs = Date.now() - Math.max(0, minAgeHours) * 60 * 60 * 1000;

  const databaseUrl = (process.env.DATABASE_URL || '').trim();
  const supabaseUrl = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  ).trim();
  const supabaseSecretKey = (process.env.SUPABASE_SECRET_KEY || '').trim();

  if (!databaseUrl || !supabaseUrl || !supabaseSecretKey) {
    throw new Error(
      'Missing required env vars: DATABASE_URL, SUPABASE_URL, SUPABASE_SECRET_KEY'
    );
  }

  const sql = postgres(databaseUrl, { prepare: false });
  const supabase = createClient(supabaseUrl, supabaseSecretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const referenced = new Set<string>();

    const [postRows, imageRows, commentRows, resourceRows, userRows] =
      await Promise.all([
        sql<Array<{ ref: string | null }>>`
          SELECT image_url AS ref FROM posts WHERE image_url IS NOT NULL
        `,
        sql<Array<{ ref: string }>>`
          SELECT storage_ref AS ref FROM post_images
        `,
        sql<Array<{ media_json: string | null }>>`
          SELECT media_json FROM comments WHERE media_json IS NOT NULL
        `,
        sql<Array<{ file_url: string | null; preview_image_url: string | null }>>`
          SELECT file_url, preview_image_url FROM academic_resources
        `,
        sql<Array<{ profile_picture_url: string | null; banner_image_url: string | null }>>`
          SELECT profile_picture_url, banner_image_url FROM users
        `,
      ]);

    for (const r of postRows) {
      const k = parseStorageRef(r.ref);
      if (k) referenced.add(k);
    }
    for (const r of imageRows) {
      const k = parseStorageRef(r.ref);
      if (k) referenced.add(k);
    }
    for (const r of commentRows) {
      for (const k of extractMediaJsonRefs(r.media_json)) {
        referenced.add(k);
      }
    }
    for (const r of resourceRows) {
      const f = parseStorageRef(r.file_url);
      if (f) referenced.add(f);
      const p = parseStorageRef(r.preview_image_url);
      if (p) referenced.add(p);
    }
    for (const r of userRows) {
      const a = parseStorageRef(r.profile_picture_url);
      if (a) referenced.add(a);
      const b = parseStorageRef(r.banner_image_url);
      if (b) referenced.add(b);
    }

    let totalOrphans = 0;

    for (const bucket of BUCKETS) {
      const objects = await listBucketObjects(supabase, bucket);
      const orphans = objects
        .filter((obj) => obj.createdAt < cutoffMs)
        .filter((obj) => !referenced.has(`${bucket}/${obj.path}`))
        .map((obj) => obj.path);

      totalOrphans += orphans.length;
      if (orphans.length === 0) {
        console.log(`[${bucket}] 0 orphans`);
        continue;
      }

      if (dryRun) {
        console.log(`[${bucket}] ${orphans.length} orphan(s) (dry-run):`);
        for (const p of orphans) console.log(`  - ${p}`);
      } else {
        const chunkSize = 100;
        for (let i = 0; i < orphans.length; i += chunkSize) {
          const chunk = orphans.slice(i, i + chunkSize);
          const { error } = await supabase.storage.from(bucket).remove(chunk);
          if (error) {
            throw new Error(`Failed deleting from ${bucket}: ${error.message}`);
          }
        }
        console.log(`[${bucket}] deleted ${orphans.length} orphan(s)`);
      }
    }

    console.log(
      dryRun
        ? `Dry-run complete: ${totalOrphans} orphan(s) found.`
        : `Cleanup complete: ${totalOrphans} orphan(s) deleted.`
    );
  } finally {
    await sql.end();
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
