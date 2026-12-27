import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { assertStaff } from '@/lib/rbac';
import { getSupabaseAdmin } from '@/lib/supabase';

interface AuthorRel {
  full_name?: string | null;
  username?: string | null;
}

function unwrapAuthor(rel: AuthorRel | AuthorRel[] | null | undefined): AuthorRel {
  if (!rel) return {};
  return Array.isArray(rel) ? rel[0] || {} : rel;
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    assertStaff(user);

    const sp = req.nextUrl.searchParams;
    const type = (sp.get('type') || 'posts').toLowerCase();
    const q = (sp.get('q') || '').trim().toLowerCase();
    const supabase = getSupabaseAdmin();

    if (type === 'resources') {
      const { data } = await supabase
        .from('academic_resources')
        .select(
          'id, public_id, title, subject_name, is_restricted, created_at, users:uploaded_by_id ( full_name, username )'
        )
        .order('created_at', { ascending: false })
        .limit(80);
      const items = ((data || []) as unknown as {
        id: number;
        public_id: string | null;
        title: string;
        subject_name: string;
        is_restricted: boolean;
        created_at: string;
        users: AuthorRel | AuthorRel[] | null;
      }[])
        .map((r) => {
          const author = unwrapAuthor(r.users);
          return {
            id: Number(r.id),
            publicId: r.public_id,
            targetType: 'resource' as const,
            title: r.title,
            preview: r.subject_name,
            authorName: author.full_name || 'Student',
            authorUsername: author.username || null,
            isRestricted: Boolean(r.is_restricted),
            createdAt: r.created_at,
          };
        })
        .filter(
          (item) =>
            !q ||
            item.title.toLowerCase().includes(q) ||
            item.preview.toLowerCase().includes(q) ||
            item.authorName.toLowerCase().includes(q)
        );
      return NextResponse.json({ items });
    }

    if (type === 'comments') {
      const { data } = await supabase
        .from('comments')
        .select(
          'id, post_id, content, is_restricted, created_at, users:author_id ( full_name, username )'
        )
        .order('created_at', { ascending: false })
        .limit(80);
      const items = ((data || []) as unknown as {
        id: number;
        post_id: number;
        content: string;
        is_restricted: boolean;
        created_at: string;
        users: AuthorRel | AuthorRel[] | null;
      }[])
        .map((c) => {
          const author = unwrapAuthor(c.users);
          return {
            id: Number(c.id),
            postId: Number(c.post_id),
            targetType: 'comment' as const,
            title: null,
            preview: c.content,
            authorName: author.full_name || 'Student',
            authorUsername: author.username || null,
            isRestricted: Boolean(c.is_restricted),
            createdAt: c.created_at,
          };
        })
        .filter(
          (item) =>
            !q ||
            item.preview.toLowerCase().includes(q) ||
            item.authorName.toLowerCase().includes(q)
        );
      return NextResponse.json({ items });
    }

    const category =
      type === 'announcements'
        ? 'ANNOUNCEMENT'
        : type === 'lost-found'
          ? 'LOST_AND_FOUND'
          : 'QUESTION';

    const { data } = await supabase
      .from('posts')
      .select(
        'id, public_id, title, content, category, is_restricted, created_at, users:author_id ( full_name, username )'
      )
      .eq('category', category)
      .order('created_at', { ascending: false })
      .limit(80);

    const items = ((data || []) as unknown as {
      id: number;
      public_id: string | null;
      title: string;
      content: string;
      category: string;
      is_restricted: boolean;
      created_at: string;
      users: AuthorRel | AuthorRel[] | null;
    }[])
      .map((p) => {
        const author = unwrapAuthor(p.users);
        return {
          id: Number(p.id),
          publicId: p.public_id,
          category: p.category,
          targetType: 'post' as const,
          title:
            p.category === 'ANNOUNCEMENT' || p.category === 'LOST_AND_FOUND'
              ? p.title || null
              : null,
          preview: p.content,
          authorName: author.full_name || 'Student',
          authorUsername: author.username || null,
          isRestricted: Boolean(p.is_restricted),
          createdAt: p.created_at,
        };
      })
      .filter(
        (item) =>
          !q ||
          (item.title || '').toLowerCase().includes(q) ||
          item.preview.toLowerCase().includes(q) ||
          item.authorName.toLowerCase().includes(q)
      );

    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}
