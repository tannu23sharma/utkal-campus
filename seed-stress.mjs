#!/usr/bin/env node
/**
 * High-volume, variable-length stress seed generator for Utkal.
 * Usage: SEED_SCALE=stress node seed-stress.mjs
 * Env overrides: USERS, POSTS, ANNOUNCEMENTS, LOST_FOUND, COMMENTS
 */
if (process.env.NODE_ENV === 'production' && process.env.ALLOW_STRESS_SEED !== 'true') {
  console.error('Refusing to run stress seed in production.');
  process.exit(1);
}

const API_URL = process.env.API_URL || 'http://localhost:8080/api';
const COUNTS = {
  users: Number(process.env.USERS || 80),
  posts: Number(process.env.POSTS || 2000),
  announcements: Number(process.env.ANNOUNCEMENTS || 1000),
  resources: Number(process.env.RESOURCES || 500),
  lostFound: Number(process.env.LOST_FOUND || 1000),
  comments: Number(process.env.COMMENTS || 5000),
};

const DEPARTMENTS = [
  'Computer Science & Applications',
  'Mathematics',
  'Physics',
  'Chemistry',
  'Economics',
  'Commerce',
  'English',
];
const COURSES = ['MCA', 'M.Sc', 'B.Tech', 'MA', 'M.Com', 'PhD'];
const ISSUERS = ['Exam Cell', 'Hostel Warden', 'CSE Department', 'Library Committee', null, null];
const SHORT = ['Quick campus update.', 'Anyone in the library right now?', 'Lab 204 is open.'];
const MEDIUM = [
  'Looking for study partners for the upcoming mid-semesters. We are meeting at the reading room around 4 PM.',
  'Please check the updated timetable before Friday. Room assignments have changed for afternoon lab batches.',
];
const LONG = [
  'Detailed notice regarding the upcoming semester schedule, lab allocations, and project submissions. Students are advised to verify their registration details, coordinate with their respective department mentors, and submit all required documentation ahead of the deadline. For any discrepancies, contact the department office during working hours.',
  'Edge-case overflow check: https://utkal.ac.in/departments/computer-science-and-applications/resources/very-long-slug-without-spaces-for-360px-viewport-testing',
];

function pickContent(i) {
  const bucket = i % 3;
  if (bucket === 0) return SHORT[i % SHORT.length];
  if (bucket === 1) return MEDIUM[i % MEDIUM.length];
  return LONG[i % LONG.length];
}

async function ensureUser(idx) {
  const fullName = `Utkal Student ${idx + 1}`;
  const email = `student.${idx + 1}@utkal.ac.in`;
  const department = DEPARTMENTS[idx % DEPARTMENTS.length];
  const course = COURSES[idx % COURSES.length];
  await fetch(`${API_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName,
      email,
      password: 'password123',
      department,
      course,
      startingYear: 2023 + (idx % 3),
      passingOutYear: 2025 + (idx % 4),
    }),
  }).catch(() => {});

  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'password123' }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return { token: data.token, fullName };
}

async function createPost(token, { title, content, category, visibility = 'GLOBAL' }) {
  const form = new FormData();
  form.append('title', title);
  form.append('content', content);
  form.append('category', category);
  form.append('visibility', visibility);
  form.append('anonymous', 'false');
  const res = await fetch(`${API_URL}/posts`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  return res.ok ? res.json() : null;
}

async function runBatch(items, fn, batchSize = 25) {
  const results = [];
  for (let i = 0; i < items.length; i += batchSize) {
    const chunk = items.slice(i, i + batchSize);
    const res = await Promise.all(chunk.map(fn));
    results.push(...res.filter(Boolean));
  }
  return results;
}

async function main() {
  console.log(`Ensuring ${COUNTS.users} users...`);
  const users = await runBatch(
    Array.from({ length: COUNTS.users }, (_, i) => i),
    (i) => ensureUser(i),
    20
  );
  if (users.length === 0) throw new Error('No seed users authenticated');

  console.log(`Seeding ${COUNTS.posts} posts, ${COUNTS.announcements} announcements, ${COUNTS.lostFound} lost&found...`);
  const postItems = Array.from({ length: COUNTS.posts }, (_, i) => ({
    user: users[i % users.length],
    title: `Campus Post #${i + 1}`,
    content: pickContent(i),
    category: 'QUESTION',
  }));
  const createdPosts = await runBatch(postItems, (p) => createPost(p.user.token, p));

  const annItems = Array.from({ length: COUNTS.announcements }, (_, i) => ({
    user: users[i % users.length],
    title: `Notice #${i + 1}${ISSUERS[i % ISSUERS.length] ? ` (${ISSUERS[i % ISSUERS.length]})` : ''}`,
    content: pickContent(i),
    category: 'ANNOUNCEMENT',
  }));
  const createdAnns = await runBatch(annItems, (p) => createPost(p.user.token, p));

  const lfItems = Array.from({ length: COUNTS.lostFound }, (_, i) => ({
    user: users[i % users.length],
    title: `Lost/Found Item #${i + 1}`,
    content: pickContent(i),
    category: 'LOST_AND_FOUND',
  }));
  const createdLf = await runBatch(lfItems, (p) => createPost(p.user.token, p));

  const resTypes = ['NOTES', 'PYQ', 'SYLLABUS', 'SLIDES', 'BOOK', 'OTHER'];
  const createdRes = await runBatch(
    Array.from({ length: COUNTS.resources }, (_, i) => i),
    async (i) => {
      const user = users[i % users.length];
      const form = new FormData();
      form.append('file', new Blob(['%PDF-1.4 Utkal Resource'], { type: 'application/pdf' }), `resource-${i + 1}.pdf`);
      form.append('title', `Study Resource #${i + 1}`);
      form.append('department', DEPARTMENTS[i % DEPARTMENTS.length]);
      form.append('subjectName', `Subject ${(i % 12) + 1}`);
      form.append('resourceType', resTypes[i % resTypes.length]);
      form.append('semester', String((i % 8) + 1));
      form.append('academicYear', String(2023 + (i % 4)));
      const res = await fetch(`${API_URL}/resources`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user.token}` },
        body: form,
      });
      return res.ok ? res.json() : null;
    }
  );
  console.log(`Created -> Posts: ${createdPosts.length}, Announcements: ${createdAnns.length}, Lost&Found: ${createdLf.length}, Resources: ${createdRes.length}`);

  const targets = [...createdPosts, ...createdAnns];
  if (targets.length > 0) {
    const topCommentCount = Math.floor(COUNTS.comments * 0.6);
    const replyCount = COUNTS.comments - topCommentCount;

    const topComments = await runBatch(
      Array.from({ length: topCommentCount }, (_, i) => ({
        user: users[i % users.length],
        postId: targets[i % targets.length].id,
        content: pickContent(i),
      })),
      async ({ user, postId, content }) => {
        const res = await fetch(`${API_URL}/posts/${postId}/comments`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${user.token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ content }),
        });
        return res.ok ? { ...(await res.json()), postId } : null;
      }
    );

    if (topComments.length > 0) {
      await runBatch(
        Array.from({ length: replyCount }, (_, i) => {
          const parent = topComments[i % topComments.length];
          return {
            user: users[(i + 1) % users.length],
            postId: parent.postId,
            parentCommentId: parent.id,
            replyToName: parent.authorName,
            content: pickContent(i),
          };
        }),
        ({ user, postId, parentCommentId, replyToName, content }) =>
          fetch(`${API_URL}/posts/${postId}/comments`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${user.token}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ content, parentCommentId, replyToName }),
          })
      );
    }
  }
  console.log('Stress seed complete.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
