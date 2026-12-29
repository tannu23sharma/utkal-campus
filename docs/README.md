# Utkal Campus Documentation

Welcome to **Utkal Campus** — a unified **Next.js 16 App Router (TypeScript)** platform for university discussions, official notices, lost & found claims, and shared academic resources.

## Recommended Reading Order

1. **[Getting Started](./getting-started.md)** — Local environment setup, Supabase CLI, env vars, and running CI checks.
2. **[Architecture](./architecture.md)** — App layers, folder structure, direct signed uploads, and global theme model.
3. **[Database & RLS](./database-and-rls.md)** — Canonical SQL files (`schema.sql` / `seed.sql`), cascades, private storage buckets, and orphan cleanup.
4. **[API Reference](./api-reference.md)** — Complete map of current `/api/*` Route Handlers.
5. **[Security & RBAC](./security-and-rbac.md)** — OAuth-only auth, HMAC upload receipts, roles, banned-email checks, and error catalog.
6. **[Design System](./design-system.md)** — Semantic tokens, `Light` / `Dark` / `Device` theme, toast rules, and mobile layout guidelines.
7. **[Deployment](./deployment.md)** — Vercel + Supabase production configuration.

## Core Product Areas

- **Posts (`/posts`)**: Campus discussions and multi-part threads.
- **Notices (`/notices`)**: Official university/department notices.
- **ClaimDesk (`/claimdesk`)**: Campus lost & found claims.
- **Resources (`/resources`)**: Course/year/subject study notes, PYQs, and syllabi.
- **Profile (`/@:username`, `/profile`)**: User profiles, posts, uploads, bookmarks, and activity.
- **Admin (`/admin`)**: Overview, moderation controls, user management, and audit logs.
