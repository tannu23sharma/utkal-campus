# API Reference

- **Auth (`/api/auth/*`):** `POST /supabase` (Google, GitHub, Microsoft/Azure OAuth), `POST /google` (legacy email/password endpoints return `403 ACCESS_DENIED`)
- **Account (`/api/me/*` & `/api/profile/*`):** `GET /`, `PUT /`, `PUT /media`, `GET /activity`
- **Public Profiles:** `GET /api/profile/by-username/{username}`, `GET /api/profile/{userId}`
- **Posts & Comments (`/api/posts/*`):** `GET /`, `POST /`, `POST /{id}/like`, `GET /{id}/comments`, `POST /{id}/comments`, `POST /comments/{id}/like`, `POST /comments/{id}/bookmark`, `DELETE /comments/{id}`
- **Resources (`/api/resources/*`):** `GET /`, `POST /`, `DELETE /{id}`
