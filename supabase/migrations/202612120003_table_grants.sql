-- InboxCopilot — Migration 003: Grant table permissions to authenticated & service_role
-- Fixes Postgres 42501 ("permission denied for table emails") when querying/updating via REST or Edge Functions.

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update on table public.emails to authenticated;
grant select on table public.action_logs to authenticated;

grant all on table public.emails to service_role;
grant all on table public.action_logs to service_role;
