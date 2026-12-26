# Database, ORM & RLS

## Data-Layer Boundary & ORM Choice
- **Strict API Boundary:** The React frontend (`frontend/src/`) never connects to PostgreSQL or Supabase/PostgREST directly. All reads/writes go through `frontend/src/api/axios.js` (`/api/*`) and typed DTO responses.
- **Prisma / Drizzle Feasibility Verdict:** **Not adopted.** Prisma and Drizzle are Node.js/TypeScript ORMs and cannot run natively inside Spring Boot 4.2.1 (JVM/Java 17). Adopting them would require abandoning Spring Boot or introducing an unnecessary Node BFF runtime. Utkal keeps **Spring Data JPA + Hibernate + `schema.sql` / `seed.sql`** (with optional jOOQ if compile-time type-safe SQL is ever needed).

## Schema Highlights
- **Users:** `id`, `username` (immutable, auto-assigned), `full_name`, `bio` (max 160), `department`, `course`, `starting_year`, `passing_year`, `name_changed_at`, `profile_picture_url`, `banner_image_url`.
- **Posts & Comments:** `public_id` (unique, 12-char), `thread_id`, `parent_post_id`, `thread_position`, `parent_comment_id`, `reply_to_name`, `comment_likes`, `comment_bookmarks`.
- **Indexes:** `idx_posts_visibility_category`, `idx_posts_created_at`, `idx_posts_thread_id`, `idx_posts_author_created`.

## Row-Level Security (RLS) & Reset Workflow
- Defined in `backend/src/main/resources/db/schema.sql` scoped to `app.current_user_id`.
- **Audit Notes:**
  1. **App Role & `FORCE ROW LEVEL SECURITY`:** Spring Boot currently connects as the `postgres` role (which bypasses RLS as superuser/owner) and enforces authorization in Spring Security + `RbacPolicy` + `PostController`. For defense-in-depth at the DB layer, create a non-superuser app role, add `FORCE ROW LEVEL SECURITY` on all tables, and set `SET LOCAL app.current_user_id` per transaction.
  2. **Department-Scoped Posts:** `posts_select_all` currently uses `USING (true)`; if a direct DB client role is ever exposed, tighten it to `visibility = 'GLOBAL'` or matching department.

## Fresh Reset & Seeding
```bash
psql -h localhost -p 54322 -U postgres -d utkal_campus -v ON_ERROR_STOP=1 -f backend/src/main/resources/db/schema.sql
psql -h localhost -p 54322 -U postgres -d utkal_campus -v ON_ERROR_STOP=1 -f backend/src/main/resources/db/seed.sql
```
