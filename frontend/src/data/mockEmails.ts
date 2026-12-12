import type { RawIncomingEmail, TriagedEmail } from '../types/email';

const now = Date.now();
const minutesAgo = (mins: number) => new Date(now - mins * 60_000).toISOString();

export const MOCK_EMAILS: TriagedEmail[] = [
  {
    id: 'demo-email-001',
    sender: 'ar.billing@cloudscale-infra.in',
    subject: 'FINAL NOTICE: Overdue Invoice #CS-88412 (₹1,45,000) — Suspension in 24h',
    body:
      'Dear Finance Team,\n\nInvoice #CS-88412 for ₹1,45,000 (Production Kubernetes Cluster - Q4) is now 14 days past due. If remittance confirmation is not received by 5:00 PM IST tomorrow, automated account throttling will begin.\n\nPlease share UTR details immediately.\n\nRegards,\nCloudScale Accounts Receivable',
    urgency_score: 'CRITICAL',
    category: 'Billing',
    action_tag: 'log_sheet',
    summary:
      'Overdue infrastructure invoice #CS-88412 for ₹1,45,000 threatens production cluster suspension within 24 hours unless UTR confirmation is sent.',
    suggested_reply:
      'Hi CloudScale Billing Team,\n\nThank you for flagging Invoice #CS-88412 (₹1,45,000). I have escalated this to our finance controller for immediate priority settlement today and will reply with the UTR confirmation before 3:00 PM IST.\n\nBest regards,\nOperations Team',
    extracted_entities: {
      invoice_id: 'CS-88412',
      amount_inr: '₹1,45,000',
      days_overdue: 14,
      vendor: 'CloudScale Infra',
      deadline: 'Tomorrow 5:00 PM IST',
    },
    status: 'pending_approval',
    created_at: minutesAgo(4),
  },
  {
    id: 'demo-email-002',
    sender: 'ananya.mehta@nexusventures.vc',
    subject: 'Series A Partner Sync + Enterprise Pilot Rollout Next Week',
    body:
      'Hi Founder,\n\nOur investment committee loved yesterday’s product walkthrough. Can we lock in a 30-minute partner call on Thursday at 11:00 AM IST? We also want to introduce two portfolio CTOs who need 50+ seats starting next Monday.\n\nWarmly,\nAnanya Mehta\nManaging Partner, Nexus Ventures',
    urgency_score: 'HIGH',
    category: 'VIP_Client',
    action_tag: 'flag_VIP',
    summary:
      'Managing Partner at Nexus Ventures requests a Thursday 11:00 AM IST call and wants to refer two portfolio CTOs for a 50+ seat enterprise pilot.',
    suggested_reply:
      'Hi Ananya,\n\nGreat hearing from you! Thursday at 11:00 AM IST works perfectly—I am sending over the calendar invite now. We would love to connect with the two portfolio CTOs and prepare sandbox workspaces ahead of Monday.\n\nBest,\nFounder',
    extracted_entities: {
      vip_contact: 'Ananya Mehta',
      organization: 'Nexus Ventures',
      proposed_slot: 'Thursday 11:00 AM IST',
      seat_opportunity: '50+ enterprise seats',
    },
    status: 'pending_approval',
    created_at: minutesAgo(12),
  },
  {
    id: 'demo-email-003',
    sender: 'cto@finbridge-corp.com',
    subject: 'Urgent: SSO SAML Login Failing for 40+ Finance Analysts',
    body:
      'Hello Support,\n\nSince 9:15 AM today, our Okta SAML redirect returns a 403 error for our entire Mumbai analyst floor. Our quarterly audit closes tonight—please treat this as P1.\n\nThanks,\nRohan Kulkarni\nCTO, FinBridge Corp',
    urgency_score: 'CRITICAL',
    category: 'Support',
    action_tag: 'flag_VIP',
    summary:
      'Enterprise customer FinBridge Corp reports Okta SAML SSO 403 outage affecting 40+ analysts ahead of tonight’s quarterly audit close.',
    suggested_reply:
      'Hi Rohan,\n\nWe have flagged this as a P1 incident and our auth engineering lead is inspecting your Okta SAML metadata and assertion logs right now. We will share a root-cause update and workaround within 20 minutes.\n\nBest regards,\nInboxCopilot Support Lead',
    extracted_entities: {
      customer: 'FinBridge Corp',
      impacted_users: 40,
      auth_provider: 'Okta SAML',
      error_code: 403,
    },
    status: 'pending_approval',
    created_at: minutesAgo(26),
  },
  {
    id: 'demo-email-004',
    sender: 'events@saasfounders-summit.org',
    subject: 'Speaker Soundcheck & Panel Brief — Bengaluru Summit',
    body:
      'Hi Team,\n\nAhead of next Tuesday’s AI Operations panel, please confirm if 2:30 PM works for your 15-minute AV soundcheck and share your updated slide deck.\n\nBest,\nProgram Committee',
    urgency_score: 'MEDIUM',
    category: 'Scheduling',
    action_tag: 'auto_draft',
    summary:
      'SaaS Founders Summit requests confirmation for a 2:30 PM AV soundcheck next Tuesday and updated panel slides.',
    suggested_reply:
      'Hi Program Committee,\n\nConfirming 2:30 PM next Tuesday for the AV soundcheck. We will share the finalized slide deck by Friday afternoon.\n\nThank you!',
    extracted_entities: {
      event: 'SaaS Founders Summit',
      soundcheck_time: 'Tuesday 2:30 PM',
      deliverable: 'Updated slide deck',
    },
    status: 'approved',
    created_at: minutesAgo(48),
  },
  {
    id: 'demo-email-005',
    sender: 'digest@dailygrowthbrief.io',
    subject: 'Top 12 B2B SaaS Growth Playbooks You Missed This Week',
    body:
      'Welcome back to the Daily Growth Brief! Click here to read this week’s curated marketing threads, sponsor spotlights, and podcast roundups. Unsubscribe anytime.',
    urgency_score: 'LOW',
    category: 'Noise',
    action_tag: 'ignore',
    summary:
      'Automated weekly SaaS marketing newsletter with promotional links and no required action.',
    suggested_reply: '',
    extracted_entities: {
      newsletter: 'Daily Growth Brief',
      action_required: 'None',
    },
    status: 'auto_logged',
    created_at: minutesAgo(95),
  },
];

