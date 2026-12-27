import { desc, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { academicResources, comments, db, posts, users } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { assertStaff } from '@/lib/rbac';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    assertStaff(user);

    const sp = req.nextUrl.searchParams;
    const type = (sp.get('type') || 'posts').toLowerCase();
    const q = (sp.get('q') || '').trim().toLowerCase();

    if (type === 'resources') {
      const data = await db
        .select({
          id: academicResources.id,
          publicId: academicResources.publicId,
          title: academicResources.title,
          subjectName: academicResources.subjectName,
          isRestricted: academicResources.isRestricted,
          createdAt: academicResources.createdAt,
          authorName: users.fullName,
          authorUsername: users.username,
        })
        .from(academicResources)
        .leftJoin(users, eq(academicResources.uploadedById, users.id))
        .orderBy(desc(academicResources.createdAt))
        .limit(80);

      const items = data
        .map((r) => ({
          id: Number(r.id),
          publicId: r.publicId,
          targetType: 'resource' as const,
          title: r.title,
          preview: r.subjectName,
          authorName: r.authorName || 'Student',
          authorUsername: r.authorUsername || null,
          isRestricted: Boolean(r.isRestricted),
          createdAt: r.createdAt.toISOString(),
        }))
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
      const data = await db
        .select({
          id: comments.id,
          postId: comments.postId,
          content: comments.content,
          isRestricted: comments.isRestricted,
          createdAt: comments.createdAt,
          authorName: users.fullName,
          authorUsername: users.username,
        })
        .from(comments)
        .leftJoin(users, eq(comments.authorId, users.id))
        .orderBy(desc(comments.createdAt))
        .limit(80);

      const items = data
        .map((c) => ({
          id: Number(c.id),
          postId: Number(c.postId),
          targetType: 'comment' as const,
          title: null,
          preview: c.content,
          authorName: c.authorName || 'Student',
          authorUsername: c.authorUsername || null,
          isRestricted: Boolean(c.isRestricted),
          createdAt: c.createdAt.toISOString(),
        }))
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

    const data = await db
      .select({
        id: posts.id,
        publicId: posts.publicId,
        title: posts.title,
        content: posts.content,
        category: posts.category,
        isRestricted: posts.isRestricted,
        createdAt: posts.createdAt,
        authorName: users.fullName,
        authorUsername: users.username,
      })
      .from(posts)
      .leftJoin(users, eq(posts.authorId, users.id))
      .where(eq(posts.category, category))
      .orderBy(desc(posts.createdAt))
      .limit(80);

    const items = data
      .map((p) => ({
        id: Number(p.id),
        publicId: p.publicId,
        category: p.category,
        targetType: 'post' as const,
        title:
          p.category === 'ANNOUNCEMENT' || p.category === 'LOST_AND_FOUND'
            ? p.title || null
            : null,
        preview: p.content,
        authorName: p.authorName || 'Student',
        authorUsername: p.authorUsername || null,
        isRestricted: Boolean(p.isRestricted),
        createdAt: p.createdAt.toISOString(),
      }))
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
