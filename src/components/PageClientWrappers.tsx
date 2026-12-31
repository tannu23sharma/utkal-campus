'use client';

import ProtectedGate from '@/components/ProtectedGate';
import PostDetail from '@/views/PostDetail';
import PostReply from '@/views/PostReply';
import ResourceDetail from '@/views/ResourceDetail';
import CreatePost from '@/views/CreatePost';
import Settings from '@/views/Settings';
import EditProfile from '@/views/EditProfile';

export function PostDetailClient() {
  return (
    <ProtectedGate>
      <PostDetail />
    </ProtectedGate>
  );
}

export function PostReplyClient() {
  return (
    <ProtectedGate>
      <PostReply />
    </ProtectedGate>
  );
}

export function ResourceDetailClient() {
  return (
    <ProtectedGate>
      <ResourceDetail />
    </ProtectedGate>
  );
}

export function CreatePostClient({
                                     mode,
                                     editPostId,
                                 }: {
    mode?: 'post' | 'announcement' | 'resource' | 'lost-found';
    editPostId?: number;
}) {
    return (
        <ProtectedGate>
            <CreatePost mode={mode} editPostId={editPostId} />
        </ProtectedGate>
    );
}

export function SettingsClient() {
  return (
    <ProtectedGate>
      <Settings />
    </ProtectedGate>
  );
}

export function EditProfileClient() {
  return (
    <ProtectedGate>
      <EditProfile />
    </ProtectedGate>
  );
}
