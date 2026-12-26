# Database, ORM & RLS

## Data-Layer Boundary & ORM Choice
- **Strict API Boundary:** The React frontend (`frontend/src/`) never connects to PostgreSQL or Supabase/PostgREST directly. All reads/writes go through `frontend/src/api/axios.js` (`/api/*`) and typed DTO responses.
- **Prisma / Drizzle Feasibility Verdict:** **Not adopted.** Prisma and Drizzle are Node.js/TypeScript ORMs and cannot run natively inside Spring Boot 4.2.1 (JVM/Java 17). Adopting them would require abandoning Spring Boot or introducing an unnecessary Node BFF runtime. Utkal keeps **Spring Data JPA + Hibernate + `schema.sql` / `seed.sql`** (with optional jOOQ if compile-time type-safe SQL is ever needed).

## Schema Highlights
- **Departments & Courses:** `departments` (33 active units) and `courses` (48 active courses with `short_name` and `department_id`). Profile updates resolve `department_id` automatically from `course_id` on the server.
- **Users:** `id`, `auth_uid` (Supabase `auth.uid()` UUID), `username` (immutable, auto-assigned), `full_name`, `bio` (max 160), `department_id`, `course_id`, `starting_year`, `passing_out_year`, `name_changed_at`, `profile_picture_url`, `banner_image_url`.
- **Posts & Comments:** `public_id` (unique, 12-char), `thread_id`, `parent_post_id`, `thread_position`, `parent_comment_id`, `reply_to_name`, `comment_likes`, `comment_bookmarks`.
- **Academic Resources:** `public_id`, `course_id`, `course_short_slug`, `year_slug`, `subject_slug`, `subject_name`, `academic_year`, `semester`, `type`, `file_url` (`storage://utkal-resources/...`), `preview_image_url` (`storage://utkal-resource-previews/...`), `page_count`.
- **Indexes:** `idx_users_auth_uid`, `idx_posts_visibility_category`, `idx_posts_created_at`, `idx_posts_thread_id`, `idx_posts_author_created`, `idx_resources_hierarchy`, `idx_resources_uploaded_by`, `idx_post_likes_user_id`, `idx_comment_likes_user_id`, `idx_comment_bookmarks_user_id`.

## Row-Level Security (RLS) & Private Storage Buckets
- Defined in `backend/src/main/resources/db/schema.sql` using `auth.uid()`, `auth.role()`, revoked default privileges for `anon`/`authenticated`, and explicit per-operation (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) policies on every table.
- `users`, `user_identities`, `post_likes`, `comment_likes`, `comment_bookmarks`, and `notifications` are strictly owner-scoped to `(select auth.uid())`.
- `password_otp_tokens` and `email_verification_tokens` deny all `anon` and `authenticated` access.
- Supabase Storage buckets (`utkal-resources`, `utkal-resource-previews`, `utkal-media`, `utkal-avatars`) are all configured with `public = false`, explicit MIME allowlists, file size limits, and per-operation `storage.objects` policies scoped to `owner_id = (select auth.uid())::text`.

## Fresh Reset & Seeding
```bash
psql -h localhost -p 54322 -U postgres -d utkal_campus -v ON_ERROR_STOP=1 -f backend/src/main/resources/db/schema.sql
psql -h localhost -p 54322 -U postgres -d utkal_campus -v ON_ERROR_STOP=1 -f backend/src/main/resources/db/seed.sql
```
