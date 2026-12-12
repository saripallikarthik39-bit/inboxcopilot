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

type UrgencyScore = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
type EmailCategory = 'Billing' | 'VIP_Client' | 'Support' | 'Scheduling' | 'Noise';
type ActionTag = 'flag_VIP' | 'log_sheet' | 'auto_draft' | 'ignore';

interface RawEmailInput {
  sender: string;
  subject: string;
  body: string;
  owner_email?: string;
  user_id?: string;
  external_message_id?: string;
}

interface TriageClassification {
  urgency_score: UrgencyScore;
  category: EmailCategory;
  action_tag: ActionTag;
  summary: string;
  suggested_reply: string;
  extracted_entities: Record<string, string | number>;
}

const URGENCY_VALUES: readonly UrgencyScore[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
const CATEGORY_VALUES: readonly EmailCategory[] = [
  'Billing',
  'VIP_Client',
  'Support',
  'Scheduling',
  'Noise',
];
const ACTION_TAG_VALUES: readonly ActionTag[] = [
  'flag_VIP',
  'log_sheet',
  'auto_draft',
  'ignore',
];

const SYSTEM_PROMPT = `You are InboxCopilot, an executive AI email triage assistant.
Return strictly valid JSON matching this schema:
{
  "urgency_score": "CRITICAL" | "HIGH" | "MEDIUM" | "LOW",
  "category": "Billing" | "VIP_Client" | "Support" | "Scheduling" | "Noise",
  "action_tag": "flag_VIP" | "log_sheet" | "auto_draft" | "ignore",
  "summary": "1-2 concise sentences summarizing risk, ask, and deadline",
  "suggested_reply": "Polished professional reply draft (or empty string if Noise/ignore)",
  "extracted_entities": { "key": "flat string or number values only" }
}`;

function pickValidEnum<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function normalizeEntities(raw: unknown): Record<string, string | number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === 'string' || typeof value === 'number') {
      result[key] = value;
    } else if (typeof value === 'boolean') {
      result[key] = value ? 'true' : 'false';
    } else if (value != null) {
      result[key] = JSON.stringify(value);
    }
  }
  return result;
}

function sanitizeClassification(
  raw: Record<string, unknown>,
  fallback: TriageClassification
): TriageClassification {
  const entities = normalizeEntities(raw.extracted_entities);
  return {
    urgency_score: pickValidEnum<UrgencyScore>(raw.urgency_score, URGENCY_VALUES, fallback.urgency_score),
    category: pickValidEnum<EmailCategory>(raw.category, CATEGORY_VALUES, fallback.category),
    action_tag: pickValidEnum<ActionTag>(raw.action_tag, ACTION_TAG_VALUES, fallback.action_tag),
    summary:
      typeof raw.summary === 'string' && raw.summary.trim().length > 0
        ? raw.summary.trim()
        : fallback.summary,
    suggested_reply:
      typeof raw.suggested_reply === 'string' ? raw.suggested_reply.trim() : fallback.suggested_reply,
    extracted_entities: Object.keys(entities).length > 0 ? entities : fallback.extracted_entities,
  };
}

