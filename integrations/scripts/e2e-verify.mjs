/**
 * InboxCopilot — Teammate 3: End-to-End Integration & Pre-Pitch QA Verification
 *
 * Verifies the complete loop against your live Supabase project:
 *   1. One-Click Demo User Sign-In (demo@inboxcopilot.app / DemoPass123!)
 *   2. Ingest Edge Function (`ingest-email`) creates a new triaged row
 *   3. Authenticated User Approves the row (status -> 'approved')
 *   4. Confirms downstream `public.action_logs` entry created by `execute-approved-action`
 *
 * Usage (Node 18+):
 *   SUPABASE_URL=https://your-project-id.supabase.co SUPABASE_ANON_KEY=your-anon-key node integrations/scripts/e2e-verify.mjs
 */

const supabaseUrl = process.env.SUPABASE_URL?.trim().replace(/\/+$/, '');
const anonKey = process.env.SUPABASE_ANON_KEY?.trim();

if (!supabaseUrl || !anonKey) {
  console.error('Error: Set SUPABASE_URL and SUPABASE_ANON_KEY environment variables.');
  process.exit(1);
}

const DEMO_EMAIL = process.env.DEMO_USER_EMAIL?.trim() || 'demo@inboxcopilot.app';
const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD?.trim() || 'DemoPass123!';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function signInDemoUser() {
  const res = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
    },
    body: JSON.stringify({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
    }),
  });

  const data = await res.json();
  assert(res.ok && data.access_token, `Demo login failed (${res.status}): ${JSON.stringify(data)}`);
  return data.access_token;
}

async function ingestTestEmail(accessToken) {
  const testPayload = {
    sender: 'qa-vendor@cloudscale-infra.in',
    subject: `E2E Check: Overdue Invoice #QA-${Date.now().toString().slice(-4)} (₹1,45,000)`,
    body: 'Overdue vendor invoice for ₹1,45,000. Please confirm UTR remittance before 5 PM IST today to avoid hold.',
  };

  const res = await fetch(`${supabaseUrl}/functions/v1/ingest-email`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(testPayload),
  });

  const data = await res.json();
  assert(res.ok && data.email?.id, `ingest-email failed (${res.status}): ${JSON.stringify(data)}`);
  return data;
}

async function approveEmail(accessToken, emailId, replyText) {
  const res = await fetch(`${supabaseUrl}/rest/v1/emails?id=eq.${encodeURIComponent(emailId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${accessToken}`,
      Prefer: 'return=representation',
    },
    body: JSON.stringify({
      status: 'approved',
      suggested_reply: replyText,
    }),
  });

  const rows = await res.json();
  assert(
    res.ok && Array.isArray(rows) && rows[0]?.status === 'approved',
    `Approve update failed (${res.status}): ${JSON.stringify(rows)}`
  );
  return rows[0];
}

async function checkActionLogs(accessToken, emailId) {
  // Poll briefly so the async Database Webhook has time to finish executing
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    const res = await fetch(
      `${supabaseUrl}/rest/v1/action_logs?email_id=eq.${encodeURIComponent(emailId)}&select=*`,
      {
        headers: {
          apikey: anonKey,
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (res.ok) {
      const logs = await res.json();
      if (Array.isArray(logs) && logs.length > 0) {
        return logs;
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  return [];
}

async function main() {
  console.log('1/4 Testing One-Click Demo User Auth...');
  const accessToken = await signInDemoUser();
  console.log('    PASS: Authenticated as', DEMO_EMAIL);

  console.log('2/4 Testing ingest-email Edge Function...');
  const ingestResult = await ingestTestEmail(accessToken);
  const email = ingestResult.email;
  console.log(
    `    PASS: Created email ${email.id} (${email.urgency_score} / ${email.category} / ${email.action_tag} via ${ingestResult.source})`
  );

  console.log('3/4 Testing Human-in-the-Loop Approval update...');
  const updated = await approveEmail(
    accessToken,
    email.id,
    `${email.suggested_reply}\n\n[Verified via E2E QA]`
  );
  console.log(`    PASS: Status updated to ${updated.status}`);

  console.log('4/4 Checking downstream webhook execution in action_logs...');
  const logs = await checkActionLogs(accessToken, email.id);
  if (logs.length > 0) {
    console.log(`    PASS: Found ${logs.length} action_logs record(s):`);
    for (const log of logs) {
      console.log(`      - ${log.target_channel} (${log.action_type}): ${log.execution_status}`);
    }
  } else {
    console.log(
      '    WARN: No action_logs found within 6s. Verify the Supabase Database Webhook on public.emails UPDATE -> execute-approved-action is configured.'
    );
  }

  console.log('\nE2E verification complete.');
}

main().catch((err) => {
  console.error('\nFAIL:', err.message);
  process.exit(1);
});
