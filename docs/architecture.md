# Architecture

## Overview
Utkal is a monorepo with a **React + Vite + Tailwind CSS** frontend (`frontend/`) and a **Spring Boot + PostgreSQL** backend (`backend/`).

## Grouped Routing
- **Auth:** `/auth/login`, `/auth/register`
- **Feeds & Creation:** `/posts/new`, `/announcements/new`, `/resources/new`, `/lost-found/new`, `/posts/:postId`
- **Profiles:** `/@:username` (immutable auto-assigned username)
- **Account (`/me/*`):** `/me/profile/edit`, `/me/settings`

## Opaque `publicId`
`Post` and `Comment` generate a 12-character URL-safe `publicId` via `@PrePersist` so public URLs avoid sequential integer enumeration.
