import { count, desc, eq, inArray } from 'drizzle-orm';
import { NextRequest, NextResponse } from 'next/server';
import {
  academicResources,
  bannedEmails,
  comments,
  courses,
  db,
  departments,
  postImages,
  posts,
  users,
} from '@/db';
import { countActiveAdmins, logAdminAction } from '@/lib/admin';
import { getCurrentUser } from '@/lib/auth';
import { ApiError, handleApiError } from '@/lib/errors';
import { assertAdmin, assertStaff } from '@/lib/rbac';
import { deleteStorageRef, extractMediaJsonRefs } from '@/lib/storage';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const actor = await getCurrentUser(req);
    assertStaff(actor);
    const { userId } = await context.params;
    const id = Number(userId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    const userRows = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        username: users.username,
        email: users.email,
        role: users.role,
        accountStatus: users.accountStatus,
        createdAt: users.createdAt,
        department: departments.name,
        course: courses.name,
      })
      .from(users)
      .leftJoin(departments, eq(users.departmentId, departments.id))
      .leftJoin(courses, eq(users.courseId, courses.id))
      .where(eq(users.id, id))
      .limit(1);

    const raw = userRows[0];
    if (!raw) throw new ApiError(404, 'NOT_FOUND');

    const [postsCount, commentsCount, resourcesCount, recentPosts] =
      await Promise.all([
        db
          .select({ value: count() })
          .from(posts)
          .where(eq(posts.authorId, id)),
        db
          .select({ value: count() })
          .from(comments)
          .where(eq(comments.authorId, id)),
        db
          .select({ value: count() })
          .from(academicResources)
          .where(eq(academicResources.uploadedById, id)),
        db
          .select({
            id: posts.id,
            public_id: posts.publicId,
            category: posts.category,
            title: posts.title,
            content: posts.content,
            is_restricted: posts.isRestricted,
            created_at: posts.createdAt,
          })
          .from(posts)
          .where(eq(posts.authorId, id))
          .orderBy(desc(posts.createdAt))
          .limit(10),
      ]);

    return NextResponse.json({
      user: {
        id: Number(raw.id),
        fullName: raw.fullName,
        username: raw.username,
        email: raw.email,
        role: raw.role === 'STUDENT' ? 'USER' : raw.role,
        status: (raw.accountStatus || 'ACTIVE').toUpperCase(),
        department: raw.department ?? null,
        course: raw.course ?? null,
        createdAt: raw.createdAt.toISOString(),
        postCount: Number(postsCount[0]?.value ?? 0),
        commentCount: Number(commentsCount[0]?.value ?? 0),
        resourceCount: Number(resourcesCount[0]?.value ?? 0),
      },
      recentPosts: recentPosts.map((p) => ({
        ...p,
        created_at: p.created_at.toISOString(),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const actor = await getCurrentUser(req);
    assertAdmin(actor);
    const { userId } = await context.params;
    const id = Number(userId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    const body = (await req.json()) as {
      action?: 'assign_role' | 'dismiss' | 'restore' | 'ban' | 'unban';
      role?: 'USER' | 'STUDENT' | 'MODERATOR' | 'ADMIN';
      reason?: string;
    };

    const targetRows = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        role: users.role,
        accountStatus: users.accountStatus,
      })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    const target = targetRows[0];
    if (!target) throw new ApiError(404, 'NOT_FOUND');

    const isSelf = Number(target.id) === Number(actor.id);
    const isTargetActiveAdmin =
      target.role === 'ADMIN' && (target.accountStatus || 'ACTIVE') === 'ACTIVE';

    if (body.action === 'assign_role') {
      const nextRole =
        body.role === 'ADMIN'
          ? 'ADMIN'
          : body.role === 'MODERATOR'
            ? 'MODERATOR'
            : 'STUDENT';
      if (isSelf && nextRole !== 'ADMIN') {
        throw new ApiError(
          400,
          'VALIDATION_FAILED',
          "You can't remove your own admin access."
        );
      }
      if (isTargetActiveAdmin && nextRole !== 'ADMIN') {
        const activeAdmins = await countActiveAdmins();
        if (activeAdmins <= 1) {
          throw new ApiError(
            400,
            'VALIDATION_FAILED',
            'At least one active admin is required.'
          );
        }
      }
      await db.update(users).set({ role: nextRole }).where(eq(users.id, id));
      await logAdminAction({
        actor,
        action: 'ASSIGN_ROLE',
        targetType: 'user',
        targetId: id,
        targetLabel: `${target.fullName} (${target.email}) -> ${nextRole === 'STUDENT' ? 'USER' : nextRole}`,
        reason: body.reason,
      });
      return NextResponse.json({
        status: 'ok',
        role: nextRole === 'STUDENT' ? 'USER' : nextRole,
      });
    }

    if (body.action === 'dismiss') {
      if (isSelf) {
        throw new ApiError(
          400,
          'VALIDATION_FAILED',
          "You can't dismiss your own account."
        );
      }
      if (isTargetActiveAdmin && (await countActiveAdmins()) <= 1) {
        throw new ApiError(
          400,
          'VALIDATION_FAILED',
          'At least one active admin is required.'
        );
      }
      await db
        .update(users)
        .set({ accountStatus: 'DISMISSED' })
        .where(eq(users.id, id));
      await logAdminAction({
        actor,
        action: 'DISMISS_USER',
        targetType: 'user',
        targetId: id,
        targetLabel: `${target.fullName} (${target.email})`,
        reason: body.reason,
      });
      return NextResponse.json({ status: 'ok', accountStatus: 'DISMISSED' });
    }

    if (body.action === 'restore') {
      await db
        .update(users)
        .set({ accountStatus: 'ACTIVE' })
        .where(eq(users.id, id));
      await logAdminAction({
        actor,
        action: 'RESTORE_USER',
        targetType: 'user',
        targetId: id,
        targetLabel: `${target.fullName} (${target.email})`,
        reason: body.reason,
      });
      return NextResponse.json({ status: 'ok', accountStatus: 'ACTIVE' });
    }

    if (body.action === 'ban') {
      if (isSelf) {
        throw new ApiError(
          400,
          'VALIDATION_FAILED',
          "You can't ban your own account."
        );
      }
      if (isTargetActiveAdmin && (await countActiveAdmins()) <= 1) {
        throw new ApiError(
          400,
          'VALIDATION_FAILED',
          'At least one active admin is required.'
        );
      }
      const normalizedEmail = target.email.trim().toLowerCase();
      await db
        .insert(bannedEmails)
        .values({
          email: normalizedEmail,
          reason: body.reason?.trim() || null,
          bannedById: Number(actor.id),
        })
        .onConflictDoUpdate({
          target: bannedEmails.email,
          set: {
            reason: body.reason?.trim() || null,
            bannedById: Number(actor.id),
          },
        });
      await db
        .update(users)
        .set({ accountStatus: 'BANNED' })
        .where(eq(users.id, id));
      await logAdminAction({
        actor,
        action: 'BAN_USER',
        targetType: 'user',
        targetId: id,
        targetLabel: `${target.fullName} (${normalizedEmail})`,
        reason: body.reason,
      });
      return NextResponse.json({ status: 'ok', accountStatus: 'BANNED' });
    }

    if (body.action === 'unban') {
      const normalizedEmail = target.email.trim().toLowerCase();
      await db
        .delete(bannedEmails)
        .where(eq(bannedEmails.email, normalizedEmail));
      await db
        .update(users)
        .set({ accountStatus: 'ACTIVE' })
        .where(eq(users.id, id));
      await logAdminAction({
        actor,
        action: 'UNBAN_USER',
        targetType: 'user',
        targetId: id,
        targetLabel: `${target.fullName} (${normalizedEmail})`,
        reason: body.reason,
      });
      return NextResponse.json({ status: 'ok', accountStatus: 'ACTIVE' });
    }

    throw new ApiError(400, 'VALIDATION_FAILED');
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  try {
    const actor = await getCurrentUser(req);
    assertAdmin(actor);
    const { userId } = await context.params;
    const id = Number(userId);
    if (!Number.isInteger(id) || id <= 0) {
      throw new ApiError(404, 'NOT_FOUND');
    }

    const targetRows = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        role: users.role,
        accountStatus: users.accountStatus,
        profilePictureUrl: users.profilePictureUrl,
        bannerImageUrl: users.bannerImageUrl,
      })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    const target = targetRows[0];
    if (!target) throw new ApiError(404, 'NOT_FOUND');

    if (Number(target.id) === Number(actor.id)) {
      throw new ApiError(
        400,
        'VALIDATION_FAILED',
        "You can't delete your own account."
      );
    }
    if (
      target.role === 'ADMIN' &&
      (target.accountStatus || 'ACTIVE') === 'ACTIVE' &&
      (await countActiveAdmins()) <= 1
    ) {
      throw new ApiError(
        400,
        'VALIDATION_FAILED',
        'At least one active admin is required.'
      );
    }

    const [postRows, resRows, commentRows] = await Promise.all([
      db
        .select({ id: posts.id, imageUrl: posts.imageUrl })
        .from(posts)
        .where(eq(posts.authorId, id)),
      db
        .select({
          fileUrl: academicResources.fileUrl,
          previewImageUrl: academicResources.previewImageUrl,
        })
        .from(academicResources)
        .where(eq(academicResources.uploadedById, id)),
      db
        .select({ mediaJson: comments.mediaJson })
        .from(comments)
        .where(eq(comments.authorId, id)),
    ]);

    const refs = new Set<string>();
    if (target.profilePictureUrl) refs.add(target.profilePictureUrl);
    if (target.bannerImageUrl) refs.add(target.bannerImageUrl);
    const postIds = postRows.map((p) => Number(p.id));
    for (const p of postRows) {
      if (p.imageUrl) refs.add(p.imageUrl);
    }
    if (postIds.length > 0) {
      const imgRows = await db
        .select({ storageRef: postImages.storageRef })
        .from(postImages)
        .where(inArray(postImages.postId, postIds));
      for (const img of imgRows) {
        if (img.storageRef) refs.add(img.storageRef);
      }
    }
    for (const r of resRows) {
      if (r.fileUrl) refs.add(r.fileUrl);
      if (r.previewImageUrl) refs.add(r.previewImageUrl);
    }
    for (const c of commentRows) {
      for (const ref of extractMediaJsonRefs(c.mediaJson)) {
        refs.add(ref);
      }
    }

    await logAdminAction({
      actor,
      action: 'DELETE_USER',
      targetType: 'user',
      targetId: id,
      targetLabel: `${target.fullName} (${target.email})`,
    });

    await db.delete(users).where(eq(users.id, id));

    if (refs.size > 0) {
      await Promise.allSettled(
        Array.from(refs).map((ref) => deleteStorageRef(ref))
      );
    }

    return new NextResponse(null, { status: 204 });
  } catch (err) {
    return handleApiError(err);
  }
}
