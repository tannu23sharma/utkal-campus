# AGENTS.md — Agent & Developer Operating Manual

This file is the single source of truth for AI agents and developers working on **Utkal Campus**. Every rule outlined below must be strictly adhered to without exception.

---

## 0. Mandatory Pre-Coding Setup & Post-Change Runtime Rule

Before writing, editing, or refactoring any code, **ALWAYS** complete every check below in order:

### 0.1 Pre-Coding Git Sync (Always Pull First)

1. Fetch and prune all remote refs from origin:
   ```bash
   git fetch origin --prune
   ```
2. Pull the latest changes (`--ff-only`) for `main`, `develop`, and all other local/remote-tracked branches so no branch is stale before starting work:
   - Fast-forward `main` and `develop` (and any other remote-tracked branches without uncommitted changes), while strictly obeying Section 1 rules (never commit, rebase, or merge into `main` or `develop` directly during daily feature development).
   - If currently on an active feature branch with local uncommitted work, fetch origin and pull/fast-forward unaffected branches (or `git fetch origin && git merge --ff-only` / update refs safely) before checking out or continuing on the single active feature branch off `develop`.

### 0.2 Pre-Coding Environment, Toolchain & Local Supabase Setup

Always verify the local environment before coding:

1. **Node.js & npm Check**:
   - Verify Node.js (`>= 22.0.0`, `26.15.1` LTS recommended) and `npm` are installed (`node -v && npm -v`).
   - If Node.js is missing or unsupported, install it before proceeding.
2. **Package Installation**:
   - Ensure dependencies are installed and up to date (`npm install`), and install any newly required packages via `npm` when changes depend on them.
3. **Local Supabase Only & Supabase CLI Check**:
   - Always use **local Supabase** via the **Supabase CLI** for development, database work, auth, and storage — never point local development at a remote/production Supabase project.
   - Check if the Supabase CLI is installed (`supabase --version`). If missing, install the Supabase CLI before proceeding.
4. **Instant Local Supabase DB & Storage Sync (Zero Migration Files)**:
   - Ensure the local Supabase stack is running (`supabase status` or `supabase start`).
   - **Never create migration files** (`supabase/migrations/*` is strictly forbidden). Maintain only `supabase/schema.sql` and `supabase/seed.sql`.
   - Whenever database schema, functions, RLS policies, buckets, or seed changes are needed, update `supabase/schema.sql` and/or `supabase/seed.sql` and **instantly apply them to the local DB** (`supabase db reset` or `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/schema.sql -f supabase/seed.sql`).
5. **Environment Configuration (`.env.example` -> `.env.local`)**:
   - Inspect `.env.example` and ensure `.env.local` exists with all required variables populated from `.env.example` defaults and live `supabase status` output (`APP_ENV`, `APP_URL`, `SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL`, `JWT_SECRET`, etc.).
   - Whenever code changes add, rename, or alter environment variables, update both `.env.example` and `.env.local` automatically (never commit real secrets or `.env.local`).

### 0.3 Post-Change Background Execution & Live URL Handoff

After making code changes (and passing checks):

1. Ensure the local Supabase backend (`supabase start`) is running and healthy.
2. Start (or restart) the unified Next.js application (which serves **both** the frontend UI and the backend `/api/*` Route Handlers) in the **background** (`npm run dev` for development or `npm run build && npm run start` for production verification).
3. Verify the running server responds cleanly (e.g., `GET /api/health` returns `200 OK`) and **always report the live URL(s)** directly to the user (e.g., `http://localhost:3000` / configured `APP_URL`, and local Supabase Studio URL when active).

---

## 1. Branch Management & Git Workflow

### Main (Production) Branch & Release Policy

- **`main` is the production deployment branch.**
- AI agents must never check out, commit to, rebase onto, merge into, or push directly to `main` during daily feature development.
- **Production Releases via PR**: Only when the repository owner gives **explicit instruction** to release to production, the agent will verify that all local CI and production-grade build checks pass (see Section 6), open a PR from `develop` targeting `main`, and execute the squash merge (e.g., using `gh pr create` and `gh pr merge --squash`). If any check fails, stop and inform the owner.

### Post-Release Merge & Develop Recreation Workflow

- After a successful PR and squash merge into `main`, GitHub PR pruning deletes the remote `develop` head.
- The agent must immediately perform the following sequence:
  1. Switch to `main`:
     ```bash
     git checkout main
     ```
  2. Pull to update the local `main` branch:
     ```bash
     git pull origin main
     ```
  3. Delete the old local `develop` branch:
     ```bash
     git branch -D develop
     ```
  4. Create and checkout a fresh `develop` branch from the updated `main`:
     ```bash
     git checkout -b develop
     ```
  5. Push the new `develop` branch to origin:
     ```bash
     git push -u origin develop
     ```
  - This guarantees that after every production release, `develop` is re-created cleanly, starting 1:1 in sync with `main`.

