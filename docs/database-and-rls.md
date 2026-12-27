# Database, Supabase Client & RLS

## Data-Layer Boundary
- **Strict Server Boundary:** Browser components never access `SUPABASE_SERVICE_ROLE_KEY` or database modules (`@/db`). All relational reads/writes go through Next.js Route Handlers (`src/app/api/**`) and server-only services using **Drizzle ORM** (`src/db/index.ts`). Supabase SDK is retained strictly for Auth token verification and private Storage buckets.
- **No N+1 Queries:** `src/lib/postMapper.ts` replicates batched feed, thread, profile, comment, like, and bookmark mapping using joined author selects and grouped `.in(...)` queries.

## Schema Highlights
- **Departments & Courses:** `departments` (33 active units) and `courses` (48 active courses with `short_name` and `department_id`). Profile updates resolve `department_id` automatically from `course_id` on the server.
- **Users:** `id`, `auth_uid` (Supabase `auth.uid()` UUID), `username` (immutable, auto-assigned), `full_name`, `bio` (max 160), `department_id`, `course_id`, `starting_year`, `passing_out_year`, `name_changed_at`, `profile_picture_url`, `banner_image_url`.
- **Posts & Comments:** `public_id` (unique, 12-char), `thread_id`, `parent_post_id`, `thread_position`, `parent_comment_id`, `reply_to_name`, `comment_likes`, `comment_bookmarks`.
- **Academic Resources:** `public_id`, `course_id`, `course_short_slug`, `year_slug`, `subject_slug`, `subject_name`, `academic_year`, `semester`, `type`, `file_url` (`storage://utkal-resources/...`), `preview_image_url` (`storage://utkal-resource-previews/...`), `page_count`.
- **Indexes:** `idx_users_auth_uid`, `idx_posts_visibility_category`, `idx_posts_created_at`, `idx_posts_thread_id`, `idx_posts_author_created`, `idx_resources_hierarchy`, `idx_resources_uploaded_by`, `idx_post_likes_user_id`, `idx_comment_likes_user_id`, `idx_comment_bookmarks_user_id`.

## Row-Level Security (RLS) & Private Storage Buckets
- Defined in `supabase/schema.sql` using `auth.uid()`, `auth.role()`, revoked default privileges for `anon`/`authenticated`, and explicit per-operation (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) policies on every table.
- `users`, `user_identities`, `post_likes`, `comment_likes`, `comment_bookmarks`, and `notifications` are strictly owner-scoped to `(select auth.uid())`.
- Authentication is OAuth-only (Google, GitHub, Microsoft/Azure); legacy email/password tables and columns have been removed from `supabase/schema.sql`.
- Supabase Storage buckets (`utkal-resources`, `utkal-resource-previews`, `utkal-media`, `utkal-avatars`) are all configured with `public = false`, explicit MIME allowlists, file size limits, and per-operation `storage.objects` policies scoped to `owner_id = (select auth.uid())::text`.

## Fresh Reset & Seeding
```bash
psql -h localhost -p 54322 -U postgres -d utkal_campus -v ON_ERROR_STOP=1 -f supabase/schema.sql
psql -h localhost -p 54322 -U postgres -d utkal_campus -v ON_ERROR_STOP=1 -f supabase/seed.sql
```
