/**
 * InboxCopilot — Teammate 3: Local Webhook Inspector Server
 *
 * Lightweight zero-dependency HTTP server for local demos or QA.
 * Point SLACK_WEBHOOK_URL, GOOGLE_SHEETS_WEBHOOK_URL, or GMAIL_DRAFT_WEBHOOK_URL
 * (via ngrok/cloudflared tunnel or local Supabase) to observe downstream execution payloads.
 *
 * Usage:
 *   node integrations/scripts/mock-webhook-server.mjs
 */

import http from 'node:http';

const PORT = Number(process.env.WEBHOOK_MOCK_PORT || 4050);

const server = http.createServer((req, res) => {
  if (req.method !== 'POST') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'listening', port: PORT }));
    return;
  }

  let raw = '';
  req.on('data', (chunk) => {
    raw += chunk;
  });

  req.on('end', () => {
    const timestamp = new Date().toISOString();
    let parsed = raw;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // Keep raw string when non-JSON
    }

    console.log(`\n[${timestamp}] POST ${req.url}`);
    console.log(JSON.stringify(parsed, null, 2));

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, received_at: timestamp, path: req.url }));
  });
});

server.listen(PORT, () => {
  console.log(`InboxCopilot Webhook Inspector listening on http://localhost:${PORT}`);
  console.log('Routes: /slack, /sheets, /gmail (any POST path is logged)');
});
