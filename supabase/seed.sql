-- Optional seed rows so judges immediately see rich triaged emails on first login.
-- Safe to run multiple times if emails table is empty.

insert into public.emails (
  owner_email,
  sender,
  subject,
  body,
  urgency_score,
  category,
  action_tag,
  summary,
  suggested_reply,
  extracted_entities,
  status,
  created_at
)
select * from (
  values
    (
      'demo@inboxcopilot.app',
      'ar.billing@cloudscale-infra.in',
      'FINAL NOTICE: Overdue Invoice #CS-88412 (₹1,45,000) — Suspension in 24h',
      E'Dear Finance Team,\n\nInvoice #CS-88412 for ₹1,45,000 (Production Kubernetes Cluster - Q4) is now 14 days past due. If remittance confirmation is not received by 5:00 PM IST tomorrow, automated account throttling will begin.\n\nPlease share UTR details immediately.\n\nRegards,\nCloudScale Accounts Receivable',
      'CRITICAL',
      'Billing',
      'log_sheet',
      'Overdue infrastructure invoice #CS-88412 for ₹1,45,000 threatens production cluster suspension within 24 hours unless UTR confirmation is sent.',
      E'Hi CloudScale Billing Team,\n\nThank you for flagging Invoice #CS-88412 (₹1,45,000). I have escalated this to our finance controller for immediate priority settlement today and will reply with the UTR confirmation before 3:00 PM IST.\n\nBest regards,\nOperations Team',
      '{"invoice_id":"CS-88412","amount_inr":"₹1,45,000","days_overdue":14,"vendor":"CloudScale Infra","deadline":"Tomorrow 5:00 PM IST"}'::jsonb,
      'pending_approval',
      now() - interval '4 minutes'
    ),
    (
      'demo@inboxcopilot.app',
      'ananya.mehta@nexusventures.vc',
      'Series A Partner Sync + Enterprise Pilot Rollout Next Week',
      E'Hi Founder,\n\nOur investment committee loved yesterday''s product walkthrough. Can we lock in a 30-minute partner call on Thursday at 11:00 AM IST? We also want to introduce two portfolio CTOs who need 50+ seats starting next Monday.\n\nWarmly,\nAnanya Mehta\nManaging Partner, Nexus Ventures',
      'HIGH',
      'VIP_Client',
      'flag_VIP',
      'Managing Partner at Nexus Ventures requests a Thursday 11:00 AM IST call and wants to refer two portfolio CTOs for a 50+ seat enterprise pilot.',
      E'Hi Ananya,\n\nGreat hearing from you! Thursday at 11:00 AM IST works perfectly—I am sending over the calendar invite now. We would love to connect with the two portfolio CTOs and prepare sandbox workspaces ahead of Monday.\n\nBest,\nFounder',
      '{"vip_contact":"Ananya Mehta","organization":"Nexus Ventures","proposed_slot":"Thursday 11:00 AM IST","seat_opportunity":"50+ enterprise seats"}'::jsonb,
      'pending_approval',
      now() - interval '12 minutes'
    ),
    (
      'demo@inboxcopilot.app',
      'cto@finbridge-corp.com',
      'Urgent: SSO SAML Login Failing for 40+ Finance Analysts',
      E'Hello Support,\n\nSince 9:15 AM today, our Okta SAML redirect returns a 403 error for our entire Mumbai analyst floor. Our quarterly audit closes tonight—please treat this as P1.\n\nThanks,\nRohan Kulkarni\nCTO, FinBridge Corp',
      'CRITICAL',
      'Support',
      'flag_VIP',
      'Enterprise customer FinBridge Corp reports Okta SAML SSO 403 outage affecting 40+ analysts ahead of tonight''s quarterly audit close.',
      E'Hi Rohan,\n\nWe have flagged this as a P1 incident and our auth engineering lead is inspecting your Okta SAML metadata and assertion logs right now. We will share a root-cause update and workaround within 20 minutes.\n\nBest regards,\nInboxCopilot Support Lead',
      '{"customer":"FinBridge Corp","impacted_users":40,"auth_provider":"Okta SAML","error_code":403}'::jsonb,
      'pending_approval',
      now() - interval '26 minutes'
    ),
    (
      'demo@inboxcopilot.app',
      'events@saasfounders-summit.org',
      'Speaker Soundcheck & Panel Brief — Bengaluru Summit',
      E'Hi Team,\n\nAhead of next Tuesday''s AI Operations panel, please confirm if 2:30 PM works for your 15-minute AV soundcheck and share your updated slide deck.\n\nBest,\nProgram Committee',
      'MEDIUM',
      'Scheduling',
      'auto_draft',
      'SaaS Founders Summit requests confirmation for a 2:30 PM AV soundcheck next Tuesday and updated panel slides.',
      E'Hi Program Committee,\n\nConfirming 2:30 PM next Tuesday for the AV soundcheck. We will share the finalized slide deck by Friday afternoon.\n\nThank you!',
      '{"event":"SaaS Founders Summit","soundcheck_time":"Tuesday 2:30 PM","deliverable":"Updated slide deck"}'::jsonb,
      'approved',
      now() - interval '48 minutes'
    ),
    (
      'demo@inboxcopilot.app',
      'digest@dailygrowthbrief.io',
      'Top 12 B2B SaaS Growth Playbooks You Missed This Week',
      E'Welcome back to the Daily Growth Brief! Click here to read this week''s curated marketing threads, sponsor spotlights, and podcast roundups. Unsubscribe anytime.',
      'LOW',
      'Noise',
      'ignore',
      'Automated weekly SaaS marketing newsletter with promotional links and no required action.',
      '',
      '{"newsletter":"Daily Growth Brief","action_required":"None"}'::jsonb,
      'auto_logged',
      now() - interval '95 minutes'
    )
) as seed_rows(
  owner_email,
  sender,
  subject,
  body,
  urgency_score,
  category,
  action_tag,
  summary,
  suggested_reply,
  extracted_entities,
  status,
  created_at
)
where not exists (select 1 from public.emails limit 1);
