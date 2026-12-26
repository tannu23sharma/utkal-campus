# Utkal Campus

A mobile-first campus community platform for Utkal University students: posts, announcements, study resources, and lost & found.

## Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4, TipTap, `@solar-icons/react`, `pdf-lib`, `pdfjs-dist`
- **Backend:** Spring Boot 4.2.1 (Java 17), Spring Data JPA, Spring Security (JWT + Supabase Auth PKCE), PDFBox
- **Database & Storage:** Supabase PostgreSQL (`utkal_campus`) with HikariCP pooling, RLS, and private Supabase Storage buckets (`utkal-resources`, `utkal-resource-previews`, `utkal-media`, `utkal-avatars`)

## Quick Start

```bash
# 1. Reset & seed PostgreSQL (utkal_campus) from scratch
psql -h localhost -p 54322 -U postgres -d utkal_campus -v ON_ERROR_STOP=1 -f backend/src/main/resources/db/schema.sql
psql -h localhost -p 54322 -U postgres -d utkal_campus -v ON_ERROR_STOP=1 -f backend/src/main/resources/db/seed.sql

# 2. Build frontend (with route-level code-splitting)
npm --prefix frontend run build

# 3. Start frontend production preview on port 6000
npm --prefix frontend run preview -- --port 6000 --host

# 4. Run backend tests & start API server on port 8080
cd backend && ./mvnw test
cd backend && ./mvnw spring-boot:run
```

## Architecture & Key Optimizations

### Backend (`backend/src/main/java/com/utkalcampus/backend/`)
- **Batch DTO Mapping (`service/PostMapperService.java`):** Eliminates N+1 queries across feeds, threads, profiles, and comments using `JOIN FETCH` author queries and grouped `IN` count/membership queries (`PostLikeRepository`, `CommentRepository`, `CommentLikeRepository`, `CommentBookmarkRepository`, `PostRepository`).
- **Database Schema & Indexes (`entity/Post.java`):**
  - Opaque 12-char `publicId` on posts and comments, plus `thread_id`, `parent_post_id`, and `thread_position` for X/Twitter-style threads.
  - Composite indexes: `idx_posts_visibility_category`, `idx_posts_created_at`, `idx_posts_thread_id`, `idx_posts_author_created`.
- **Character Limits & Validation (`controller/PostController.java`):**
  - Newline-inclusive character limits (`600` for Posts/threads, `1200` for Announcements & Lost & Found, `200` for titles) with `3+` consecutive newline collapsing (`\n{3,}` → `\n\n`).
  - Thread endpoints: `POST /api/posts/thread` and `GET /api/posts/{postId}/thread` (supporting both numeric `id` and opaque `publicId`).
- **OG Image System (`controller/OgController.java`, `service/OgImageRenderer.java`):**
  - Consolidated to 3 borderless, minimalist templates (`default.png`, `profile/<handle>.png`, `post/<idOrPublicId>.png`) with in-memory caching for `default.png` and strict `PostVisibility.GLOBAL` fallback.
- **Private Supabase Storage & Inline PDFs (`service/SupabaseStorageService.java`, `controller/ResourceController.java`):**
  - Resources (`resources/<courseSlug>/<yearSlug>/<subjectSlug>/<publicId><ext>`) and page-1 PDF previews (`...-page1.png`) are stored in private (`public = false`) Supabase Storage buckets and served via short-lived signed URLs (`/storage/v1/object/sign/...`) or authenticated inline streaming (`GET /api/resources/{idOrPublicId}/file` with `Content-Disposition: inline` and `X-Content-Type-Options: nosniff`).
- **Safe Error Handling (`exception/GlobalExceptionHandler.java`):**
  - Maps all auth, validation, multipart, and unhandled errors to a unified safe catalog (`AUTH_INVALID`, `AUTH_REQUIRED`, `ACCESS_DENIED`, `NOT_FOUND`, `VALIDATION_FAILED`, `CONFLICT`, `RATE_LIMITED`, `UNKNOWN`) with `server.error.include-*` disabled.

### Frontend (`frontend/src/`)
- **Hierarchical URL Routing (`App.jsx`, `pages/Home.jsx`, `components/ResourcesVault.jsx`, `utils/routes.js`):**
  - Clean pathname tabs (`/posts`, `/announcements`, `/resources`, `/lost-found`, `/@:username`) and refresh-safe nested resource routes (`/resources/:courseSlug/:yearSlug/:subjectSlug/:resourceId`).
- **Silent Pre-Upload Compression (`utils/compressUpload.js`):**
  - Skips compression for images `< 100 KB`, PDFs `< 5 MB`, and already-compact formats (`.doc`, `.docx`, `.ppt`, `.pptx`, `image/gif`, `image/svg+xml`). Compresses larger eligible images/PDFs silently in the background before upload with an 8s timeout fallback.
- **Media Separation (`components/ResourceCard.jsx`):**
  - PDFs open directly in a new browser tab (`target="_blank" rel="noopener noreferrer"`); images open in the in-app lightbox viewer.
- **Shared Modules:**
  - `context/ToastContext.jsx`: Right-aligned, content-sized, borderless, iconless swipe-to-dismiss Toast notifications (`Undo` action only on destructive toasts; calm non-red styling for errors).
  - `components/InlineAuthorRow.jsx`: `Display Name · @username · 1d` inline truncation for feed cards and comments.
  - `components/FormattingToolbar.jsx`: Shared Bold/Italic/Underline, Solar list icons, media upload, `+ Add to thread`, and near-limit (`>= 85%`) circular character counter.
  - `utils/renderSafeMarkdown.jsx` & `index.css`: Inter + JetBrains Mono typography, `line-height: 1.5`, distinct `\n\n` paragraph spacing, `3+` newline collapsing, and Light/Dark Mode CSS tokens (`@custom-variant dark`).
- **Unified Detail View (`pages/PostDetail.jsx`):** Serves both `/posts/:postId` and `/announcements/:id` with stacked `@username` headers, full-width bodies, connected X/Threads.net-style thread segments, and per-segment comments/replies.

## Documentation

| Looking for... | Open |
|---|---|
| Folder structure, routing & `publicId` | [docs/architecture.md](docs/architecture.md) |
| UI aesthetic, Solar Icons & mobile rules | [docs/design-system.md](docs/design-system.md) |
| Schema, indexes & RLS policies | [docs/database-and-rls.md](docs/database-and-rls.md) |
| RBAC, sanitization & privacy rules | [docs/security-and-rbac.md](docs/security-and-rbac.md) |
| Backend endpoints & payloads | [docs/api-reference.md](docs/api-reference.md) |
| Environment setup & deployment | [docs/deployment.md](docs/deployment.md) |