export const SIMULATED_BATCH_PAYLOAD: RawIncomingEmail[] = [
  {
    sender: 'billing@apex-logistics.co.in',
    subject: 'OVERDUE: Vendor Invoice #APL-9021 (₹1,45,000) Due Immediately',
    body:
      'Hi Accounts Team, your vendor invoice #APL-9021 totaling ₹1,45,000 is overdue by 10 days. Dispatch hold triggers at 6 PM today without payment confirmation.',
  },
  {
    sender: 'vikram.singh@meridianpartners.com',
    subject: 'VIP Partner Meeting Request: Strategic Distribution Q1',
    body:
      'Hi there, following our board intro, I would like to schedule a 30-min executive partner sync this Friday at 3:00 PM IST to finalize our co-sell agreement.',
  },
  {
    sender: 'newsletter@devtoolsweekly.com',
    subject: 'DevTools Weekly #418: AI Compilers & Cloud Roundup',
    body:
      'Here are this week’s top developer blog posts, open-source releases, and community events. Click to view in browser or manage email preferences.',
  },
];

export function createSimulatedTriagedEmails(): TriagedEmail[] {
  const stamp = Date.now();
  return [
    {
      id: `sim-${stamp}-1`,
      sender: SIMULATED_BATCH_PAYLOAD[0].sender,
      subject: SIMULATED_BATCH_PAYLOAD[0].subject,
      body: SIMULATED_BATCH_PAYLOAD[0].body,
      urgency_score: 'CRITICAL',
      category: 'Billing',
      action_tag: 'log_sheet',
      summary:
        'Overdue vendor invoice #APL-9021 for ₹1,45,000 is 10 days past due and risks a 6 PM dispatch hold today.',
      suggested_reply:
        'Hi Apex Logistics Billing,\n\nWe have prioritized Invoice #APL-9021 (₹1,45,000) for same-day NEFT/RTGS release and will send the payment reference before 4:30 PM IST.\n\nRegards,\nFinance Ops',
      extracted_entities: {
        invoice_number: 'APL-9021',
        amount_inr: '₹1,45,000',
        overdue_days: 10,
        cutoff: '6:00 PM IST today',
      },
      status: 'pending_approval',
      created_at: new Date(stamp).toISOString(),
    },
    {
      id: `sim-${stamp}-2`,
      sender: SIMULATED_BATCH_PAYLOAD[1].sender,
      subject: SIMULATED_BATCH_PAYLOAD[1].subject,
      body: SIMULATED_BATCH_PAYLOAD[1].body,
      urgency_score: 'HIGH',
      category: 'VIP_Client',
      action_tag: 'flag_VIP',
      summary:
        'VIP partner Vikram Singh (Meridian Partners) wants to schedule an executive sync Friday at 3:00 PM IST to finalize a Q1 co-sell agreement.',
      suggested_reply:
        'Hi Vikram,\n\nLooking forward to it! Friday at 3:00 PM IST works great—I will send over a calendar invite and the draft co-sell terms ahead of our call.\n\nBest,\nExecutive Team',
      extracted_entities: {
        partner_name: 'Vikram Singh',
        company: 'Meridian Partners',
        meeting_time: 'Friday 3:00 PM IST',
        deal_type: 'Q1 Co-Sell Agreement',
      },
      status: 'pending_approval',
      created_at: new Date(stamp - 1500).toISOString(),
    },
    {
      id: `sim-${stamp}-3`,
      sender: SIMULATED_BATCH_PAYLOAD[2].sender,
      subject: SIMULATED_BATCH_PAYLOAD[2].subject,
      body: SIMULATED_BATCH_PAYLOAD[2].body,
      urgency_score: 'LOW',
      category: 'Noise',
      action_tag: 'ignore',
      summary:
        'Routine weekly developer tools newsletter (#418) containing blog links and zero actionable items.',
      suggested_reply: '',
      extracted_entities: {
        publication: 'DevTools Weekly',
        issue: 418,
      },
      status: 'auto_logged',
      created_at: new Date(stamp - 3000).toISOString(),
    },
  ];
}
