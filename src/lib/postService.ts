import type { DbUser } from './auth';
import { ApiError } from './errors';
import type { PostRow } from './postMapper';
import { getSupabaseAdmin } from './supabase';

export const POST_SELECT = `
  id, public_id, author_id, title, content, category, visibility,
  department, target_course_id, issued_by, announcement_tag, lost_found_status,
  anonymous, image_url, thread_id, parent_post_id, thread_position,
  is_restricted, created_at,
  users:author_id ( username, full_name, profile_picture_url )
`;

export async function resolvePost(idOrPublicId: string): Promise<PostRow> {
  if (!idOrPublicId || !idOrPublicId.trim()) {
    throw new ApiError(404, 'NOT_FOUND');
  }
  const trimmed = idOrPublicId.trim();
  const isNumeric = /^\d+$/.test(trimmed);
  const supabase = getSupabaseAdmin();

  let data = null;
  if (trimmed.length === 12) {
    const byPublicId = await supabase
      .from('posts')
      .select(POST_SELECT)
      .eq('public_id', trimmed)
      .limit(1)
      .maybeSingle();
    data = byPublicId.data;
  }
  if (!data && isNumeric) {
    const byId = await supabase
      .from('posts')
      .select(POST_SELECT)
      .eq('id', Number(trimmed))
      .limit(1)
      .maybeSingle();
    data = byId.data;
  }
  if (!data && trimmed.length !== 12) {
    const byPublicId = await supabase
      .from('posts')
      .select(POST_SELECT)
      .eq('public_id', trimmed)
      .limit(1)
      .maybeSingle();
    data = byPublicId.data;
  }

  if (!data) {
    throw new ApiError(404, 'NOT_FOUND');
  }
  return data as unknown as PostRow;
}

export async function notifyUser(
  recipientId: number | null,
  actor: DbUser | null,
  actionText: string,
  postId: number,
  postTitle: string
): Promise<void> {
  if (!recipientId || !actor || Number(recipientId) === Number(actor.id)) {
    return;
  }
  let msg = `${actor.full_name}${actionText}"${postTitle}"`;
  if (msg.length > 250) {
    msg = `${msg.slice(0, 247)}...`;
  }
  const supabase = getSupabaseAdmin();
  await supabase.from('notifications').insert({
    recipient_id: recipientId,
    message: msg,
    post_id: postId,
    is_read: false,
  });
}
