# Database & RLS

## Schema Highlights
- **Users:** `id`, `username` (immutable, auto-assigned), `full_name`, `bio` (max 160), `department`, `course`, `starting_year`, `passing_year`, `name_changed_at`, `profile_picture_url`, `banner_image_url`.
- **Posts & Comments:** `public_id` (unique, 12-char), `parent_comment_id`, `reply_to_name`, `comment_likes`, `comment_bookmarks`.
- **Row-Level Security:** Defined in `backend/src/main/resources/db/rls-policies.sql` scoped to `app.current_user_id`.

## Seeding
- **Default dev seed (idempotent):** `./seed.sh`
- **High-volume stress seed:** `SEED_SCALE=stress node seed-stress.mjs` (supports `POSTS`, `ANNOUNCEMENTS`, `LOST_FOUND`, `COMMENTS` env overrides).
