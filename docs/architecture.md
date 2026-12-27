# Architecture

## Overview
Utkal Campus is a unified **Next.js 16.5.3 App Router (TypeScript)** full-stack application using **Drizzle ORM** (`src/db/`) against **Supabase PostgreSQL**, with **Supabase Auth** (OAuth-only: Google, GitHub, Microsoft/Azure) and **Private Supabase Storage**.

## Folder Structure
- `src/app/` — App Router pages (`posts`, `announcements`, `lost-found`, `resources`, `[username]` for `/@:username`) and Route Handlers (`src/app/api/**`)
- `src/proxy.ts` — Request interception, auth session guards, and security headers
- `src/components/` — Modular React UI components (`InlineAuthorRow`, `FormattingToolbar`, `ResourcesVault`, `ResourceCard`, `PostCard`, etc.)
- `src/views/` — Client page views hydrated by App Router routes
- `src/context/` — `ToastContext`
- `src/lib/` — Supabase clients, auth/RBAC helpers, batch data mappers, validation, OG rendering, and error catalog
- `src/utils/` — `compressUpload`, `renderSafeMarkdown`, and route builders
- `supabase/` — Canonical `schema.sql` and `seed.sql`

## Opaque `publicId`
`Post`, `Comment`, and `AcademicResource` generate a 12-character URL-safe `publicId` so public URLs avoid sequential integer enumeration.
