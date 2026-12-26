# Deployment Manual (Vercel Frontend + Spring Boot Backend + Supabase)

> **Platform Note:** Vercel natively hosts the **React 19 + Vite 8** frontend and routes `/api/*` via `vercel.json` rewrites. Vercel does **not** have a native Java 17 / Spring Boot JVM runtime—deploy the Spring Boot backend (`backend/`) to a container/JVM host (e.g., **Railway**, **Render**, **Fly.io**, **Google Cloud Run**, or a **VPS**) and point Vercel's `/api/*` rewrite to that backend URL.

---

## 1. Supabase Setup (PostgreSQL, Auth & Private Storage)

### 1.1 Database Schema & Seed
Run `schema.sql` followed by `seed.sql` against your Supabase PostgreSQL database:
```bash
psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f backend/src/main/resources/db/schema.sql
psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f backend/src/main/resources/db/seed.sql
```
- `schema.sql` creates `auth.uid()`, `auth.role()`, `auth.handle_new_user()` trigger, all tables, indexes, and strict per-operation RLS policies.
- `seed.sql` seeds 33 Utkal University departments, 48 courses (including `IMCA` and `IMBA`), initial users, and sample posts/resources.

### 1.2 Private Storage Buckets (`public = false`)
Create these **4 private buckets** in Supabase Storage (`public = false`) with `storage.objects` RLS enabled:

| Bucket ID | Public | Max File Size | Allowed MIME Types |
|---|---|---|---|
| `utkal-resources` | `false` | `52428800` (50 MB) | `application/pdf`, `application/msword`, `.docx`, `.ppt`, `.pptx`, `image/png`, `image/jpeg`, `image/webp` |
| `utkal-resource-previews` | `false` | `5242880` (5 MB) | `image/png`, `image/jpeg`, `image/webp` |
| `utkal-media` | `false` | `10485760` (10 MB) | `image/png`, `image/jpeg`, `image/webp` |
| `utkal-avatars` | `false` | `5242880` (5 MB) | `image/png`, `image/jpeg`, `image/webp` |

### 1.3 Supabase Auth URL Configuration
In **Supabase Dashboard → Authentication → URL Configuration**:
- **Site URL:** `https://<your-vercel-domain>` (e.g., `https://utkal-campus.vercel.app`)
- **Redirect URLs:**
  - `https://<your-vercel-domain>/oauth2/callback`
  - `https://<your-vercel-domain>/**`
- **Google Provider:** Enable Google in **Authentication → Providers → Google** with your Google OAuth Client ID and Client Secret.

### 1.4 Google Cloud Console OAuth Settings
In **Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client**:
- **Authorized JavaScript origins:** `https://<your-vercel-domain>`
- **Authorized redirect URIs:** `https://<project-ref>.supabase.co/auth/v1/callback`

---

## 2. Vercel Frontend Configuration (`frontend/`)

### 2.1 Project Settings in Vercel Dashboard
- **Root Directory:** `frontend`
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Install Command:** `npm install`

### 2.2 `frontend/vercel.json` (SPA Fallback + API & Storage Rewrites)
Create `frontend/vercel.json` before deploying so refreshes on nested routes (`/resources/imca/2025-26/dbms`, `/posts/<publicId>`, `/@username`) never 404, and `/api/*` proxies to your Spring Boot host:
```json
{
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": "https://<your-backend-host>/api/:path*"
    },
    {
      "source": "/storage/v1/:path*",
      "destination": "https://<project-ref>.supabase.co/storage/v1/:path*"
    },
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```
> **Note:** On Vercel, `/api/*` rewrite forwards requests to your backend origin. Keep `VITE_API_BASE_URL` unset (uses relative `/api` so cookies/CORS/origin stay same-site).

### 2.3 Vercel Frontend Environment Variables
Set these in **Vercel Project → Settings → Environment Variables** (never put `service_role` or DB passwords in Vercel frontend env vars):

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `<your-supabase-anon-or-publishable-key>` |

---

## 3. Spring Boot Backend Configuration (`backend/`)

### 3.1 Build & Run Command
```bash
cd backend && ./mvnw clean package -DskipTests
java -jar target/backend-0.0.1-SNAPSHOT.jar
```
- **Health Check:** `GET /api/courses` → `200 OK`
- **Port:** `8080` (or set `SERVER_PORT` / `PORT` on your host)

### 3.2 Backend Environment Variables

| Variable | Required | Description / Example |
|---|---|---|
| `DB_URL` | Yes | `jdbc:postgresql://<supabase-db-host>:5432/postgres?sslmode=require` (or `:6543` pooler) |
| `DB_USERNAME` | Yes | `postgres.<project-ref>` (or `postgres`) |
| `DB_PASSWORD` | Yes | Your Supabase PostgreSQL password |
| `SUPABASE_URL` | Yes | `https://<project-ref>.supabase.co` |
| `SUPABASE_AUTH_URL` | Yes | `https://<project-ref>.supabase.co/auth/v1` |
| `SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase anon/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | **Backend-only** Supabase `service_role` secret key (used for private Storage upload/sign/download) |
| `SUPABASE_SIGNED_URL_TTL` | No | Signed URL expiry in seconds (default `900`) |
| `JWT_SECRET` | Yes | Random >= 32-character secret for app session JWTs |
| `JWT_EXPIRATION` | No | Token lifetime in ms (default `86400000` = 24h) |
| `FRONTEND_URL` | Yes | `https://<your-vercel-domain>` (used for CORS & OG links) |
| `GOOGLE_CLIENT_ID` | Yes | Google OAuth Client ID |
| `GOOGLE_CLIENT_SECRET` | Yes | Google OAuth Client Secret |
| `GOOGLE_REDIRECT_URI` | No | `https://<your-vercel-domain>/login/oauth2/code/google` |

---

## 4. Local Production Preview (`start.prod`)
For local production preview on port `6000` + backend on `8080`:
```bash
npm --prefix frontend run build
npm --prefix frontend run preview -- --port 6000 --host
cd backend && ./mvnw spring-boot:run
```
