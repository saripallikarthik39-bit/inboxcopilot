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

interface TriagedEmailRow {
  id: string;
  sender: string;
  subject: string;
  urgency_score: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  category: 'Billing' | 'VIP_Client' | 'Support' | 'Scheduling' | 'Noise';
  action_tag: 'flag_VIP' | 'log_sheet' | 'auto_draft' | 'ignore';
  summary: string;
  suggested_reply: string;
  extracted_entities: Record<string, string | number>;
  status: 'pending_approval' | 'approved' | 'rejected' | 'auto_logged';
  created_at: string;
}

interface WebhookPayload {
  record?: TriagedEmailRow;
  old_record?: TriagedEmailRow | null;
}

interface ActionStep {
  actionType: string;
  targetChannel: string;
  webhookUrl?: string;
  payload: Record<string, unknown>;
}

function buildActionSteps(record: TriagedEmailRow): ActionStep[] {
  const steps: ActionStep[] = [];
  const slackUrl = Deno.env.get('SLACK_WEBHOOK_URL')?.trim();
  const sheetsUrl = Deno.env.get('GOOGLE_SHEETS_WEBHOOK_URL')?.trim();
  const gmailUrl = Deno.env.get('GMAIL_DRAFT_WEBHOOK_URL')?.trim();

  if (record.action_tag === 'flag_VIP' || record.urgency_score === 'CRITICAL') {
    steps.push({
      actionType: 'send_alert',
      targetChannel: 'slack',
      webhookUrl: slackUrl,
      payload: {
        text: `*[InboxCopilot ${record.urgency_score}]* ${record.subject}\n• *From:* ${record.sender}\n• *Category:* ${record.category}\n• *Summary:* ${record.summary}`,
        email_id: record.id,
        entities: record.extracted_entities,
      },
    });
  }

  if (record.action_tag === 'log_sheet' || record.category === 'Billing') {
    steps.push({
      actionType: 'append_row',
      targetChannel: 'google_sheets',
      webhookUrl: sheetsUrl,
      payload: {
        email_id: record.id,
        created_at: record.created_at,
        sender: record.sender,
        subject: record.subject,
        urgency_score: record.urgency_score,
        category: record.category,
        extracted_entities: record.extracted_entities,
        status: record.status,
      },
    });
  }

  if ((record.suggested_reply ?? '').trim().length > 0 && record.action_tag !== 'ignore') {
    steps.push({
      actionType: 'create_draft',
      targetChannel: 'gmail',
      webhookUrl: gmailUrl,
      payload: {
        email_id: record.id,
        to: record.sender,
        subject: record.subject.startsWith('Re:') ? record.subject : `Re: ${record.subject}`,
        body: record.suggested_reply,
      },
    });
  }

  return steps;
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

  let body: WebhookPayload;
  try {
    body = (await req.json()) as WebhookPayload;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
  }

  const record = body.record;
  if (!record || !record.id) {
    return jsonResponse({ error: 'Missing record in webhook payload.' }, 400);
  }

  if (record.status !== 'approved') {
    return jsonResponse({ skipped: true, reason: `Status is ${record.status}, not approved.` });
  }
  if (body.old_record && body.old_record.status === 'approved') {
    return jsonResponse({ skipped: true, reason: 'Already approved previously.' });
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
  const steps = buildActionSteps(record);
  const results = [];

  for (const step of steps) {
    let executionStatus: 'executed' | 'simulated' | 'failed' = 'simulated';
    let errorMessage: string | null = null;

    if (step.webhookUrl) {
      try {
        const res = await fetch(step.webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(step.payload),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        executionStatus = 'executed';
      } catch (err) {
        executionStatus = 'failed';
        errorMessage = err instanceof Error ? err.message : 'Unknown webhook error';
      }
    }

    const { error: logError } = await supabaseAdmin.from('action_logs').insert({
      email_id: record.id,
      action_type: step.actionType,
      target_channel: step.targetChannel,
      execution_status: executionStatus,
      payload: step.payload,
      error_message: errorMessage,
    });

    results.push({
      actionType: step.actionType,
      targetChannel: step.targetChannel,
      executionStatus,
      errorMessage,
      logged: !logError,
    });
  }

  return jsonResponse({
    email_id: record.id,
    executed_actions: results,
  });
});
