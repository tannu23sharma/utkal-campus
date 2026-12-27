import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { handleApiError } from '@/lib/errors';
import { assertStaff } from '@/lib/rbac';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser(req);
    assertStaff(user);

    const supabase = getSupabaseAdmin();
    const [
      usersRes,
      postsRes,
      announcementsRes,
      lostFoundRes,
      resourcesRes,
      commentsRes,
      restrictedPostsRes,
      restrictedCommentsRes,
      restrictedResourcesRes,
      bannedUsersRes,
    ] = await Promise.all([
      supabase.from('users').select('id', { count: 'exact', head: true }),
      supabase
        .from('posts')
        .select('id', { count: 'exact', head: true })
        .eq('category', 'QUESTION'),
      supabase
        .from('posts')
        .select('id', { count: 'exact', head: true })
        .eq('category', 'ANNOUNCEMENT'),
      supabase
        .from('posts')
        .select('id', { count: 'exact', head: true })
        .eq('category', 'LOST_AND_FOUND'),
      supabase
        .from('academic_resources')
        .select('id', { count: 'exact', head: true }),
      supabase.from('comments').select('id', { count: 'exact', head: true }),
      supabase
        .from('posts')
        .select('id', { count: 'exact', head: true })
        .eq('is_restricted', true),
      supabase
        .from('comments')
        .select('id', { count: 'exact', head: true })
        .eq('is_restricted', true),
      supabase
        .from('academic_resources')
        .select('id', { count: 'exact', head: true })
        .eq('is_restricted', true),
      supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('account_status', 'BANNED'),
    ]);

    return NextResponse.json({
      role: user.role,
      stats: {
        users: usersRes.count ?? 0,
        posts: postsRes.count ?? 0,
        announcements: announcementsRes.count ?? 0,
        lostFound: lostFoundRes.count ?? 0,
        resources: resourcesRes.count ?? 0,
        comments: commentsRes.count ?? 0,
        restricted:
          (restrictedPostsRes.count ?? 0) +
          (restrictedCommentsRes.count ?? 0) +
          (restrictedResourcesRes.count ?? 0),
        banned: bannedUsersRes.count ?? 0,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
