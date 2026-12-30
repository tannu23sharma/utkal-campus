import {
  bigint,
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const departments = pgTable('departments', {
  id: bigint('id', { mode: 'number' }).generatedByDefaultAsIdentity().primaryKey(),
  code: varchar('code', { length: 64 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull().unique(),
  faculty: varchar('faculty', { length: 255 }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
});

export const courses = pgTable('courses', {
  id: bigint('id', { mode: 'number' }).generatedByDefaultAsIdentity().primaryKey(),
  code: varchar('code', { length: 64 }).notNull().unique(),
  name: varchar('name', { length: 255 }).notNull().unique(),
  shortName: varchar('short_name', { length: 60 }).notNull(),
  departmentId: bigint('department_id', { mode: 'number' }).references(
    () => departments.id,
    { onDelete: 'set null' }
  ),
  programmeType: varchar('programme_type', { length: 32 }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
});

export const users = pgTable('users', {
  id: bigint('id', { mode: 'number' }).generatedByDefaultAsIdentity().primaryKey(),
  authUid: uuid('auth_uid').unique(),
  campusId: varchar('campus_id', { length: 255 }).unique(),
  username: varchar('username', { length: 255 }).unique(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  fullName: varchar('full_name', { length: 255 }).notNull(),
  bio: varchar('bio', { length: 160 }),
  departmentId: bigint('department_id', { mode: 'number' }).references(
    () => departments.id,
    { onDelete: 'set null' }
  ),
  courseId: bigint('course_id', { mode: 'number' }).references(
    () => courses.id,
    { onDelete: 'set null' }
  ),
  startingYear: integer('starting_year'),
  passingOutYear: integer('passing_out_year'),
  nameChangedAt: timestamp('name_changed_at', { withTimezone: true }),
  profilePictureUrl: text('profile_picture_url'),
  bannerImageUrl: text('banner_image_url'),
  profileCompleted: boolean('profile_completed').notNull().default(false),
  role: varchar('role', { length: 255 }).notNull().default('STUDENT'),
  accountStatus: varchar('account_status', { length: 20 })
    .notNull()
    .default('ACTIVE'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const userIdentities = pgTable(
  'user_identities',
  {
    id: bigint('id', { mode: 'number' })
      .generatedByDefaultAsIdentity()
      .primaryKey(),
    userId: bigint('user_id', { mode: 'number' })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: varchar('provider', { length: 32 }).notNull(),
    providerSubject: varchar('provider_subject', { length: 255 }).notNull(),
    email: varchar('email', { length: 255 }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique('uq_user_identities_user_provider').on(t.userId, t.provider),
    unique('uq_user_identities_provider_subject').on(
      t.provider,
      t.providerSubject
    ),
  ]
);

export const posts = pgTable(
  'posts',
  {
    id: bigint('id', { mode: 'number' }).generatedByDefaultAsIdentity().primaryKey(),
    publicId: varchar('public_id', { length: 255 }).unique(),
    authorId: bigint('author_id', { mode: 'number' })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 255 }).notNull(),
    content: text('content').notNull(),
    category: varchar('category', { length: 255 }).notNull(),
    visibility: varchar('visibility', { length: 255 }).notNull(),
    department: varchar('department', { length: 255 }),
    targetCourseId: bigint('target_course_id', { mode: 'number' }).references(
      () => courses.id,
      { onDelete: 'set null' }
    ),
    issuedBy: varchar('issued_by', { length: 255 }),
    announcementTag: varchar('announcement_tag', { length: 255 }),
    lostFoundStatus: varchar('lost_found_status', { length: 255 }),
    imageUrl: varchar('image_url', { length: 255 }),
    threadId: varchar('thread_id', { length: 24 }),
    parentPostId: bigint('parent_post_id', { mode: 'number' }),
    threadPosition: integer('thread_position'),
    isRestricted: boolean('is_restricted').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('idx_posts_category_created_at').on(t.category, t.createdAt),
    index('idx_posts_author_created').on(t.authorId, t.createdAt),
    index('idx_posts_thread_position').on(t.threadId, t.threadPosition),
  ]
);

export const postImages = pgTable('post_images', {
  id: bigint('id', { mode: 'number' }).generatedByDefaultAsIdentity().primaryKey(),
  postId: bigint('post_id', { mode: 'number' })
    .notNull()
    .references(() => posts.id, { onDelete: 'cascade' }),
  storageRef: varchar('storage_ref', { length: 255 }).notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const comments = pgTable('comments', {
  id: bigint('id', { mode: 'number' }).generatedByDefaultAsIdentity().primaryKey(),
  publicId: varchar('public_id', { length: 255 }).unique(),
  postId: bigint('post_id', { mode: 'number' })
    .notNull()
    .references(() => posts.id, { onDelete: 'cascade' }),
  authorId: bigint('author_id', { mode: 'number' })
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  parentCommentId: bigint('parent_comment_id', { mode: 'number' }),
  replyToName: varchar('reply_to_name', { length: 255 }),
  content: text('content').notNull(),
  mediaJson: text('media_json'),
  isRestricted: boolean('is_restricted').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const postLikes = pgTable(
  'post_likes',
  {
    id: bigint('id', { mode: 'number' })
      .generatedByDefaultAsIdentity()
      .primaryKey(),
    postId: bigint('post_id', { mode: 'number' })
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    userId: bigint('user_id', { mode: 'number' })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (t) => [unique('uq_post_likes_post_user').on(t.postId, t.userId)]
);

export const commentLikes = pgTable(
  'comment_likes',
  {
    id: bigint('id', { mode: 'number' })
      .generatedByDefaultAsIdentity()
      .primaryKey(),
    commentId: bigint('comment_id', { mode: 'number' })
      .notNull()
      .references(() => comments.id, { onDelete: 'cascade' }),
    userId: bigint('user_id', { mode: 'number' })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (t) => [unique('uq_comment_likes_comment_user').on(t.commentId, t.userId)]
);

export const commentBookmarks = pgTable(
  'comment_bookmarks',
  {
    id: bigint('id', { mode: 'number' })
      .generatedByDefaultAsIdentity()
      .primaryKey(),
    commentId: bigint('comment_id', { mode: 'number' })
      .notNull()
      .references(() => comments.id, { onDelete: 'cascade' }),
    userId: bigint('user_id', { mode: 'number' })
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (t) => [
    unique('uq_comment_bookmarks_comment_user').on(t.commentId, t.userId),
  ]
);

export const academicResources = pgTable('academic_resources', {
  id: bigint('id', { mode: 'number' }).generatedByDefaultAsIdentity().primaryKey(),
  publicId: varchar('public_id', { length: 255 }).unique(),
  uploadedById: bigint('uploaded_by_id', { mode: 'number' })
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  courseId: bigint('course_id', { mode: 'number' })
    .notNull()
    .references(() => courses.id, { onDelete: 'cascade' }),
  courseShortSlug: varchar('course_short_slug', { length: 60 }).notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  subjectName: varchar('subject_name', { length: 255 }).notNull(),
  subjectSlug: varchar('subject_slug', { length: 120 }).notNull(),
  semester: integer('semester').notNull(),
  academicYear: varchar('academic_year', { length: 255 }),
  yearSlug: varchar('year_slug', { length: 40 }).notNull(),
  type: varchar('type', { length: 255 }).notNull(),
  fileUrl: varchar('file_url', { length: 255 }).notNull(),
  previewImageUrl: varchar('preview_image_url', { length: 255 }),
  pageCount: integer('page_count'),
  originalFileName: varchar('original_file_name', { length: 255 }).notNull(),
  isRestricted: boolean('is_restricted').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const notifications = pgTable('notifications', {
  id: bigint('id', { mode: 'number' }).generatedByDefaultAsIdentity().primaryKey(),
  recipientId: bigint('recipient_id', { mode: 'number' })
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  type: varchar('type', { length: 32 }).notNull().default('GENERAL'),
  postId: bigint('post_id', { mode: 'number' }).references(() => posts.id, {
    onDelete: 'cascade',
  }),
  commentId: bigint('comment_id', { mode: 'number' }).references(
    () => comments.id,
    { onDelete: 'cascade' }
  ),
  actorIds: bigint('actor_ids', { mode: 'number' }).array().notNull().default([]),
  actorCount: integer('actor_count').notNull().default(1),
  message: varchar('message', { length: 255 }).notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const bannedEmails = pgTable('banned_emails', {
  email: varchar('email', { length: 255 }).primaryKey(),
  reason: varchar('reason', { length: 255 }),
  bannedById: bigint('banned_by_id', { mode: 'number' }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const siteControls = pgTable('site_controls', {
  key: varchar('key', { length: 60 }).primaryKey(),
  value: boolean('value').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const postReports = pgTable('post_reports', {
  id: bigint('id', { mode: 'number' }).generatedByDefaultAsIdentity().primaryKey(),
  postId: bigint('post_id', { mode: 'number' })
    .notNull()
    .references(() => posts.id, { onDelete: 'cascade' }),
  reporterId: bigint('reporter_id', { mode: 'number' })
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  reason: varchar('reason', { length: 64 }).notNull(),
  details: varchar('details', { length: 300 }),
  status: varchar('status', { length: 24 }).notNull().default('OPEN'),
  reviewedById: bigint('reviewed_by_id', { mode: 'number' }).references(
    () => users.id,
    { onDelete: 'set null' }
  ),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const adminAuditLogs = pgTable('admin_audit_logs', {
  id: bigint('id', { mode: 'number' }).generatedByDefaultAsIdentity().primaryKey(),
  actorId: bigint('actor_id', { mode: 'number' }),
  actorName: varchar('actor_name', { length: 255 }).notNull(),
  actorRole: varchar('actor_role', { length: 32 }).notNull(),
  action: varchar('action', { length: 64 }).notNull(),
  targetType: varchar('target_type', { length: 32 }),
  targetId: varchar('target_id', { length: 64 }),
  targetLabel: varchar('target_label', { length: 255 }),
  reason: varchar('reason', { length: 255 }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
