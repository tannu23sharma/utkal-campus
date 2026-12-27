import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { NextRequest } from 'next/server';
import { count } from 'drizzle-orm';
import {
  courses,
  db,
  departments,
  pgClient,
  posts,
  users,
} from '../db';
import { proxy } from '../proxy';
import { signAppJwt, verifyAppJwt } from '../lib/jwt';
import { ApiError, handleApiError, isSafePlainMessage } from '../lib/errors';
import {
  normalizeContentForStorage,
  validatePostInput,
  visibleCharCount,
} from '../lib/validation';
import { GET as getHealth } from '../app/api/health/route';

describe('Validation & Error Catalog', () => {
  it('enforces newline-inclusive limits and collapses 3+ newlines', () => {
    const normalized = normalizeContentForStorage('Hello\r\n\r\n\r\n\r\nWorld');
    assert.equal(normalized, 'Hello\n\nWorld');
    assert.equal(visibleCharCount('a\nb\nc'), 5);
    assert.throws(() => validatePostInput('', '   ', 'QUESTION'));
  });

  it('never leaks SQL or stack traces in error responses', async () => {
    const res = handleApiError(new ApiError(500, 'UNKNOWN'));
    const body = (await res.json()) as { code: string; message: string };
    assert.equal(res.status, 500);
    assert.equal(body.code, 'UNKNOWN');
    assert.equal(isSafePlainMessage(body.message), true);
  });
});

describe('Proxy & Auth Guards', () => {
  it('blocks unauthenticated /api/me and allows /api/health', async () => {
    const meRes = await proxy(new NextRequest('http://localhost:3000/api/me'));
    assert.equal(meRes.status, 401);

    const healthRes = await proxy(
      new NextRequest('http://localhost:3000/api/health')
    );
    assert.equal(healthRes.status, 200);
  });

  it('verifies signed app JWTs in proxy', async () => {
    const token = await signAppJwt({ email: 'tannu@utkal.edu', role: 'STUDENT' });
    const payload = await verifyAppJwt(token);
    assert.equal(payload?.email, 'tannu@utkal.edu');

    const authedRes = await proxy(
      new NextRequest('http://localhost:3000/api/me', {
        headers: { Authorization: `Bearer ${token}` },
      })
    );
    assert.equal(authedRes.status, 200);
  });
});

describe('Route Handlers & Drizzle ORM', () => {
  it('GET /api/health returns ok', async () => {
    const res = await getHealth();
    assert.equal(res.status, 200);
    const body = (await res.json()) as { status: string };
    assert.equal(body.status, 'ok');
  });

  it('queries canonical tables cleanly through Drizzle ORM', async () => {
    const [deptCount, courseCount, userCount, postCount] = await Promise.all([
      db.select({ value: count() }).from(departments),
      db.select({ value: count() }).from(courses),
      db.select({ value: count() }).from(users),
      db.select({ value: count() }).from(posts),
    ]);

    assert.equal(Number(deptCount[0]?.value ?? -1) >= 0, true);
    assert.equal(Number(courseCount[0]?.value ?? -1) >= 0, true);
    assert.equal(Number(userCount[0]?.value ?? -1) >= 0, true);
    assert.equal(Number(postCount[0]?.value ?? -1) >= 0, true);
  });
});

after(async () => {
  await pgClient.end({ timeout: 1 });
});
