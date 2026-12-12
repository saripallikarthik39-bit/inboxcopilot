/**
 * InboxCopilot — Teammate 3: Live Email Stream Simulator
 *
 * Sends 3 realistic emails spaced 2 seconds apart to `ingest-email` so judges
 * can watch Supabase Realtime populate the dashboard row by row live on stage.
 *
 * Usage (Node 18+):
 *   SUPABASE_URL=https://your-project-id.supabase.co SUPABASE_ANON_KEY=your-anon-key node integrations/scripts/simulate-gmail-stream.mjs
 */

const supabaseUrl = process.env.SUPABASE_URL?.trim().replace(/\/+$/, '');
const anonKey = process.env.SUPABASE_ANON_KEY?.trim();

if (!supabaseUrl || !anonKey) {
  console.error('Error: Set SUPABASE_URL and SUPABASE_ANON_KEY environment variables.');
  process.exit(1);
}

const STREAM_EMAILS = [
  {
    sender: 'billing@apex-logistics.co.in',
    subject: 'OVERDUE: Vendor Invoice #APL-9021 (₹1,45,000) Due Immediately',
    body: 'Hi Accounts Team, your vendor invoice #APL-9021 totaling ₹1,45,000 is overdue by 10 days. Dispatch hold triggers at 6 PM today without payment confirmation.',
  },
  {
    sender: 'vikram.singh@meridianpartners.com',
    subject: 'VIP Partner Meeting Request: Strategic Distribution Q1',
    body: 'Hi there, following our board intro, I would like to schedule a 30-min executive partner sync this Friday at 3:00 PM IST to finalize our co-sell agreement.',
  },
  {
    sender: 'newsletter@devtoolsweekly.com',
    subject: 'DevTools Weekly #418: AI Compilers & Cloud Roundup',
    body: 'Here are this week’s top developer blog posts, open-source releases, and community events. Click to view in browser or manage email preferences.',
  },
];

async function main() {
  const endpoint = `${supabaseUrl}/functions/v1/ingest-email`;

  for (let i = 0; i < STREAM_EMAILS.length; i += 1) {
    const email = STREAM_EMAILS[i];
    console.log(`[${i + 1}/${STREAM_EMAILS.length}] Ingesting: "${email.subject}"...`);

    const headers = {
      'Content-Type': 'application/json',
      apikey: anonKey,
    };
    if (anonKey.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${anonKey}`;
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(email),
    });

    const data = await res.json();
    if (!res.ok) {
      console.error(`  Failed (${res.status}):`, data);
    } else {
      const row = data.email;
      console.log(`  Triaged -> ${row.urgency_score} | ${row.category} | ${row.action_tag} (${data.source})`);
    }

    if (i < STREAM_EMAILS.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
