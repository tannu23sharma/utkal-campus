import { eq, ilike } from 'drizzle-orm';
import { courses, db, departments, posts, users } from '@/db';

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

export async function findPublicPost(
  idOrPublicId: string
): Promise<OgPostRow | null> {
  if (!idOrPublicId || !idOrPublicId.trim()) return null;
  const trimmed = idOrPublicId.trim();
  const isNumeric = /^\d+$/.test(trimmed);

  const cols = {
    id: posts.id,
    publicId: posts.publicId,
    title: posts.title,
    category: posts.category,
    visibility: posts.visibility,
    anonymous: posts.anonymous,
    createdAt: posts.createdAt,
    authorName: users.fullName,
  };

  const byPublicId = async () => {
    const rows = await db
      .select(cols)
      .from(posts)
      .leftJoin(users, eq(posts.authorId, users.id))
      .where(eq(posts.publicId, trimmed))
      .limit(1);
    return rows[0];
  };

  const byId = async () => {
    const rows = await db
      .select(cols)
      .from(posts)
      .leftJoin(users, eq(posts.authorId, users.id))
      .where(eq(posts.id, Number(trimmed)))
      .limit(1);
    return rows[0];
  };

  let row = trimmed.length === 12 ? await byPublicId() : undefined;
  if (!row && isNumeric) row = await byId();
  if (!row && trimmed.length !== 12) row = await byPublicId();

  if (!row || row.visibility !== 'GLOBAL' || row.anonymous) {
    return null;
  }

  return {
    id: Number(row.id),
    public_id: row.publicId,
    title: row.title,
    category: row.category,
    visibility: row.visibility,
    anonymous: Boolean(row.anonymous),
    created_at: row.createdAt.toISOString(),
    author_name: row.authorName ?? null,
  };
}

export async function findPublicProfile(
  username: string
): Promise<OgProfileRow | null> {
  if (!username || !username.trim()) return null;
  const clean = username.startsWith('@') ? username.slice(1) : username;

  const rows = await db
    .select({
      username: users.username,
      fullName: users.fullName,
      profilePictureUrl: users.profilePictureUrl,
      courseName: courses.name,
      departmentName: departments.name,
    })
    .from(users)
    .leftJoin(courses, eq(users.courseId, courses.id))
    .leftJoin(departments, eq(users.departmentId, departments.id))
    .where(ilike(users.username, clean.trim()))
    .limit(1);

  const row = rows[0];
  if (!row || !row.username) return null;
  return {
    username: row.username,
    full_name: row.fullName,
    profile_picture_url: row.profilePictureUrl,
    course_name: row.courseName ?? null,
    department_name: row.departmentName ?? null,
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
