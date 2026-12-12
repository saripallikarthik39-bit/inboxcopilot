/**
 * Idempotent helper script to create the pre-seeded judge demo user:
 *   Email:    demo@inboxcopilot.app
 *   Password: DemoPass123!
 *
 * Usage (Node 18+):
 *   SUPABASE_URL=https://your-project-id.supabase.co SUPABASE_SERVICE_ROLE_KEY=your-service-role-key node supabase/scripts/seed-demo-user.mjs
 */

const supabaseUrl = process.env.SUPABASE_URL?.trim().replace(/\/+$/, '');
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Error: Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY environment variables.');
  process.exit(1);
}

const DEMO_EMAIL = 'demo@inboxcopilot.app';
const DEMO_PASSWORD = 'DemoPass123!';

const headers = {
  'Content-Type': 'application/json',
  apikey: serviceRoleKey,
  Authorization: `Bearer ${serviceRoleKey}`,
};

async function findExistingDemoUser() {
  const res = await fetch(
    `${supabaseUrl}/auth/v1/admin/users?page=1&per_page=100`,
    { headers }
  );
  if (!res.ok) {
    throw new Error(`Failed to list users (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  const users = Array.isArray(data?.users) ? data.users : [];
  return users.find((user) => user.email?.toLowerCase() === DEMO_EMAIL);
}

async function main() {
  const existing = await findExistingDemoUser();

  if (existing) {
    const updateRes = await fetch(`${supabaseUrl}/auth/v1/admin/users/${existing.id}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        password: DEMO_PASSWORD,
        email_confirm: true,
      }),
    });
    if (!updateRes.ok) {
      throw new Error(`Failed to update demo user (${updateRes.status}): ${await updateRes.text()}`);
    }
    console.log(`Updated and confirmed existing demo user: ${DEMO_EMAIL} (id: ${existing.id})`);
    return;
  }

  const createRes = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      email_confirm: true,
      user_metadata: { role: 'executive_demo', full_name: 'InboxCopilot Demo Judge' },
    }),
  });

  if (!createRes.ok) {
    throw new Error(`Failed to create demo user (${createRes.status}): ${await createRes.text()}`);
  }

  const created = await createRes.json();
  console.log(`Created demo user: ${DEMO_EMAIL} (id: ${created.id})`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
