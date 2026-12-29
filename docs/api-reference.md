# API Reference

All routes are served under `/api/*` by Next.js App Router Route Handlers. Protected routes require a valid app JWT verified by `src/proxy.ts` and `getCurrentUser(req)`.

## Public Routes

- `GET /api/health` — Server health check (`200 OK`).
- `GET /api/courses` — Active courses allowlist.
- `GET /api/departments` — Active departments allowlist.
- `GET /api/og/**` — Open Graph metadata and dynamic image generation.
- `GET /api/link-preview` — Safe URL metadata preview.
- `POST /api/auth/supabase` — Exchanges a verified Supabase OAuth access token (Google, GitHub, Microsoft/Azure) for an app JWT and provisions the user profile idempotently.

## Uploads

- `POST /api/uploads/sign` — Validates permissions/MIME/size and returns a short-lived Supabase signed upload URL plus an HMAC-signed `uploadToken` receipt.

## Posts, Threads & Comments

- `GET /api/posts`, `POST /api/posts` — List/filter posts or create a post (JSON with `uploadTokens[]`).
- `GET /api/posts/[postId]`, `PATCH /api/posts/[postId]`, `DELETE /api/posts/[postId]` — Fetch, update, or delete a post (deletes associated storage objects; FK cascades clean up children).
- `POST /api/posts/[postId]/like` — Toggle like.
- `POST /api/posts/[postId]/bookmark` — Toggle bookmark.
- `PATCH /api/posts/[postId]/resolve` — Mark post resolved.
- `GET /api/posts/[postId]/thread`, `POST /api/posts/thread` — Read or publish multi-part threads.
- `GET /api/posts/[postId]/comments`, `POST /api/posts/[postId]/comments` — Read or create comments/replies.
- `POST /api/posts/[postId]/comments/media` — Finalize direct-uploaded comment media (`uploads: [{ uploadToken }]`).
- `DELETE /api/posts/comments/[commentId]` — Delete comment and its storage media.
- `POST /api/posts/comments/[commentId]/like` — Toggle comment like.
- `POST /api/posts/comments/[commentId]/bookmark` — Toggle comment bookmark.

## Notices & ClaimDesk

- `GET /api/notices/[idOrPublicId]` — Public/authenticated notice detail lookup.
- `GET /api/claimdesk/[idOrPublicId]` — ClaimDesk item detail lookup.

## Resources

- `GET /api/resources`, `POST /api/resources` — Search/list or publish a resource (JSON with `fileUploadToken`, optional `previewUploadToken`).
- `GET /api/resources/[idOrPublicId]`, `DELETE /api/resources/[idOrPublicId]` — Fetch or delete a resource and its bucket objects.
- `GET /api/resources/[idOrPublicId]/file` — Streams/serves the resource file with its sanitized `original_file_name`.

## Profile, Activity & Notifications

- `GET /api/me`, `GET /api/me/activity`, `GET /api/me/media` — Current user data (owner-only).
- `GET /api/profile`, `PATCH /api/profile`, `GET /api/profile/[userId]`, `GET /api/profile/by-username/[username]`, `GET /api/profile/activity`, `GET /api/profile/media`.
- `GET /api/notifications`, `PATCH /api/notifications/[id]`, `PATCH /api/notifications/read-all`.

## Admin (RBAC-Protected)

- `GET /api/admin/overview`
- `GET /api/admin/audit`
- `GET /api/admin/content`, `PATCH /api/admin/content`
- `GET /api/admin/controls`, `PATCH /api/admin/controls`
- `POST /api/admin/restrict`
- `GET /api/admin/users`, `GET /api/admin/users/[userId]`, `DELETE /api/admin/users/[userId]`
