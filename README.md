# Utkal Campus

A mobile-first campus community platform for Utkal University students: posts, announcements, study resources, and lost & found.

## Stack

- **Full-Stack Framework:** Next.js `16.5.3` (App Router, TypeScript `7.1.2`), React `19.3.1`, Tailwind CSS `4.3.5`
- **UI & Document Helpers:** TipTap, `@solar-icons/react`, `pdf-lib`, `pdfjs-dist`
- **Database, Auth & Storage:** `@supabase/supabase-js` (`2.121.0`) backed by Supabase PostgreSQL (`utkal_campus`), RLS, Supabase Auth PKCE, and private Supabase Storage buckets (`utkal-resources`, `utkal-resource-previews`, `utkal-media`, `utkal-avatars`)

## Quick Start

```bash
# 1. Reset & seed PostgreSQL (utkal_campus) from scratch
psql -h localhost -p 54322 -U postgres -d utkal_campus -v ON_ERROR_STOP=1 -f supabase/schema.sql
psql -h localhost -p 54322 -U postgres -d utkal_campus -v ON_ERROR_STOP=1 -f supabase/seed.sql

# 2. Verify types, lint, tests & production build
npm run typecheck
npm run lint
npm test
npm run build

# 3. Start Next.js production server
npm run start
```

## Architecture & Key Optimizations

- **Request Proxy (`src/proxy.ts`):** Handles `/api/*` authentication guards, HS256 JWT verification, and `X-Content-Type-Options: nosniff` headers.
- **Batch DTO Mapping (`src/lib/postMapper.ts`):** Eliminates N+1 queries across feeds, threads, profiles, and comments using joined author selects and grouped `.in(...)` count/membership queries.
- **Character Limits & Validation (`src/lib/validation.ts`):** Enforces newline-inclusive character limits (`600` for Posts/threads, `1200` for Announcements & Lost & Found, `200` for titles) with `\n{3,}` → `\n\n` collapsing.
- **OG Image System (`src/app/api/og/**`, `src/lib/ogRenderer.tsx`):** Borderless templates (`default.png`, `profile/[handle]`, `post/[idOrPublicId]`) with in-memory caching for `default.png` and strict `PostVisibility.GLOBAL` fallback.
- **Private Supabase Storage & Inline PDFs (`src/lib/storage.ts`, `src/app/api/resources/[idOrPublicId]/file/route.ts`):** Private buckets served via short-lived signed URLs or authenticated inline streaming (`Content-Disposition: inline`, `X-Content-Type-Options: nosniff`).
- **Safe Error Catalog (`src/lib/errors.ts`):** Maps all errors strictly to `AUTH_INVALID`, `AUTH_REQUIRED`, `ACCESS_DENIED`, `NOT_FOUND`, `VALIDATION_FAILED`, `CONFLICT`, `RATE_LIMITED`, or `UNKNOWN`.

## Documentation

| Looking for... | Open |
|---|---|
| Folder structure, routing & `publicId` | [docs/architecture.md](docs/architecture.md) |
| UI aesthetic, Solar Icons & mobile rules | [docs/design-system.md](docs/design-system.md) |
| Schema, indexes & RLS policies | [docs/database-and-rls.md](docs/database-and-rls.md) |
| RBAC, sanitization & privacy rules | [docs/security-and-rbac.md](docs/security-and-rbac.md) |
| Backend endpoints & payloads | [docs/api-reference.md](docs/api-reference.md) |
| Environment setup & deployment | [docs/deployment.md](docs/deployment.md) |
