import { getSupabaseAdmin } from './supabase';

const DEFAULT_TITLE = 'Utkal Campus';
const DEFAULT_DESC =
  'Campus announcements, discussions, shared study notes, and lost & found at Utkal University.';
const DEFAULT_IMAGE_PATH = '/api/og/default.png';

const POST_PATH_RE =
  /^\/(?:posts|announcements|resources|lost-found)\/([A-Za-z0-9_-]+)$/;
const PROFILE_PATH_RE = /^\/@([A-Za-z0-9_.-]+)$/;

export interface OgPostRow {
  id: number;
  public_id: string | null;
  title: string;
  category: string;
  visibility: string;
  anonymous: boolean;
  created_at: string;
  author_name: string | null;
}

export interface OgProfileRow {
  username: string;
  full_name: string;
  profile_picture_url: string | null;
  course_name: string | null;
  department_name: string | null;
}

function unwrapRel<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] ?? null : val;
}

export async function findPublicPost(
  idOrPublicId: string
): Promise<OgPostRow | null> {
  if (!idOrPublicId || !idOrPublicId.trim()) return null;
  const trimmed = idOrPublicId.trim();
  const isNumeric = /^\d+$/.test(trimmed);
  const supabase = getSupabaseAdmin();
  const selectFields =
    'id, public_id, title, category, visibility, anonymous, created_at, users:author_id ( full_name )';

  let data = null;
  if (trimmed.length === 12) {
    const byPublicId = await supabase
      .from('posts')
      .select(selectFields)
      .eq('public_id', trimmed)
      .limit(1)
      .maybeSingle();
    data = byPublicId.data;
  }
  if (!data && isNumeric) {
    const byId = await supabase
      .from('posts')
      .select(selectFields)
      .eq('id', Number(trimmed))
      .limit(1)
      .maybeSingle();
    data = byId.data;
  }
  if (!data && trimmed.length !== 12) {
    const byPublicId = await supabase
      .from('posts')
      .select(selectFields)
      .eq('public_id', trimmed)
      .limit(1)
      .maybeSingle();
    data = byPublicId.data;
  }

  if (!data) return null;
  const row = data as {
    id: number;
    public_id: string | null;
    title: string;
    category: string;
    visibility: string;
    anonymous: boolean;
    created_at: string;
    users?: { full_name?: string | null } | { full_name?: string | null }[] | null;
  };
  if (row.visibility !== 'GLOBAL' || row.anonymous) {
    return null;
  }
  const author = unwrapRel(row.users);
  return {
    id: Number(row.id),
    public_id: row.public_id,
    title: row.title,
    category: row.category,
    visibility: row.visibility,
    anonymous: Boolean(row.anonymous),
    created_at: row.created_at,
    author_name: author?.full_name ?? null,
  };
}

export async function findPublicProfile(
  username: string
): Promise<OgProfileRow | null> {
  if (!username || !username.trim()) return null;
  const clean = username.startsWith('@') ? username.slice(1) : username;
  const supabase = getSupabaseAdmin();

  const { data } = await supabase
    .from('users')
    .select(
      'username, full_name, profile_picture_url, courses:course_id ( name ), departments:department_id ( name )'
    )
    .ilike('username', clean.trim())
    .limit(1)
    .maybeSingle();

  if (!data) return null;
  const row = data as {
    username: string;
    full_name: string;
    profile_picture_url: string | null;
    courses?: { name?: string | null } | { name?: string | null }[] | null;
    departments?: { name?: string | null } | { name?: string | null }[] | null;
  };
  return {
    username: row.username,
    full_name: row.full_name,
    profile_picture_url: row.profile_picture_url,
    course_name: unwrapRel(row.courses)?.name ?? null,
    department_name: unwrapRel(row.departments)?.name ?? null,
  };
}

export async function resolveOgMeta(rawPath: string, origin: string) {
  const path = rawPath && rawPath.trim() ? rawPath.trim() : '/';
  const withoutHash = path.split('#')[0];
  const cleanPath = withoutHash.split('?')[0];
  const canonicalUrl = `${origin}${path}`;

  const postMatch = POST_PATH_RE.exec(cleanPath);
  if (postMatch) {
    const idOrPublicId = postMatch[1];
    const p = await findPublicPost(idOrPublicId);
    if (!p) {
      return {
        title: DEFAULT_TITLE,
        description: DEFAULT_DESC,
        image: `${origin}${DEFAULT_IMAGE_PATH}`,
        type: 'website',
        url: canonicalUrl,
      };
    }
    const title = p.title && p.title.trim() ? p.title.trim() : DEFAULT_TITLE;
    const author = p.author_name || 'Utkal Student';
    const description =
      p.category === 'ANNOUNCEMENT'
        ? 'Campus announcement on Utkal Campus.'
        : `Shared by ${author} on Utkal Campus.`;
    return {
      title,
      description,
      image: `${origin}/api/og/post/${encodeURIComponent(idOrPublicId)}.png`,
      type: 'article',
      url: canonicalUrl,
    };
  }

  const profileMatch = PROFILE_PATH_RE.exec(cleanPath);
  if (profileMatch) {
    const u = await findPublicProfile(profileMatch[1]);
    if (!u) {
      return {
        title: DEFAULT_TITLE,
        description: DEFAULT_DESC,
        image: `${origin}${DEFAULT_IMAGE_PATH}`,
        type: 'website',
        url: canonicalUrl,
      };
    }
    const parts = [u.course_name, u.department_name].filter(Boolean);
    const subtitle =
      parts.length > 0 ? parts.join(' · ') : 'Student profile on Utkal Campus.';
    return {
      title: `${u.full_name} (@${u.username})`,
      description: subtitle,
      image: `${origin}/api/og/profile/${encodeURIComponent(u.username)}.png`,
      type: 'profile',
      url: canonicalUrl,
    };
  }

  return {
    title: DEFAULT_TITLE,
    description: DEFAULT_DESC,
    image: `${origin}${DEFAULT_IMAGE_PATH}`,
    type: 'website',
    url: canonicalUrl,
  };
}
