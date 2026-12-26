import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { NextRequest } from 'next/server';
import { proxy } from '../proxy';
import { signAppJwt, verifyAppJwt } from '../lib/jwt';
import { ApiError, handleApiError, isSafePlainMessage } from '../lib/errors';
import {
  normalizeContentForStorage,
  validatePostInput,
  visibleCharCount,
} from '../lib/validation';
import { GET as getHealth } from '../app/api/health/route';
import { POST as createThread } from '../app/api/posts/thread/route';
import { GET as getThread } from '../app/api/posts/[postId]/thread/route';
import { GET as getResourceFile } from '../app/api/resources/[idOrPublicId]/file/route';
import { GET as getOgMeta } from '../app/api/og/meta/route';
import { GET as getOgPostImage } from '../app/api/og/post/[idOrPublicId]/route';

const MOCK_USER_ROW = {
  id: 7,
  auth_uid: null,
  campus_id: null,
  username: 'tannu',
  email: 'tannu@utkal.edu',
  password: null,
  password_login_enabled: false,
  email_verified: true,
  full_name: 'Tannu Sharma',
  bio: null,
  department_id: 1,
  departments: { name: 'Computer Science' },
  course_id: 1,
  courses: { name: 'IMCA' },
  starting_year: 2023,
  passing_out_year: 2028,
  name_changed_at: null,
  profile_picture_url: null,
  banner_image_url: null,
  profile_completed: true,
  role: 'STUDENT',
  created_at: '2026-01-01T00:00:00.000Z',
};

function makeChain(result: { data?: unknown; count?: number; error?: unknown }) {
  const resolved = Promise.resolve({
    data: result.data ?? null,
    count: result.count ?? 0,
    error: result.error ?? null,
  });
  const chain: Record<string, unknown> = {
    select: () => chain,
    insert: () => chain,
    update: () => chain,
    delete: () => chain,
    upsert: () => chain,
    eq: () => chain,
    ilike: () => chain,
    in: () => chain,
    gte: () => chain,
    or: () => chain,
    order: () => chain,
    limit: () => chain,
    maybeSingle: () => resolved,
    single: () => resolved,
    then: (
      onFulfilled?: (val: unknown) => unknown,
      onRejected?: (err: unknown) => unknown
    ) => resolved.then(onFulfilled, onRejected),
  };
  return chain;
}

function setMockSupabase(
  fromQueue: { data?: unknown; count?: number; error?: unknown }[],
  storageDownload?: Uint8Array
) {
  let idx = 0;
  (globalThis as Record<string, unknown>).__utkalSupabaseAdmin = {
    from: () => {
      const next = fromQueue[idx] ?? { data: [] };
      idx += 1;
      return makeChain(next);
    },
    storage: {
      from: () => ({
        download: async () => ({
          data: storageDownload
            ? new Blob([Buffer.from(storageDownload)])
            : null,
          error: storageDownload ? null : new Error('not found'),
        }),
      }),
    },
  };
}

describe('Validation & Error Catalog', () => {
  it('enforces newline-inclusive limits and collapses 3+ newlines', () => {
    assert.equal(normalizeContentForStorage('a\r\n\r\n\r\nb'), 'a\n\nb');
    assert.equal(visibleCharCount('hi\nthere'), 8);
    assert.throws(
      () => validatePostInput('t'.repeat(201), 'valid body', 'QUESTION'),
      ApiError
    );
    assert.throws(
      () => validatePostInput('Valid', 'x'.repeat(601), 'QUESTION'),
      ApiError
    );
    assert.doesNotThrow(() =>
      validatePostInput('Valid', 'x'.repeat(1200), 'ANNOUNCEMENT')
    );
    assert.throws(
      () => validatePostInput('Valid', 'x'.repeat(1201), 'LOST_AND_FOUND'),
      ApiError
    );
  });

  it('never leaks SQL or stack traces in error responses', async () => {
    assert.equal(isSafePlainMessage('SELECT * FROM users'), false);
    assert.equal(isSafePlainMessage('Postgres constraint violation'), false);
    assert.equal(isSafePlainMessage('Title cannot exceed 200 characters'), true);

    const res = handleApiError(
      new Error('relation "users" does not exist at line 4')
    );
    assert.equal(res.status, 500);
    const body = (await res.json()) as { code: string; message: string };
    assert.equal(body.code, 'UNKNOWN');
    assert.equal(body.message.includes('users'), false);
  });
});

