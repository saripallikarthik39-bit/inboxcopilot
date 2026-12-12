# InboxCopilot Integrations & QA (Teammate 3)

Connects real Gmail, Google Sheets, Slack, and provides pre-pitch end-to-end verification and live streaming utilities.

## Components

1. **Google Apps Script Connector** ([google-apps-script/Code.gs](google-apps-script/Code.gs))
   - **Gmail Ingestion (`pollUnreadGmailToInboxCopilot`)**: Polls unread inbox threads every minute, tags processed threads with `InboxCopilot/Triaged`, and sends `{ sender, subject, body }` to Teammate 2's `ingest-email` Edge Function.
   - **Google Sheets & Gmail Draft Webhook (`doPost`)**: Receives `execute-approved-action` payloads to append approved billing/triage rows to the `Triaged_Action_Log` sheet and create real Gmail drafts (`GmailApp.createDraft`).
2. **E2E Pipeline Verification** ([scripts/e2e-verify.mjs](scripts/e2e-verify.mjs))
   - Tests Demo Login -> `ingest-email` -> Human Approval (`PATCH /emails`) -> `action_logs` execution audit.
3. **Live Gmail Stream Simulator** ([scripts/simulate-gmail-stream.mjs](scripts/simulate-gmail-stream.mjs))
   - Sends 3 sample emails 2 seconds apart into `ingest-email` so the dashboard updates via Realtime row by row.
4. **Local Webhook Inspector** ([scripts/mock-webhook-server.mjs](scripts/mock-webhook-server.mjs))
   - Local HTTP server on port `4050` for inspecting Slack / Sheets / Gmail webhook payloads during local tests.

## Quick Setup

### A. Real Gmail + Google Sheets (Google Apps Script)
1. Open Google Sheets → **Extensions → Apps Script** and paste [google-apps-script/Code.gs](google-apps-script/Code.gs).
2. In **Project Settings → Script Properties**, add:
   - `INGEST_URL`: `https://<your-project-id>.supabase.co/functions/v1/ingest-email`
   - `SUPABASE_ANON_KEY`: `<your-public-anon-key>`
3. Add a **Time-driven trigger** (Every minute) for `pollUnreadGmailToInboxCopilot`.
4. Click **Deploy → New deployment → Web app** (`Execute as: Me`, `Who has access: Anyone`) and paste the Web App URL into Supabase Edge Function secrets as `GOOGLE_SHEETS_WEBHOOK_URL` and `GMAIL_DRAFT_WEBHOOK_URL`.

### B. Slack Alerts
1. Create a Slack Incoming Webhook URL in your workspace.
2. Set it in Supabase secrets:
   ```bash
   npx supabase secrets set SLACK_WEBHOOK_URL="https://hooks.slack.com/services/..."
   ```

### C. Run Pre-Pitch E2E Verification
```powershell
$env:SUPABASE_URL="https://your-project-id.supabase.co"
$env:SUPABASE_ANON_KEY="your-public-anon-key"
node integrations/scripts/e2e-verify.mjs
```