function deterministicFallback(email: RawEmailInput): TriageClassification {
  const combined = `${email.sender} ${email.subject} ${email.body}`.toLowerCase();
  const amountMatch = `${email.subject} ${email.body}`.match(/(?:₹|rs\.?|inr|\$)\s?[\d,]+/i);
  const invoiceMatch = `${email.subject} ${email.body}`.match(/#?([A-Z]{2,5}-\d{3,6})/i);

  if (
    combined.includes('overdue') ||
    combined.includes('invoice') ||
    combined.includes('suspension') ||
    combined.includes('payment')
  ) {
    const amount = amountMatch?.[0] ?? 'Unspecified';
    const invoiceId = invoiceMatch?.[1] ?? 'Pending-ID';
    return {
      urgency_score:
        combined.includes('overdue') || combined.includes('final') || combined.includes('hold')
          ? 'CRITICAL'
          : 'HIGH',
      category: 'Billing',
      action_tag: 'log_sheet',
      summary: `Billing alert from ${email.sender} referencing invoice ${invoiceId} (${amount}) requiring prompt finance verification.`,
      suggested_reply: `Hi Team,\n\nThank you for sending Invoice ${invoiceId} (${amount}). Our finance operations team is reviewing this on priority and will revert with remittance details shortly.\n\nBest regards,\nFinance Ops`,
      extracted_entities: { invoice_number: invoiceId, amount, sender: email.sender },
    };
  }

  if (
    combined.includes('vip') ||
    combined.includes('partner') ||
    combined.includes('series') ||
    combined.includes('co-sell') ||
    combined.includes('enterprise') ||
    combined.includes('deadline') ||
    combined.includes('asap')
  ) {
    return {
      urgency_score: 'HIGH',
      category: 'VIP_Client',
      action_tag: 'flag_VIP',
      summary: `Priority inquiry from ${email.sender} regarding "${email.subject}". Recommended for fast executive follow-up.`,
      suggested_reply: `Hi,\n\nThank you for reaching out regarding ${email.subject}. I am prioritizing this now and will follow up with next steps shortly.\n\nBest regards,\nExecutive Team`,
      extracted_entities: { sender: email.sender, priority_tier: 'VIP / Priority' },
    };
  }

  if (
    combined.includes('p1') ||
    combined.includes('outage') ||
    combined.includes('failing') ||
    combined.includes('error') ||
    combined.includes('urgent') ||
    combined.includes('critical') ||
    combined.includes('security') ||
    combined.includes('alert')
  ) {
    return {
      urgency_score: 'CRITICAL',
      category: 'Support',
      action_tag: 'flag_VIP',
      summary: `Urgent escalation from ${email.sender} regarding "${email.subject}" requiring immediate review.`,
      suggested_reply: `Hi,\n\nWe have flagged this as high-priority and are actively investigating. We will update you with findings shortly.\n\nBest regards,\nSupport Lead`,
      extracted_entities: { reporter: email.sender, severity: 'Urgent' },
    };
  }

  if (
    combined.includes('schedule') ||
    combined.includes('meeting') ||
    combined.includes('calendar') ||
    combined.includes('soundcheck') ||
    combined.includes('call')
  ) {
    return {
      urgency_score: 'MEDIUM',
      category: 'Scheduling',
      action_tag: 'auto_draft',
      summary: `Scheduling coordination request from ${email.sender} for "${email.subject}".`,
      suggested_reply: `Hi,\n\nThanks for reaching out! That schedule works on our end—please go ahead and send over the calendar invitation.\n\nBest regards`,
      extracted_entities: { organizer: email.sender },
    };
  }

  if (
    combined.includes('newsletter') ||
    combined.includes('unsubscribe') ||
    combined.includes('weekly') ||
    combined.includes('digest') ||
    combined.includes('promotion') ||
    combined.includes('no-reply') ||
    combined.includes('noreply')
  ) {
    return {
      urgency_score: 'LOW',
      category: 'Noise',
      action_tag: 'ignore',
      summary: `Automated digest or notification from ${email.sender} with no immediate action required.`,
      suggested_reply: '',
      extracted_entities: { source: email.sender, action_required: 'None' },
    };
  }

  return {
    urgency_score: 'MEDIUM',
    category: 'Support',
    action_tag: 'auto_draft',
    summary: `Inbound message from ${email.sender} regarding "${email.subject}".`,
    suggested_reply: `Hi,\n\nThank you for your email regarding "${email.subject}". We have received your message and will follow up shortly.\n\nBest regards`,
    extracted_entities: { sender: email.sender },
  };
}

async function classifyWithGemini(
  email: RawEmailInput,
  apiKey: string
): Promise<Record<string, unknown>> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const prompt = `${SYSTEM_PROMPT}\n\nEmail:\nSender: ${email.sender}\nSubject: ${email.subject}\nBody:\n${email.body}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
    }),
  });

  if (!response.ok) throw new Error(`Gemini API ${response.status}`);
  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== 'string') throw new Error('Gemini returned empty JSON');
  return JSON.parse(text) as Record<string, unknown>;
}

async function classifyWithOpenAI(
  email: RawEmailInput,
  apiKey: string
): Promise<Record<string, unknown>> {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: `Sender: ${email.sender}\nSubject: ${email.subject}\nBody:\n${email.body}`,
        },
      ],
    }),
  });

  if (!response.ok) throw new Error(`OpenAI API ${response.status}`);
  const data = await response.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') throw new Error('OpenAI returned empty JSON');
  return JSON.parse(content) as Record<string, unknown>;
}

async function classifyEmail(email: RawEmailInput): Promise<{
  classification: TriageClassification;
  source: 'gemini' | 'openai' | 'deterministic_fallback';
}> {
  const fallback = deterministicFallback(email);
  const geminiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
  const openAiKey = Deno.env.get('OPENAI_API_KEY')?.trim();

  if (geminiKey) {
    try {
      const raw = await classifyWithGemini(email, geminiKey);
      return { classification: sanitizeClassification(raw, fallback), source: 'gemini' };
    } catch (error) {
      console.warn('Gemini classification failed, falling back:', error);
    }
  }

  if (openAiKey) {
    try {
      const raw = await classifyWithOpenAI(email, openAiKey);
      return { classification: sanitizeClassification(raw, fallback), source: 'openai' };
    } catch (error) {
      console.warn('OpenAI classification failed, falling back:', error);
    }
  }

  return { classification: fallback, source: 'deterministic_fallback' };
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

  let bodyJson: unknown;
  try {
    bodyJson = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const items: RawEmailInput[] = Array.isArray((bodyJson as { emails?: unknown })?.emails)
    ? ((bodyJson as { emails: RawEmailInput[] }).emails)
    : [bodyJson as RawEmailInput];

  const validItems = items.filter(
    (item) =>
      item &&
      typeof item.sender === 'string' &&
      item.sender.trim().length > 0 &&
      typeof item.subject === 'string' &&
      item.subject.trim().length > 0 &&
      typeof item.body === 'string'
  );

  if (validItems.length === 0) {
    return jsonResponse(
      { error: 'Payload must include non-empty sender, subject, and body fields.' },
      400
    );
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);

  let tokenUserId: string | null = null;
  let tokenUserEmail: string | null = null;
  const authHeader = req.headers.get('Authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const jwt = authHeader.slice(7).trim();
    if (jwt.startsWith('eyJ')) {
      const { data: userData } = await supabaseAdmin.auth.getUser(jwt);
      if (userData?.user) {
        tokenUserId = userData.user.id;
        tokenUserEmail = userData.user.email ?? null;
      }
    }
  }

  const insertedRows = [];
  const sources: string[] = [];

  for (const item of validItems) {
    const cleanInput: RawEmailInput = {
      sender: item.sender.trim(),
      subject: item.subject.trim(),
      body: item.body.trim(),
    };

    const { classification, source } = await classifyEmail(cleanInput);
    sources.push(source);

    const status = classification.action_tag === 'ignore' ? 'auto_logged' : 'pending_approval';
    const resolvedOwnerEmail =
      (typeof item.owner_email === 'string' && item.owner_email.trim()) ||
      tokenUserEmail ||
      'demo@inboxcopilot.app';
    const resolvedUserId =
      (typeof item.user_id === 'string' && item.user_id.trim()) || tokenUserId;
    const externalMessageId =
      typeof item.external_message_id === 'string' && item.external_message_id.trim()
        ? item.external_message_id.trim()
        : null;

    const { data, error } = await supabaseAdmin
      .from('emails')
      .insert({
        user_id: resolvedUserId,
        owner_email: resolvedOwnerEmail.toLowerCase(),
        external_message_id: externalMessageId,
        sender: cleanInput.sender,
        subject: cleanInput.subject,
        body: cleanInput.body,
        urgency_score: classification.urgency_score,
        category: classification.category,
        action_tag: classification.action_tag,
        summary: classification.summary,
        suggested_reply: classification.suggested_reply,
        extracted_entities: classification.extracted_entities,
        status,
      })
      .select('*')
      .single();

    if (error) {
      return jsonResponse({ error: `Database insert failed: ${error.message}` }, 500);
    }

    insertedRows.push(data);
  }

  return jsonResponse(
    insertedRows.length === 1
      ? { email: insertedRows[0], source: sources[0] }
      : { emails: insertedRows, sources },
    201
  );
});
