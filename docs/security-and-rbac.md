# Security & RBAC

## Authentication

- **OAuth-only** via Supabase Auth (**Google**, **GitHub**, **Microsoft/Azure**). Legacy email/password login, registration, and confirmation routes have been removed.
- OAuth callback (`src/views/OAuthCallback.tsx`) executes `exchangeCodeForSession(code)` once, sends the access token to `POST /api/auth/supabase`, stores the app JWT session, and signs out of the temporary local Supabase session.
- **Banned Email Check:** `isEmailBanned()` blocks banned emails from signing in or using authenticated endpoints.
- **Idempotent Provisioning:** First-time OAuth sign-in creates the `users` and `user_identities` rows using `onConflictDoNothing()`.

## Authorization & RBAC

- **Fail-closed:** Every mutation and `/api/me/**` endpoint requires a verified app JWT.
- **Roles:** `STUDENT` / `USER`, `MODERATOR`, `ADMIN` enforced server-side (`src/lib/rbac.ts`, `src/lib/admin.ts`).
- **Opaque Public IDs:** External routes and share URLs use opaque `publicId`s; internal sequential IDs and user emails are never exposed in public DTOs or OG images.

## Upload Security

- Direct browser uploads use short-lived Supabase signed upload URLs (`createSignedUploadUrl` with `upsert: false`).
- Every signed ticket returns an HMAC-SHA256 `uploadToken` receipt bound to `{ userId, bucket, path, purpose, contentType, sizeBytes, originalName, exp }`.
- Finalize endpoints verify the receipt signature, expiry, `userId`, and `purpose` before saving to Postgres, preventing path spoofing or cross-user overwrites.

## Input Sanitization & Safe Errors

- `src/lib/validation.ts` enforces newline-inclusive limits (`600` for posts/threads, `1200` for notices & claimdesk, `200` for titles), collapses `\n{3,}` to `\n\n`, strips HTML/control chars, and restricts URLs.
- Raw exceptions, SQL errors, and stack traces are never returned to clients. Errors map strictly to:
  `AUTH_INVALID`, `AUTH_REQUIRED`, `ACCESS_DENIED`, `NOT_FOUND`, `VALIDATION_FAILED`, `CONFLICT`, `RATE_LIMITED`, `NETWORK_OFFLINE`, `UNKNOWN`.
