# Getting Started (Local Development)

## Prerequisites

- **Node.js** `>= 22.0.0`
- **npm**
- **Supabase CLI** (`supabase --version`)

Local development always runs against **local Supabase** — never point `.env.local` at a remote/production project.

## 1. Install Dependencies

```bash
npm install
```

## 2. Start Local Supabase

```bash
supabase start
supabase status
```

Apply the canonical schema and seed files directly (migration files in `supabase/migrations/` are not used):

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/schema.sql -f supabase/seed.sql
```

## 3. Configure `.env.local`

Copy `.env.example` to `.env.local` and populate values from `supabase status`:

- `APP_URL` — canonical app origin (required; no hardcoded `localhost` fallback)
- `DATABASE_URL` — local Postgres connection string (required; no hardcoded `localhost` fallback)
- `SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY`
- `JWT_SECRET`

Never commit `.env.local` or real secrets.

## 4. Run the App

```bash
npm run dev
```

Verify health:

```bash
curl http://127.0.0.1:3000/api/health
```

## 5. Run Quality Checks

Before committing or pushing, run the full strict CI gate:

```bash
npm run ci
```

This runs repository hygiene (zero comments, no prohibited JS files), `npm run typecheck`, `npm run lint` (`--max-warnings=0`), `npm test`, and `npm run build`.
