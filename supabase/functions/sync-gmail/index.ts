import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

interface GmailHeader {
  name?: string;
  value?: string;
}

interface GmailPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
}

interface GmailMessageResponse {
  id: string;
  snippet?: string;
  payload?: {
    headers?: GmailHeader[];
    mimeType?: string;
    body?: { data?: string };
    parts?: GmailPart[];
  };
}

function decodeBase64Url(input?: string): string {
  if (!input) return '';
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

function extractPlainBody(payload?: GmailMessageResponse['payload'], fallbackSnippet = ''): string {
  if (!payload) return fallbackSnippet;

  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data).trim() || fallbackSnippet;
  }

  const queue: GmailPart[] = [...(payload.parts ?? [])];
  while (queue.length > 0) {
    const part = queue.shift();
    if (!part) continue;
    if (part.mimeType === 'text/plain' && part.body?.data) {
      const decoded = decodeBase64Url(part.body.data).trim();
      if (decoded) return decoded;
    }
    if (part.parts?.length) {
      queue.push(...part.parts);
    }
  }

  if (payload.body?.data) {
    const raw = decodeBase64Url(payload.body.data).replace(/<[^>]+>/g, ' ').trim();
    if (raw) return raw;
  }

  return fallbackSnippet;
}

function getHeader(headers: GmailHeader[] | undefined, targetName: string): string {
  const lower = targetName.toLowerCase();
  const match = headers?.find((h) => h.name?.toLowerCase() === lower);
  return match?.value?.trim() ?? '';
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed. Use POST.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(
      { error: 'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable.' },
      500
    );
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Missing Supabase user session Authorization header.' }, 401);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
  const jwt = authHeader.slice(7).trim();
  const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(jwt);

  if (userError || !userData?.user?.email) {
    return jsonResponse({ error: 'Invalid or expired user session.' }, 401);
  }

  let bodyJson: { provider_token?: string; max_results?: number };
  try {
    bodyJson = (await req.json()) as { provider_token?: string; max_results?: number };
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const providerToken = bodyJson.provider_token?.trim();
  if (!providerToken) {
    return jsonResponse(
      { error: 'Missing Google provider_token. Please sign in with Google to sync Gmail.' },
      400
    );
  }

  const maxResults = Math.min(Math.max(Number(bodyJson.max_results) || 10, 1), 20);
  const userId = userData.user.id;
  const ownerEmail = userData.user.email.toLowerCase();

  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxResults}&q=${encodeURIComponent('in:inbox')}`,
    {
      headers: { Authorization: `Bearer ${providerToken}` },
    }
  );

  if (!listRes.ok) {
    const errText = await listRes.text();
    return jsonResponse(
      { error: `Gmail API error (${listRes.status}): ${errText}` },
      listRes.status === 401 ? 401 : 502
    );
  }

  const listJson = (await listRes.json()) as { messages?: { id: string }[] };
  const messageRefs = listJson.messages ?? [];
  if (messageRefs.length === 0) {
    return jsonResponse({ synced_count: 0, skipped_count: 0, emails: [] });
  }

  const externalIds = messageRefs.map((m) => m.id);
  const { data: existingRows } = await supabaseAdmin
    .from('emails')
    .select('external_message_id')
    .eq('owner_email', ownerEmail)
    .in('external_message_id', externalIds);

  const existingSet = new Set(
    (existingRows ?? []).map((row) => row.external_message_id).filter(Boolean)
  );

  const newRefs = messageRefs.filter((m) => !existingSet.has(m.id));
  const newEmailsPayload = [];

  for (const ref of newRefs) {
    const msgRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=full`,
      {
        headers: { Authorization: `Bearer ${providerToken}` },
      }
    );
    if (!msgRes.ok) continue;

    const msg = (await msgRes.json()) as GmailMessageResponse;
    const headers = msg.payload?.headers;
    const sender = getHeader(headers, 'From') || 'unknown@gmail.com';
    const subject = getHeader(headers, 'Subject') || '(No Subject)';
    const body = extractPlainBody(msg.payload, msg.snippet ?? '').slice(0, 8000);

    newEmailsPayload.push({
      sender,
      subject,
      body,
      user_id: userId,
      owner_email: ownerEmail,
      external_message_id: ref.id,
    });
  }

  if (newEmailsPayload.length === 0) {
    return jsonResponse({ synced_count: 0, skipped_count: existingSet.size, emails: [] });
  }

  // Delegate classification & insertion to ingest-email so triage rules live in one place
  const ingestRes = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/functions/v1/ingest-email`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authHeader,
      apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? serviceRoleKey,
    },
    body: JSON.stringify({ emails: newEmailsPayload }),
  });

  const ingestData = await ingestRes.json();
  if (!ingestRes.ok) {
    return jsonResponse(
      { error: ingestData?.error || `ingest-email failed (${ingestRes.status})` },
      502
    );
  }

  const inserted = Array.isArray(ingestData?.emails)
    ? ingestData.emails
    : ingestData?.email
    ? [ingestData.email]
    : [];

  return jsonResponse({
    synced_count: inserted.length,
    skipped_count: existingSet.size,
    emails: inserted,
  });
});
