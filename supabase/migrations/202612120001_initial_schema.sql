-- InboxCopilot (Teammate 2) — Core Postgres Schema, RLS & Realtime Setup
-- Safe to run via `supabase db push` or directly inside Supabase Dashboard -> SQL Editor.

create extension if not exists pgcrypto;

-- 1. Triaged Emails Table (matches frontend src/types/email.ts)
create table if not exists public.emails (
  id uuid primary key default gen_random_uuid(),
  sender text not null,
  subject text not null,
  body text not null,
  urgency_score text not null check (urgency_score in ('CRITICAL', 'HIGH', 'MEDIUM', 'LOW')),
  category text not null check (category in ('Billing', 'VIP_Client', 'Support', 'Scheduling', 'Noise')),
  action_tag text not null check (action_tag in ('flag_VIP', 'log_sheet', 'auto_draft', 'ignore')),
  summary text not null,
  suggested_reply text not null default '',
  extracted_entities jsonb not null default '{}'::jsonb,
  status text not null default 'pending_approval' check (status in ('pending_approval', 'approved', 'rejected', 'auto_logged')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Downstream Action Audit Log Table
create table if not exists public.action_logs (
  id uuid primary key default gen_random_uuid(),
  email_id uuid not null references public.emails(id) on delete cascade,
  action_type text not null,
  target_channel text not null,
  execution_status text not null check (execution_status in ('executed', 'simulated', 'failed')),
  payload jsonb not null default '{}'::jsonb,
  error_message text,
  created_at timestamptz not null default now()
);

-- 3. Indexes for fast dashboard queries
create index if not exists idx_emails_created_at_desc on public.emails (created_at desc);
create index if not exists idx_emails_status on public.emails (status);
create index if not exists idx_emails_urgency on public.emails (urgency_score);
create index if not exists idx_action_logs_email_id on public.action_logs (email_id, created_at desc);

-- 4. Automatic updated_at timestamp trigger
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_emails_updated_at on public.emails;
create trigger trg_emails_updated_at
  before update on public.emails
  for each row
  execute function public.handle_updated_at();

-- 5. Enable Supabase Realtime on public.emails
alter table public.emails replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'emails'
  ) then
    alter publication supabase_realtime add table public.emails;
  end if;
end
$$;

-- 6. Row Level Security (RLS)
alter table public.emails enable row level security;
alter table public.action_logs enable row level security;

drop policy if exists "Authenticated users can read emails" on public.emails;
create policy "Authenticated users can read emails"
  on public.emails
  for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can insert emails" on public.emails;
create policy "Authenticated users can insert emails"
  on public.emails
  for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated users can update emails" on public.emails;
create policy "Authenticated users can update emails"
  on public.emails
  for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated users can read action logs" on public.action_logs;
create policy "Authenticated users can read action logs"
  on public.action_logs
  for select
  to authenticated
  using (true);

-- 7. Explicit Table & Schema Privileges
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update on table public.emails to authenticated;
grant select on table public.action_logs to authenticated;
grant all on table public.emails to service_role;
grant all on table public.action_logs to service_role;
