import type { ActionTag, EmailCategory, EmailStatus, UrgencyScore } from '../types/email';

export const URGENCY_STYLES: Record<
  UrgencyScore,
  { badge: string; dot: string; border: string; label: string }
> = {
  CRITICAL: {
    badge: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20',
    dot: 'bg-red-600',
    border: 'border-l-4 border-l-red-500',
    label: 'CRITICAL',
  },
  HIGH: {
    badge: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20',
    dot: 'bg-amber-500',
    border: 'border-l-4 border-l-amber-500',
    label: 'HIGH',
  },
  MEDIUM: {
    badge: 'bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-600/20',
    dot: 'bg-sky-500',
    border: 'border-l-4 border-l-sky-400',
    label: 'MEDIUM',
  },
  LOW: {
    badge: 'bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-500/20',
    dot: 'bg-slate-400',
    border: 'border-l-4 border-l-slate-300',
    label: 'LOW',
  },
};

export const CATEGORY_STYLES: Record<EmailCategory, { label: string; className: string }> = {
  Billing: {
    label: 'Billing',
    className: 'bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/15',
  },
  VIP_Client: {
    label: 'VIP Client',
    className: 'bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-600/20',
  },
  Support: {
    label: 'Support',
    className: 'bg-orange-50 text-orange-700 ring-1 ring-inset ring-orange-600/15',
  },
  Scheduling: {
    label: 'Scheduling',
    className: 'bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-600/15',
  },
  Noise: {
    label: 'Noise',
    className: 'bg-slate-100 text-slate-500 ring-1 ring-inset ring-slate-400/20',
  },
};

export const ACTION_TAG_META: Record<ActionTag, { label: string; className: string }> = {
  flag_VIP: {
    label: 'flag_VIP',
    className: 'bg-purple-50 text-purple-700 border border-purple-200',
  },
  log_sheet: {
    label: 'log_sheet',
    className: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  },
  auto_draft: {
    label: 'auto_draft',
    className: 'bg-blue-50 text-blue-700 border border-blue-200',
  },
  ignore: {
    label: 'ignore',
    className: 'bg-slate-100 text-slate-500 border border-slate-200',
  },
};

export const STATUS_META: Record<EmailStatus, { label: string; className: string }> = {
  pending_approval: {
    label: 'Pending Approval',
    className: 'bg-amber-50 text-amber-800 border border-amber-200',
  },
  approved: {
    label: 'Approved',
    className: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  },
  rejected: {
    label: 'Rejected',
    className: 'bg-rose-50 text-rose-700 border border-rose-200',
  },
  auto_logged: {
    label: 'Auto Logged',
    className: 'bg-slate-100 text-slate-700 border border-slate-200',
  },
};

export function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Just now';

  const diffSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSeconds < 60) return `${diffSeconds}s ago`;
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
