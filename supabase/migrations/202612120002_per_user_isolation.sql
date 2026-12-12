-- InboxCopilot — Migration 002: Per-User / Per-Mailbox Data Isolation & Gmail Deduplication
-- Run this in Supabase SQL Editor (or `supabase db push`) so each signed-in email sees only its own data.

alter table public.emails
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists owner_email text,
  add column if not exists external_message_id text;

-- Backfill existing seeded rows to the demo account so demo login continues seeing them
update public.emails
set owner_email = 'demo@inboxcopilot.app'
where owner_email is null;

-- Indexes for fast per-user queries and idempotent Gmail sync
create index if not exists idx_emails_owner_email_created
  on public.emails (lower(owner_email), created_at desc);

create index if not exists idx_emails_user_id_created
  on public.emails (user_id, created_at desc);

create unique index if not exists idx_emails_owner_external_msg_unique
  on public.emails (lower(owner_email), external_message_id)
  where external_message_id is not null;

-- Replace permissive RLS policies with per-signed-in-user isolation
drop policy if exists "Authenticated users can read emails" on public.emails;
drop policy if exists "Users can read own emails" on public.emails;
create policy "Users can read own emails"
  on public.emails
  for select
  to authenticated
  using (
    user_id = auth.uid()
    or lower(coalesce(owner_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "Authenticated users can insert emails" on public.emails;
drop policy if exists "Users can insert own emails" on public.emails;
create policy "Users can insert own emails"
  on public.emails
  for insert
  to authenticated
  with check (
    user_id = auth.uid()
    or lower(coalesce(owner_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "Authenticated users can update emails" on public.emails;
drop policy if exists "Users can update own emails" on public.emails;
create policy "Users can update own emails"
  on public.emails
  for update
  to authenticated
  using (
    user_id = auth.uid()
    or lower(coalesce(owner_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
  with check (
    user_id = auth.uid()
    or lower(coalesce(owner_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "Authenticated users can read action logs" on public.action_logs;
drop policy if exists "Users can read own action logs" on public.action_logs;
create policy "Users can read own action logs"
  on public.action_logs
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.emails e
      where e.id = action_logs.email_id
        and (
          e.user_id = auth.uid()
          or lower(coalesce(e.owner_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
        )
    )
  );
