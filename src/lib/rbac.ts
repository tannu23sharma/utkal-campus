import { ApiError } from './errors';

export interface AuthActor {
  id: number;
  role: string;
  department: string | null;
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
  const isAdmin = actor.role === 'ADMIN';
  if (!isOwner && !isAdmin) {
    throw new ApiError(403, 'ACCESS_DENIED');
  }
}

export function assertCanViewPost(
  _post: { visibility: string; department: string | null },
  _actor: AuthActor
): void {
}

export function assertAdmin(actor: AuthActor | null): void {
  if (!actor) {
    throw new ApiError(401, 'AUTH_REQUIRED');
  }
  if (actor.role !== 'ADMIN') {
    throw new ApiError(403, 'ACCESS_DENIED');
  }
}
