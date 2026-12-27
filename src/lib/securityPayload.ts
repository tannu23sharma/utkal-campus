import { asc, eq } from 'drizzle-orm';
import { db, userIdentities } from '@/db';
import type { DbUser } from './auth';

export function hasActivePassword(_user: DbUser): boolean {
  void _user;
  return false;
}

export async function buildSecurityPayload(user: DbUser) {
  const rows = await db
    .select({
      provider: userIdentities.provider,
      email: userIdentities.email,
      createdAt: userIdentities.createdAt,
    })
    .from(userIdentities)
    .where(eq(userIdentities.userId, user.id))
    .orderBy(asc(userIdentities.createdAt));

  return {
    email: user.email,
    hasPassword: false,
    identities: rows.map((i) => ({
      provider: i.provider,
      email: i.email,
      connectedAt: i.createdAt.toISOString(),
    })),
  };
}
