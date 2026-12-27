# Deployment Manual (Unified Next.js App Router + Supabase on Vercel)

> **Architecture Note:** Utkal Campus is a unified **Next.js 16.5.3 App Router (TypeScript)** full-stack application at the repository root (`src/app/**` for UI pages, `src/app/api/**` for Route Handlers, and `src/proxy.ts` for auth guards and security headers), using **Drizzle ORM** (`src/db/`) against **Supabase PostgreSQL**, with **Supabase Auth** (OAuth-only) and **Private Supabase Storage**.

---

## 1. Supabase Setup (PostgreSQL, Auth & Private Storage)

### 1.1 Database Schema & Seed
Run `supabase/schema.sql` followed by `supabase/seed.sql` against your Supabase PostgreSQL database:
```bash
psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/schema.sql
psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/seed.sql
```
- `supabase/schema.sql` creates `auth.uid()`, `auth.role()`, `auth.handle_new_user()` trigger, all tables, indexes, and strict per-operation RLS policies.
- `supabase/seed.sql` seeds 33 Utkal University departments, 48 courses (including `IMCA` and `IMBA`), initial users, and sample posts/resources.

### 1.2 Private Storage Buckets (`public = false`)
Create these **4 private buckets** in Supabase Storage (`public = false`) with `storage.objects` RLS enabled:

| Bucket ID | Public | Max File Size | Allowed MIME Types |
|---|---|---|---|
| `utkal-resources` | `false` | `52428800` (50 MB) | `application/pdf`, `application/msword`, `.docx`, `.ppt`, `.pptx`, `image/png`, `image/jpeg`, `image/webp` |
| `utkal-resource-previews` | `false` | `5242880` (5 MB) | `image/png`, `image/jpeg`, `image/webp` |
| `utkal-media` | `false` | `10485760` (10 MB) | `image/png`, `image/jpeg`, `image/webp`, `video/mp4`, `video/webm` |
| `utkal-avatars` | `false` | `5242880` (5 MB) | `image/png`, `image/jpeg`, `image/webp` |

### 1.3 Supabase Auth URL Configuration
In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL:** `https://<your-vercel-domain>` (e.g., `https://utkal-campus.vercel.app`)
- **Redirect URLs:**
  - `https://<your-vercel-domain>/oauth2/callback`
  - `https://<your-vercel-domain>/**`
- **Google Provider:** Enable Google in **Authentication → Providers → Google** with your Google OAuth Client ID and Client Secret.

---

## 2. Vercel Single-Project Deployment

### 2.1 Project Settings in Vercel Dashboard
- **Root Directory:** `.` (repository root)
- **Framework Preset:** `Next.js`
- **Build Command:** `npm run build`
- **Install Command:** `npm install`

### 2.2 Environment Variables
Set these in **Vercel Project → Settings → Environment Variables** (or `.env.local` for local dev):

| Variable | Required | Description / Example |
|---|---|---|
| `SUPABASE_URL` | Yes | `https://<project-ref>.supabase.co` |
| `SUPABASE_AUTH_URL` | No | `https://<project-ref>.supabase.co/auth/v1` |
| `SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | **Server-only** Supabase `service_role` secret key (used by Route Handlers & private Storage) |
| `SUPABASE_SIGNED_URL_TTL` | No | Signed URL expiry in seconds (default `900`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | `https://<project-ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase anon/publishable key (browser PKCE OAuth) |
| `JWT_SECRET` | Yes | Random >= 32-character secret for app session JWTs |
| `JWT_EXPIRATION` | No | Token lifetime in ms (default `86400000` = 24h) |
| `APP_URL` | Yes | `https://<your-vercel-domain>` (used for canonical OG & share URLs) |
| `GOOGLE_CLIENT_ID` | No | Google OAuth Client ID |
| `GOOGLE_SITE_VERIFICATION` | No | Google Search Console verification token (emits `<meta name="google-site-verification">` only when set) |

---

## 3. Verification & Local Production Start
```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run start
```
- **Health Check:** `GET /api/health` → `200 OK` (`{"status":"ok"}`)
- **Courses Check:** `GET /api/courses` → `200 OK`
