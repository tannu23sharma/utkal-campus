import { ApiError } from './errors';

export interface AuthActor {
  id: number;
  role: string;
  department: string | null;
}

export function isStaffRole(role: string | null | undefined): boolean {
  return role === 'ADMIN' || role === 'MODERATOR';
}

export function assertCanEditProfile(
  actor: AuthActor | null,
  targetUserId: number | null
): void {
  if (!actor || targetUserId === null || actor.id !== targetUserId) {
    throw new ApiError(403, 'ACCESS_DENIED');
  }
}

export function assertCanModerateContent(
  actor: AuthActor | null,
  authorId: number | null
): void {
  if (!actor) {
    throw new ApiError(401, 'AUTH_REQUIRED');
  }
  const isOwner = authorId !== null && actor.id === authorId;
  if (!isOwner && !isStaffRole(actor.role)) {
    throw new ApiError(403, 'ACCESS_DENIED');
  }
}

export function assertCanViewPost(
  post: {
    visibility: string;
    department: string | null;
    is_restricted?: boolean | null;
  },
  actor: AuthActor
): void {
  if (post.is_restricted && !isStaffRole(actor.role)) {
    throw new ApiError(404, 'NOT_FOUND', 'This item is no longer available.');
  }
}

export function assertStaff(actor: AuthActor | null): void {
  if (!actor) {
    throw new ApiError(401, 'AUTH_REQUIRED');
  }
  if (!isStaffRole(actor.role)) {
    throw new ApiError(403, 'ACCESS_DENIED');
  }
}

export function assertAdmin(actor: AuthActor | null): void {
  if (!actor) {
    throw new ApiError(401, 'AUTH_REQUIRED');
  }
  if (actor.role !== 'ADMIN') {
    throw new ApiError(403, 'ACCESS_DENIED');
  }
}