### Develop Branch Policy

- **`develop` is the base development branch.**
- **Never make direct commits or edits on `develop`.**
- All development, refactoring, bugfixes, and documentation updates must happen on an isolated feature branch off `develop`.

### Single Active Branch Rule

- **Rule of One:** At any point in time, there must **never be more than 1 active branch off `develop`**.
- Before beginning any task:
  1. Check the existing branch list (`git branch`).
  2. If an active feature/working branch already exists (other than `develop` and `main`), **switch to and continue working on that branch**.
  3. If no working branch exists, create a new branch from `develop`:
     ```bash
     git checkout develop
     git checkout -b <type>/<short-description>
     ```
     _(e.g., `feat/lost-found-cards`, `fix/oauth-provisioning`, `docs/update-agents-md`)_

### Commit & Merge Authorization Workflow

- Keep working on the active feature branch.
- **Do NOT commit or push changes unless explicitly instructed by the repository owner.**
- **Do NOT merge into `develop` until explicitly instructed by the repository owner.**
- **Mandatory Ultra-Strict Pre-Push CI Gate**: Before **every** `git push`, commit, merge into `develop` or `main`, or PR, always execute the full strict CI gate (`npm run ci`, Section 6). **Push ONLY when every check is 100% green (0 errors, 0 warnings).** If any check fails, **STOP immediately, NEVER push/merge/open PR, fix all errors first**, and re-run `npm run ci` until completely green.
- When and only when the repository owner gives explicit instruction to merge (e.g., via PR or squash merge) and all local CI checks pass:
  1. Squash merge the active branch into `develop`.
  2. Immediately prune (delete) the feature branch locally (and remotely if tracking) so that only `develop` (with new changes) and `main` (untouched) remain.
  3. Verify that the repository is clean and ready for the next task.

---

## 2. System Architecture & Layer Boundaries

Utkal Campus is a unified **Next.js 16.5.3 App Router (TypeScript)** full-stack application:

1. **Presentation / UI (`src/app/`, `src/components/`, `src/views/`)**: React 19.3.1, Tailwind CSS 4.3.5 (`@custom-variant dark`), TipTap, `@solar-icons/react`.
   - Client components must **NEVER** import server-only database/service modules or access `SUPABASE_SERVICE_ROLE_KEY`.
   - All client API calls go through `src/lib/apiClient.ts` (`/api/*`) and typed DTOs.
2. **Request Interception (`src/proxy.ts`)**: Handles API authentication guards, JWT verification, and security headers (`X-Content-Type-Options: nosniff`).
3. **Application / API Layer (`src/app/api/**`, `src/lib/`)**: Next.js Route Handlers, `src/lib/auth.ts`, `src/lib/rbac.ts`, `src/lib/postMapper.ts`, `src/lib/storage.ts`, `src/lib/ogRenderer.tsx`, `src/lib/errors.ts`. Authentication is **OAuth-only** (Google, GitHub, Microsoft/Azure via the unified `/login` screen).
4. **Database & Storage Layer (`src/db/`, `supabase/`)**: All relational database reads and writes run through **Drizzle ORM** (`src/db/schema.ts`, `src/db/index.ts`, `drizzle.config.ts`) against local Supabase PostgreSQL (`utkal_campus`). Supabase SDK is retained strictly for **Supabase Auth** and **private Storage buckets** (`public = false`).

---

## 3. Database, RLS & Private Storage Rules

- **Two Canonical SQL Files Only & Instant Local Apply**: Maintain only `supabase/schema.sql` and `supabase/seed.sql`. **NEVER create migration files** (`supabase/migrations/*` is strictly banned and blocked by CI). Whenever schema, RLS, storage, or seed updates are needed, edit `supabase/schema.sql` and/or `supabase/seed.sql` and **immediately apply them to the local Supabase PostgreSQL DB** (`supabase db reset` or `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/schema.sql -f supabase/seed.sql`).
- **RLS Everywhere**: Enable Row Level Security on every table in `public`, revoke broad defaults from `anon`/`authenticated`, and write explicit per-operation (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) policies using `(select auth.uid())`.
- **Private Storage Buckets Only**: `utkal-resources`, `utkal-resource-previews`, `utkal-media`, and `utkal-avatars` must remain `public = false` with per-bucket `storage.objects` policies. Serve files via short-lived signed URLs or authenticated inline streaming (`Content-Disposition: inline`, `X-Content-Type-Options: nosniff`).
- **Academic Taxonomy**: `departments` and `courses` (with `short_name`) are closed allowlists. User `department_id` is always auto-derived on the server from `course_id`, and new OAuth users start with `course_id = NULL`, `department_id = NULL`.

