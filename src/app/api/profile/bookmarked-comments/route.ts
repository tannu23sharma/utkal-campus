import { desc, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { commentBookmarks, comments, db, posts, users } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    const rows = await db
      .select({
        id: comments.id,
        content: comments.content,
        createdAt: comments.createdAt,
        postId: comments.postId,
        postPublicId: posts.publicId,
        parentCommentId: comments.parentCommentId,
        authorName: users.fullName,
        authorUsername: users.username,
      })
      .from(commentBookmarks)
      .innerJoin(comments, eq(commentBookmarks.commentId, comments.id))
      .innerJoin(posts, eq(comments.postId, posts.id))
      .leftJoin(users, eq(comments.authorId, users.id))
      .where(eq(commentBookmarks.userId, user.id))
      .orderBy(desc(commentBookmarks.id))
      .limit(100);

    return NextResponse.json({
      items: rows.map((r) => ({
        id: r.id,
        content: r.content,
        createdAt: r.createdAt,
        postId: r.postId,
        postPublicId: r.postPublicId,
        isReply: r.parentCommentId !== null,
        authorName: r.authorName || 'Student',
        authorUsername: r.authorUsername,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
