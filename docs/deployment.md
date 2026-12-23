# Deployment

## Local Development
1. Copy `.env.example` to `.env` and set `DATABASE_URL`, `AUTH_SECRET`, and `S3_*` variables.
2. Start PostgreSQL (`localhost:54322/utkal_campus`).
3. Build & run backend: `npm run backend:build && npm run backend:dev`
4. Build & serve frontend: `npm run build && npm --prefix frontend run preview -- --port 6000 --host`
5. Seed sample data: `./seed.sh`