describe('Proxy & Auth Guards', () => {
  it('blocks unauthenticated /api/me and allows /api/health', async () => {
    const unauthReq = new NextRequest('http://localhost:3000/api/me');
    const unauthRes = await proxy(unauthReq);
    assert.equal(unauthRes.status, 401);
    const unauthJson = (await unauthRes.json()) as { code: string };
    assert.equal(unauthJson.code, 'AUTH_REQUIRED');

    const healthReq = new NextRequest('http://localhost:3000/api/health');
    const healthRes = await proxy(healthReq);
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.headers.get('X-Content-Type-Options'), 'nosniff');
  });

  it('verifies signed app JWTs in proxy', async () => {
    const token = await signAppJwt({ email: 'tannu@utkal.edu', role: 'STUDENT' });
    const decoded = await verifyAppJwt(token);
    assert.deepEqual(decoded, { email: 'tannu@utkal.edu', role: 'STUDENT' });

    const authedReq = new NextRequest('http://localhost:3000/api/posts', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const res = await proxy(authedReq);
    assert.equal(res.status, 200);
  });
});

describe('Route Handlers Parity', () => {
  beforeEach(() => {
    setMockSupabase([]);
  });

  it('GET /api/health returns ok', async () => {
    const res = await getHealth();
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { status: 'ok' });
  });

  it('POST /api/posts/thread creates linked thread and rejects ANNOUNCEMENT threads', async () => {
    const token = await signAppJwt({ email: 'tannu@utkal.edu', role: 'ADMIN' });
    setMockSupabase([{ data: { ...MOCK_USER_ROW, role: 'ADMIN' } }]);

    const badReq = new NextRequest('http://localhost:3000/api/posts/thread', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        category: 'ANNOUNCEMENT',
        visibility: 'GLOBAL',
        segments: [{ title: 'Notice', content: 'Body' }],
      }),
    });
    const badRes = await createThread(badReq);
    assert.equal(badRes.status, 400);

    setMockSupabase([
      { data: MOCK_USER_ROW },
      {
        data: {
          id: 101,
          public_id: 'abc123def456',
          author_id: 7,
          title: 'Part 1',
          content: 'Hello\n\nWorld',
          category: 'QUESTION',
          visibility: 'GLOBAL',
          department: null,
          issued_by: null,
          announcement_tag: null,
          lost_found_status: null,
          anonymous: false,
          image_url: null,
          thread_id: 'thread123456',
          parent_post_id: null,
          thread_position: 0,
          created_at: '2026-01-01T00:00:00.000Z',
          users: {
            username: 'tannu',
            full_name: 'Tannu Sharma',
            profile_picture_url: null,
          },
        },
      },
    ]);

    const okReq = new NextRequest('http://localhost:3000/api/posts/thread', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        category: 'QUESTION',
        visibility: 'GLOBAL',
        segments: [{ title: 'Part 1', content: 'Hello\n\n\n\nWorld' }],
      }),
    });
    const okRes = await createThread(okReq);
    assert.equal(okRes.status, 201);
    const created = (await okRes.json()) as { publicId: string }[];
    assert.equal(created.length, 1);
    assert.equal(created[0].publicId, 'abc123def456');
  });

  it('GET /api/posts/[postId]/thread resolves 12-char publicId', async () => {
    const token = await signAppJwt({ email: 'tannu@utkal.edu', role: 'STUDENT' });
    setMockSupabase([
      { data: MOCK_USER_ROW },
      {
        data: {
          id: 55,
          public_id: 'xyz987uvw654',
          author_id: 7,
          title: 'Thread Post',
          content: 'Body',
          category: 'QUESTION',
          visibility: 'GLOBAL',
          department: null,
          issued_by: null,
          announcement_tag: null,
          lost_found_status: null,
          anonymous: false,
          image_url: null,
          thread_id: null,
          parent_post_id: null,
          thread_position: null,
          created_at: '2026-01-01T00:00:00.000Z',
          users: {
            username: 'tannu',
            full_name: 'Tannu Sharma',
            profile_picture_url: null,
          },
        },
      },
    ]);

    const req = new NextRequest(
      'http://localhost:3000/api/posts/xyz987uvw654/thread',
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const res = await getThread(req, {
      params: Promise.resolve({ postId: 'xyz987uvw654' }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { publicId: string }[];
    assert.equal(body[0].publicId, 'xyz987uvw654');
  });

  it('GET /api/resources/[idOrPublicId]/file streams inline with nosniff', async () => {
    const token = await signAppJwt({ email: 'tannu@utkal.edu', role: 'STUDENT' });
    setMockSupabase(
      [
        { data: MOCK_USER_ROW },
        {
          data: {
            id: 12,
            public_id: 'res123456789',
            uploaded_by_id: 7,
            course_id: 1,
            course_short_slug: 'imca',
            title: 'DBMS Notes',
            subject_name: 'DBMS',
            subject_slug: 'dbms',
            semester: 4,
            academic_year: '2025-26',
            year_slug: '2025-26',
            type: 'NOTES',
            file_url:
              'storage://utkal-resources/resources/imca/2025-26/dbms/res123456789.pdf',
            preview_image_url: null,
            page_count: 10,
            original_file_name: 'dbms-notes.pdf',
            created_at: '2026-01-01T00:00:00.000Z',
          },
        },
      ],
      new Uint8Array([0x25, 0x50, 0x44, 0x46])
    );

    const req = new NextRequest(
      'http://localhost:3000/api/resources/res123456789/file',
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const res = await getResourceFile(req, {
      params: Promise.resolve({ idOrPublicId: 'res123456789' }),
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Content-Type'), 'application/pdf');
    assert.equal(
      res.headers.get('Content-Disposition')?.includes('inline'),
      true
    );
    assert.equal(res.headers.get('X-Content-Type-Options'), 'nosniff');
  });

  it('OG endpoints enforce strict PostVisibility.GLOBAL fallback', async () => {
    const deptPost = {
      id: 99,
      public_id: 'deptonly1234',
      title: 'Secret Dept Notice',
      category: 'ANNOUNCEMENT',
      visibility: 'DEPARTMENT',
      anonymous: false,
      created_at: '2026-01-01T00:00:00.000Z',
      users: { full_name: 'Admin' },
    };

    setMockSupabase([{ data: deptPost }]);
    const metaReq = new NextRequest(
      'http://localhost:3000/api/og/meta?path=/posts/deptonly1234'
    );
    const metaRes = await getOgMeta(metaReq);
    const meta = (await metaRes.json()) as { title: string; image: string };
    assert.equal(meta.title, 'Utkal Campus');
    assert.equal(meta.image.includes('/api/og/default.png'), true);

    setMockSupabase([{ data: deptPost }]);
    const imgReq = new NextRequest(
      'http://localhost:3000/api/og/post/deptonly1234.png'
    );
    const imgRes = await getOgPostImage(imgReq, {
      params: Promise.resolve({ idOrPublicId: 'deptonly1234.png' }),
    });
    assert.equal(imgRes.status, 200);
    assert.equal(
      imgRes.headers.get('Content-Type')?.includes('image/png'),
      true
    );
  });
});
