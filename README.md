# InboxCopilot (`emailos`)

AI Executive Email Triage & Human-in-the-Loop Execution OS built with Vite, React, TypeScript, Tailwind CSS, and Supabase.

## Monorepo Structure

- `frontend/` — **Teammate 1**: Vite + React + TypeScript executive dashboard (`InboxCopilot`)
- `supabase/` — **Teammate 2**: Postgres schema, RLS & Realtime migration, seed data, demo user script, and Edge Functions (`ingest-email`, `execute-approved-action`)
- `integrations/` — **Teammate 3**: Google Apps Script Gmail + Google Sheets connector, Slack/webhook inspector, live stream simulator, and E2E QA verifier (`e2e-verify.mjs`)

## Quick Start

### 1. Backend Setup (`supabase/`)
1. Run `supabase/migrations/202612120001_initial_schema.sql` and `supabase/seed.sql` in Supabase SQL Editor (or `npx supabase db push`).
2. Seed the One-Click Demo Login account (`demo@inboxcopilot.app` / `DemoPass123!`):
   ```powershell
   $env:SUPABASE_URL="https://your-project-id.supabase.co"
   $env:SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
   node supabase/scripts/seed-demo-user.mjs
   ```
3. Deploy the Edge Functions (`npx supabase functions deploy ingest-email` and `execute-approved-action`) and wire the `public.emails` UPDATE webhook to `execute-approved-action`. See `supabase/README.md` for details.

### 2. Frontend Setup (`frontend/`)
1. Configure `frontend/.env.local` (already gitignored):
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-public-anon-key
   ```
2. Install and run locally:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

## Pitch & Demo Controls

- **One-Click Demo Login**: Authenticates with `demo@inboxcopilot.app` / `DemoPass123!`.
- **Simulate Incoming Batch**: Sends 3 realistic emails (overdue ₹1,45,000 invoice, VIP partner meeting request, newsletter) to `ingest-email` (or injects them locally in Safe-Fail Demo Mode).
- **Safe-Fail Demo Mode**: Header toggle that switches immediately to local mock data (`frontend/src/data/mockEmails.ts`) and in-memory approvals/rejections if venue Wi-Fi drops.

## Deploy Frontend to Vercel

1. Push this monorepo to GitHub (`.env.local` is excluded by `.gitignore`).
2. In Vercel, click **Add New Project** and import your repository.
3. Set **Root Directory** to `frontend` (Framework Preset auto-detects **Vite**).
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Environment Variables**.
5. Click **Deploy**.
