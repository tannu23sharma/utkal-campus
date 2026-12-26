'use client';

import ProtectedGate from '@/components/ProtectedGate';
import PostDetail from '@/views/PostDetail';
import PostReply from '@/views/PostReply';
import ResourceDetail from '@/views/ResourceDetail';
import CreatePost from '@/views/CreatePost';
import CreateResource from '@/views/CreateResource';
import Settings from '@/views/Settings';
import ChangePassword from '@/views/ChangePassword';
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

export function CreatePostClient({ mode }: { mode?: 'post' | 'announcement' | 'lost-found' }) {
  return (
    <ProtectedGate>
      <CreatePost mode={mode} />
    </ProtectedGate>
  );
}

export function CreateResourceClient() {
  return (
    <ProtectedGate>
      <CreateResource />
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

export function ChangePasswordClient() {
  return (
    <ProtectedGate>
      <ChangePassword />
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
