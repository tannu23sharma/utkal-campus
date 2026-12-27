# Security & RBAC

## Ownership & Access Control
- **RBAC:** Centralized in `src/lib/rbac.ts` (`assertCanEditProfile`, `assertCanModerateContent`, `assertCanViewPost`, `assertAdmin`).
- **Proxy Auth Guard:** Enforced in `src/proxy.ts` for protected `/api/**` routes, setting `X-Content-Type-Options: nosniff`.
- **Profile Isolation:** `isOwnProfile` hides Edit Profile, Settings, and Photo/Cover edit controls on other users' profiles; server mutations derive the actor strictly from the verified JWT.
- **Input Sanitization:** `src/lib/validation.ts` enforces newline-inclusive limits (`600` for posts/threads, `1200` for announcements & lost-and-found, `200` for titles), collapses `\n{3,}` to `\n\n`, strips HTML/control chars, and restricts URLs.
- **Privacy:** Email IDs are never returned in public profile responses or rendered on any profile page.
