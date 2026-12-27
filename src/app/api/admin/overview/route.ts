import { count, eq } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import { academicResources, comments, db, posts, users } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { assertStaff } from '@/lib/rbac';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    assertStaff(user);

    const [
      usersRows,
      postsRows,
      announcementsRows,
      lostFoundRows,
      resourcesRows,
      commentsRows,
      restrictedPostsRows,
      restrictedCommentsRows,
      restrictedResourcesRows,
      bannedUsersRows,
    ] = await Promise.all([
      db.select({ value: count() }).from(users),
      db
        .select({ value: count() })
        .from(posts)
        .where(eq(posts.category, 'QUESTION')),
      db
        .select({ value: count() })
        .from(posts)
        .where(eq(posts.category, 'ANNOUNCEMENT')),
      db
        .select({ value: count() })
        .from(posts)
        .where(eq(posts.category, 'LOST_AND_FOUND')),
      db.select({ value: count() }).from(academicResources),
      db.select({ value: count() }).from(comments),
      db
        .select({ value: count() })
        .from(posts)
        .where(eq(posts.isRestricted, true)),
      db
        .select({ value: count() })
        .from(comments)
        .where(eq(comments.isRestricted, true)),
      db
        .select({ value: count() })
        .from(academicResources)
        .where(eq(academicResources.isRestricted, true)),
      db
        .select({ value: count() })
        .from(users)
        .where(eq(users.accountStatus, 'BANNED')),
    ]);

    return NextResponse.json({
      role: user.role,
      stats: {
        users: Number(usersRows[0]?.value ?? 0),
        posts: Number(postsRows[0]?.value ?? 0),
        announcements: Number(announcementsRows[0]?.value ?? 0),
        lostFound: Number(lostFoundRows[0]?.value ?? 0),
        resources: Number(resourcesRows[0]?.value ?? 0),
        comments: Number(commentsRows[0]?.value ?? 0),
        restricted:
          Number(restrictedPostsRows[0]?.value ?? 0) +
          Number(restrictedCommentsRows[0]?.value ?? 0) +
          Number(restrictedResourcesRows[0]?.value ?? 0),
        banned: Number(bannedUsersRows[0]?.value ?? 0),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
