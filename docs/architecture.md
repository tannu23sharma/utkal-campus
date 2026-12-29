# Architecture

Utkal Campus is a single **Next.js 16 App Router (TypeScript)** full-stack application combining UI pages and `/api/*` Route Handlers.

## Layer Boundaries

- **`src/app/`** — App Router pages (`posts`, `notices`, `claimdesk`, `resources`, `search`, `notifications`, `profile`, `settings`, `admin`, `compose`, `[username]`) and Route Handlers (`src/app/api/**`).
- **`src/views/`** — Screen-level client views (`CreatePost`, `CreateResource`, `PostDetail`, `PostReply`, `Home`, `Login`, `OAuthCallback`, `Settings`, `EditProfile`, `CompleteProfile`).
- **`src/components/`** — Reusable UI components (`PostCard`, `ResourceCard`, `NoticesPage`, `UserProfile`, `SearchPage`, `NotificationsPage`, `FormattingToolbar`, `ThemeToggle`, `OAuthButtons`).
- **`src/lib/`** — Server/domain services and client utilities (`auth.ts`, `rbac.ts`, `admin.ts`, `storage.ts`, `directUpload.ts`, `postMapper.ts`, `postService.ts`, `profileService.ts`, `resourceService.ts`, `ogService.ts`, `validation.ts`, `errors.ts`, `apiClient.ts`).
- **`src/db/`** — Drizzle ORM schema (`src/db/schema.ts`) and Postgres connection (`src/db/index.ts`). Client components never import `src/db/` or `SUPABASE_SECRET_KEY`.
- **`src/proxy.ts`** — Request interception for API auth guards, JWT verification, and security headers (`X-Content-Type-Options: nosniff`, `X-Robots-Tag: noindex, nofollow` on private routes).

## Direct Signed Upload Flow

To bypass serverless request body size limits, all file uploads go directly from the browser to Supabase Storage:

1. Client calls `POST /api/uploads/sign` with `{ purpose, fileName, contentType, sizeBytes, ... }`.
2. Server authenticates the user, enforces RBAC/MIME/size checks, generates a server-controlled `objectKey`, calls `createSignedUploadUrl`, and returns `{ bucket, path, token, signedUrl, uploadToken, contentType }`.
3. Browser uploads directly via `supabase.storage.from(bucket).uploadToSignedUrl(path, token, file, { upsert: false })` using only the public client (`src/lib/directUpload.ts`).
4. Client submits the JSON metadata + HMAC-signed `uploadToken`(s) to `POST /api/resources`, `POST /api/posts`, or `POST /api/posts/[postId]/comments/media`.
5. Server verifies the receipt belongs to the caller (`userId`, `purpose`, expiry) and saves the DB row (rolling back uploaded objects if the DB insert fails).

## Global Theme Model

Theme preference supports three modes: **`light`**, **`dark`**, and **`device`**.

- Persisted in both `localStorage` (`theme`) and a `theme` cookie (`Path=/; Max-Age=31536000; SameSite=Lax`) for SSR consistency.
- `src/app/layout.tsx` reads the cookie server-side and runs a synchronous pre-hydration `<script>` to toggle `.dark` on `<html>` before first paint.
- `src/components/ThemeToggle.tsx` attaches the `prefers-color-scheme: dark` `change` listener only while mode is `device`.
