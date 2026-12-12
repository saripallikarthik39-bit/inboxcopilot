# InboxCopilot Backend (Teammate 2 — Supabase)

Complete Supabase backend matching `frontend/src/types/email.ts`:

- `migrations/202612120001_initial_schema.sql`: Creates `public.emails` and `public.action_logs`, enables Realtime on `public.emails`, and configures RLS policies for authenticated users.
- `seed.sql`: Seeds 5 realistic executive triage emails if `public.emails` is empty.
- `functions/ingest-email/index.ts`: AI email triage endpoint (`Gemini 2.5 Flash` -> `OpenAI gpt-4o-mini` -> deterministic smart fallback) that inserts triaged rows into `public.emails`.
- `functions/execute-approved-action/index.ts`: Database Webhook handler triggered when `public.emails.status` updates to `approved`; executes Slack, Google Sheets, and Gmail Draft webhooks (or logs simulated actions) into `public.action_logs`.
- `scripts/seed-demo-user.mjs`: Idempotently creates `demo@inboxcopilot.app` / `DemoPass123!` in Supabase Auth for One-Click Demo Login.

## Setup Steps

### 1. Apply Schema & Seed Data
Run via Supabase CLI:
```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```
Or paste `supabase/migrations/202612120001_initial_schema.sql` and `supabase/seed.sql` into **Supabase Dashboard → SQL Editor** and run them.

### 2. Create the One-Click Demo User
```powershell
$env:SUPABASE_URL="https://your-project-id.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
node supabase/scripts/seed-demo-user.mjs
```

### 3. Deploy Edge Functions & Secrets
```bash
npx supabase secrets set GEMINI_API_KEY="your-gemini-key"
# Optional downstream webhooks:
# npx supabase secrets set SLACK_WEBHOOK_URL="..." GOOGLE_SHEETS_WEBHOOK_URL="..." GMAIL_DRAFT_WEBHOOK_URL="..."

npx supabase functions deploy ingest-email
npx supabase functions deploy execute-approved-action
```
*(If neither `GEMINI_API_KEY` nor `OPENAI_API_KEY` is set, `ingest-email` automatically uses its deterministic classifier fallback so stage demos never fail.)*

### 4. Wire the Database Webhook (Approval -> Execution)
In **Supabase Dashboard → Database → Webhooks → Create a new hook**:
- **Name**: `execute-approved-email`
- **Table**: `public.emails`
- **Events**: `Update`
- **Type**: `Supabase Edge Functions`
- **Edge Function**: `execute-approved-action`