---

## 4. Security, Error Handling & Privacy

- **Fail-Closed Auth & RBAC**: All mutations and `/api/me/**` endpoints require verified authentication. Bookmarks and user activity are strictly owner-only.
- **Opaque Identifiers & Zero PII**: External routes and share URLs (`/posts/:publicId`, `/announcements/:publicId`, `/resources/:courseSlug/:yearSlug/:subjectSlug/:publicId`, `/lost-found/:publicId`) use opaque `publicId`s. Never expose user emails or internal sequential IDs in public DTOs or OG images.
- **Unified Safe Error Catalog**: Never expose raw exceptions, SQL/constraint details, or stack traces in API responses, React Error Boundaries, or Toasts. Map failures strictly to `AUTH_INVALID`, `AUTH_REQUIRED`, `ACCESS_DENIED`, `NOT_FOUND`, `VALIDATION_FAILED`, `CONFLICT`, `RATE_LIMITED`, `NETWORK_OFFLINE`, or `UNKNOWN`.

---

## 5. UI & Code Hygiene Rules

- **Zero Comments**: Source files (`.js`, `.jsx`, `.ts`, `.tsx`, `.css`) must contain zero comments.
- **Toast Notifications**: Right-aligned, content-sized, borderless, iconless, swipe-to-dismiss, with no close (`×`) button; `Undo` action rendered only for destructive actions; calm non-red styling for errors.
- **Destructive Red Only**: Reserve red strictly for destructive actions (and the soft rose Lost tint on Lost & Found cards).
- **Character Counters**: Hide character counts below `85%` of `maxLength`; show calm neutral/amber counts only near or over the limit.
- **Threads & Media**: Multi-part threads are allowed only on **Posts** (never Announcements or Lost & Found). PDFs open directly in a new browser tab; images open in the in-app lightbox viewer.
- **Responsive Light & Dark Mode**: Every view must support both Light Mode and Dark Mode with zero horizontal overflow at `360–412px`.

---

## 6. Ultra-Strict Pre-Push CI Gate

Before committing, pushing to any remote branch, merging, or opening a PR, run the full strict CI gate (`npm run ci`) and verify **all** checks pass with **zero errors and zero warnings**:

```bash
npm run ci
```

`npm run ci` strictly enforces all of the following locally via `.githooks/pre-push` (GitHub Actions `.github/workflows/ci.yml` runs **only** on `develop` and `main`, never on feature/fix/docs/chore branches):

1. **Zero Prohibited JS Files**: Fails if any `.js`, `.jsx`, `.mjs`, or `.cjs` file exists outside `node_modules/`, `.next/`, and `.git/`.
2. **Canonical DB & Clean Repo Check**: Fails if `supabase/migrations/`, `backend/`, `frontend/`, `middleware.ts`, `src/middleware.ts`, or tracked `.env*` secrets exist, or if `supabase/schema.sql` / `supabase/seed.sql` are missing.
3. **Zero Comments & Zero `any` Policy**: Fails if any comments or disallowed `any` types exist in TypeScript/TSX/CSS source files.
4. **Strict TypeScript (`npm run typecheck`)**: `tsc --noEmit` with `strict`, `allowJs: false`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noImplicitOverride`, and `forceConsistentCasingInFileNames`.
5. **Strict ESLint (`npm run lint`)**: ESLint with `react-hooks/rules-of-hooks: error`, `react-hooks/exhaustive-deps: error`, strict JS/TS rules, and `--max-warnings=0`.
6. **Full Test Suite (`npm test`)**: All unit and route integration tests pass (`0` failed, `0` skipped).
7. **Production Build (`npm run build`)**: Clean Next.js production bundle compilation.

**Rule:** Never bypass `--no-verify` or push when any check fails or emits a warning. Fix every error first, re-run `npm run ci`, and push **only when 100% green**.

---

## 7. `start.prod` Command

When the user says `start.prod`:

1. Build the Next.js production bundle (`npm run build`).
2. Start the Next.js production server (`npm run start`) in the background (serving `https://k9x4m2p7q8v3n6t1w5z8b2d4f6h7j9.kulesika.in/`).
3. Verify the server is up and `/api/health` responds `200 OK`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
