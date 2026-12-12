import { createClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const rawAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';
const customIngestUrl = (import.meta.env.VITE_INGEST_EDGE_FUNCTION_URL as string | undefined)?.trim() ?? '';

const isPlaceholderUrl = !rawUrl || rawUrl.includes('your-project-id.supabase.co');
const isPlaceholderKey = !rawAnonKey || rawAnonKey === 'your-public-anon-key';
const isValidHttpUrl = /^https?:\/\//i.test(rawUrl);

export const isSupabaseConfigured = !isPlaceholderUrl && !isPlaceholderKey && isValidHttpUrl;

// Use a safe fallback only when unconfigured so the app can still boot into Safe-Fail Demo Mode.
const supabaseUrl = isValidHttpUrl ? rawUrl : 'https://placeholder.supabase.co';
const supabaseAnonKey = rawAnonKey || 'placeholder-anon-key';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export function getIngestEdgeFunctionUrl(): string {
  if (customIngestUrl) return customIngestUrl;
  return `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/ingest-email`;
}

export function getSyncGmailEdgeFunctionUrl(): string {
  return `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/sync-gmail`;
}
