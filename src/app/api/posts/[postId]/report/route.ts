import { and, eq, inArray, ne } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { db, notifications, postReports, posts, users } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';

const ALLOWED_REASONS = new Map<string, string>([
  ['spam', 'Spam or repetitive content'],
  ['harassment', 'Harassment or bullying'],
  ['explicit', 'Explicit or inappropriate content'],
  ['misinformation', 'Misinformation or fake notice'],
  ['privacy', 'Privacy violation (PII)'],
  ['integrity', 'Academic integrity or copyright'],
  ['off_topic', 'Wrong section or off-topic'],
  ['other', 'Something else'],
]);

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ postId: string }> }
) {
  try {
    const user = await getCurrentUser(req);
    if (!user) {
      throw new ApiError(401, 'AUTH_REQUIRED', 'Please sign in to report a post.');
    }
    const { postId: rawPostId } = await context.params;
    const numericId = Number(rawPostId);

    const postRows = Number.isInteger(numericId) && numericId > 0
      ? await db
          .select({ id: posts.id, authorId: posts.authorId, publicId: posts.publicId })
          .from(posts)
          .where(eq(posts.id, numericId))
          .limit(1)
      : await db
          .select({ id: posts.id, authorId: posts.authorId, publicId: posts.publicId })
          .from(posts)
          .where(eq(posts.publicId, rawPostId))
          .limit(1);

    const target = postRows[0];
    if (!target) {
      throw new ApiError(404, 'NOT_FOUND', 'Post not found.');
    }

    const body = (await req.json().catch(() => ({}))) as {
      reasonId?: string;
      details?: string;
    };
    const reasonId = String(body.reasonId || '').trim();
    const reasonLabel = ALLOWED_REASONS.get(reasonId);
    if (!reasonLabel) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'Select a valid report reason.');
    }

    const cleanDetails =
      typeof body.details === 'string' && body.details.trim().length > 0
        ? body.details.trim().slice(0, 300)
        : null;

    if (reasonId === 'other' && !cleanDetails) {
      throw new ApiError(400, 'VALIDATION_FAILED', 'Please describe the issue.');
    }

    const existing = await db
      .select({ id: postReports.id })
      .from(postReports)
      .where(
        and(
          eq(postReports.postId, target.id),
          eq(postReports.reporterId, user.id)
        )
      )
      .limit(1);

    if (existing[0]) {
      return NextResponse.json({
        reported: true,
        alreadyReported: true,
      });
    }

    await db.insert(postReports).values({
      postId: target.id,
      reporterId: user.id,
      reason: reasonLabel,
      details: cleanDetails,
      status: 'OPEN',
    });

    const staff = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          inArray(users.role, ['ADMIN', 'MODERATOR']),
          ne(users.id, user.id)
        )
      );

    if (staff.length > 0) {
      const msg = `${user.full_name || 'A student'} reported a post for: ${reasonLabel}`.slice(
        0,
        255
      );
      await db.insert(notifications).values(
        staff.map((admin) => ({
          recipientId: admin.id,
          type: 'POST_REPORT',
          postId: target.id,
          actorIds: [user.id],
          actorCount: 1,
          message: msg,
          isRead: false,
        }))
      );
    }

    return NextResponse.json({ reported: true, alreadyReported: false });
  } catch (err) {
    return handleApiError(err);
  }
}
