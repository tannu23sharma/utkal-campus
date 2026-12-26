# AGENTS.md — Agent & Developer Operating Manual

This file is the single source of truth for AI agents and developers working on **Utkal Campus**. Every rule outlined below must be strictly adhered to without exception.

---

## 1. Branch Management & Git Workflow

### Production Branch & Release Policy

- **`production` is the deployment branch.**
- AI agents must never check out, commit to, rebase onto, merge into, or push directly to `production` during daily feature development.
- **Production Releases via PR**: Only when the repository owner gives **explicit instruction** to release to production, the agent will verify that all local CI and production-grade build checks pass (see Section 6), open a PR from `develop` targeting `production`, and execute the squash merge (e.g., using `gh pr create` and `gh pr merge --squash`). If any check fails, stop and inform the owner.

### Post-Production Merge & Develop Recreation Workflow

- After a successful PR and squash merge into `production`, GitHub PR pruning deletes the remote `develop` head.
- The agent must immediately perform the following sequence:
  1. Switch to `production`:
     ```bash
     git checkout production
     ```
  2. Pull to update the local `production` branch:
     ```bash
     git pull origin production
     ```
  3. Delete the old local `develop` branch:
     ```bash
     git branch -D develop
     ```
  4. Create and checkout a fresh `develop` branch from the updated `production`:
     ```bash
     git checkout -b develop
     ```
  5. Push the new `develop` branch to origin:
     ```bash
     git push -u origin develop
     ```
  - This guarantees that after every production release, `develop` is re-created cleanly, starting 1:1 in sync with `production`.

### Develop Branch Policy

- **`develop` is the base development branch.**
- **Never make direct commits or edits on `develop`.**
- All development, refactoring, bugfixes, and documentation updates must happen on an isolated feature branch off `develop`.

### Single Active Branch Rule

- **Rule of One:** At any point in time, there must **never be more than 1 active branch off `develop`**.
- Before beginning any task:
  1. Check the existing branch list (`git branch`).
  2. If an active feature/working branch already exists (other than `develop`, `main`, and `production`), **switch to and continue working on that branch**.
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
- **Mandatory Pre-Flight CI Gate**: Before pushing any code, merging into `develop` or `production`, or opening a PR, always execute the full local CI & production-grade build check (Section 6). If any check fails, stop immediately, do not push/merge/open PR, inform the user with actionable leads, and await guidance.
- When and only when the repository owner gives explicit instruction to merge (e.g., via PR or squash merge) and all local CI checks pass:
  1. Squash merge the active branch into `develop`.
  2. Immediately prune (delete) the feature branch locally (and remotely if tracking) so that only `develop` (with new changes) and `production` (untouched) remain.
  3. Verify that the repository is clean and ready for the next task.

---

## 2. System Architecture & Layer Boundaries

Utkal Campus follows a strict **4-tier layered architecture**:

1. **Presentation / UI (`frontend/src/`)**: React 19, Vite 8, Tailwind CSS v4 (`@custom-variant dark`), TipTap, `@solar-icons/react`.
   - Must **NEVER** import database drivers, execute SQL, or access `service_role` keys.
   - All API calls go through `frontend/src/api/axios.js` (`/api/*`) and typed DTOs.
2. **Application / API Layer (`backend/.../controller/`, `service/`)**: Spring Boot 4.2.1 (Java 17), Spring Security, `GlobalExceptionHandler`, `SupabaseStorageService`, `PdfThumbnailService`, `PostMapperService`, `OgImageRenderer`.
3. **Persistence / Repository Layer (`backend/.../repository/`, `entity/`)**: Spring Data JPA + Hibernate (`ddl-auto=validate`).
4. **Database & Storage Layer (`backend/src/main/resources/db/`)**: Supabase PostgreSQL (`utkal_campus`), Supabase Auth, and private Supabase Storage buckets (`public = false`).

---

## 3. Database, RLS & Private Storage Rules

- **Two Canonical SQL Files Only**: Maintain only `schema.sql` and `seed.sql` (no migration scripts, no legacy compatibility shims).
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

- **Zero Comments**: Source files (`.java`, `.js`, `.jsx`, `.ts`, `.tsx`, `.css`) must contain zero comments.
- **Toast Notifications**: Right-aligned, content-sized, borderless, iconless, swipe-to-dismiss, with no close (`×`) button; `Undo` action rendered only for destructive actions; calm non-red styling for errors.
- **Destructive Red Only**: Reserve red strictly for destructive actions (and the soft rose Lost tint on Lost & Found cards).
- **Character Counters**: Hide character counts below `85%` of `maxLength`; show calm neutral/amber counts only near or over the limit.
- **Threads & Media**: Multi-part threads are allowed only on **Posts** (never Announcements or Lost & Found). PDFs open directly in a new browser tab; images open in the in-app lightbox viewer.
- **Responsive Light & Dark Mode**: Every view must support both Light Mode and Dark Mode with zero horizontal overflow at `360–412px`.

---

## 6. Pre-Flight CI Gate

Before committing, pushing, or merging:

```bash
npm --prefix frontend run build
cd backend && ./mvnw test
```

---

## 7. `start.prod` Command

When the user says `start.prod`:

1. Ensure `frontend/vite.config.js` allows the hostname `k9x4m2p7q8v3n6t1w5z8b2d4f6h7j9.kulesika.in` (serving `https://k9x4m2p7q8v3n6t1w5z8b2d4f6h7j9.kulesika.in/`) in `preview.allowedHosts`.
2. Build the frontend (`npm --prefix frontend run build`) and start the frontend production preview on port `6000` (`npm --prefix frontend run preview -- --port 6000 --host`) in the background.
3. Start the backend (`cd backend && ./mvnw spring-boot:run`) in the background.
4. Verify both the frontend (port `6000`) and backend (port `8080`) are up and listening.
