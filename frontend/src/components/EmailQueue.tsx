import { useMemo, useState } from 'react';
import { AlertTriangle, Flame, MailOpen, RefreshCw, Search, Sparkles } from 'lucide-react';
import {
  ACTION_TAG_META,
  CATEGORY_STYLES,
  STATUS_META,
  URGENCY_STYLES,
  formatRelativeTime,
} from '../lib/triageStyles';
import type { TriagedEmail } from '../types/email';

type FilterMode = 'ALL' | 'URGENT' | 'PENDING' | 'CRITICAL' | 'APPROVED';

interface EmailQueueProps {
  emails: TriagedEmail[];
  selectedId: string | null;
  loading: boolean;
  ownerEmail?: string | null;
  onSelect: (email: TriagedEmail) => void;
  onRefresh: () => void;
}

function isUrgentEmail(email: TriagedEmail): boolean {
  return email.urgency_score === 'CRITICAL' || email.urgency_score === 'HIGH';
}

interface EmailCardProps {
  email: TriagedEmail;
  isSelected: boolean;
  onSelect: (email: TriagedEmail) => void;
}

function EmailCard({ email, isSelected, onSelect }: EmailCardProps) {
  const urgency = URGENCY_STYLES[email.urgency_score];
  const category = CATEGORY_STYLES[email.category];
  const actionTag = ACTION_TAG_META[email.action_tag];
  const status = STATUS_META[email.status];
  const urgent = isUrgentEmail(email);

  const urgentSurfaceClass =
    email.urgency_score === 'CRITICAL'
      ? isSelected
        ? 'bg-red-50/90 ring-2 ring-inset ring-red-400'
        : 'bg-red-50/45 hover:bg-red-50/80'
      : email.urgency_score === 'HIGH'
      ? isSelected
        ? 'bg-amber-50/90 ring-2 ring-inset ring-amber-400'
        : 'bg-amber-50/40 hover:bg-amber-50/75'
      : isSelected
      ? 'bg-indigo-50/70 ring-1 ring-inset ring-indigo-200'
      : 'bg-white hover:bg-slate-50/90';

  const messageHighlightClass =
    email.urgency_score === 'CRITICAL'
      ? 'border-red-200 bg-red-100/60 text-red-950'
      : 'border-amber-200 bg-amber-100/55 text-amber-950';

  return (
    <button
      type="button"
      onClick={() => onSelect(email)}
      className={`w-full text-left p-4 transition cursor-pointer ${urgency.border} ${urgentSurfaceClass}`}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide ${urgency.badge}`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${urgency.dot} ${
                email.urgency_score === 'CRITICAL' ? 'animate-ping' : ''
              }`}
            />
            {urgent ? `URGENT · ${urgency.label}` : urgency.label}
          </span>
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold ${category.className}`}
          >
            {category.label}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-mono font-medium ${actionTag.className}`}
          >
            <Sparkles className="h-2.5 w-2.5" />
            {actionTag.label}
          </span>
        </div>
        <span className="text-[11px] text-slate-400 shrink-0">
          {formatRelativeTime(email.created_at)}
        </span>
      </div>

      <h3 className="text-sm font-semibold text-slate-900 line-clamp-1">{email.subject}</h3>
      <p className="text-xs text-slate-500 mt-0.5 truncate">{email.sender}</p>

      {/* Highlighted urgent incoming message excerpt */}
      {urgent ? (
        <div className={`mt-2 rounded-lg border px-2.5 py-2 text-xs leading-relaxed ${messageHighlightClass}`}>
          <span className="font-bold uppercase tracking-wider text-[10px] mr-1.5">
            Urgent Msg:
          </span>
          <span className="line-clamp-2">{email.body}</span>
        </div>
      ) : (
        <p className="text-xs text-slate-600 mt-2 line-clamp-2 leading-relaxed">{email.summary}</p>
      )}

      <div className="mt-2.5 flex items-center justify-between">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${status.className}`}
        >
          {status.label}
        </span>
        {isSelected && (
          <span className="text-[11px] font-semibold text-indigo-600">Inspecting →</span>
        )}
      </div>
    </button>
  );
}

export function EmailQueue({
  emails,
  selectedId,
  loading,
  ownerEmail,
  onSelect,
  onRefresh,
}: EmailQueueProps) {
  const [filter, setFilter] = useState<FilterMode>('ALL');
  const [query, setQuery] = useState('');

  const filteredEmails = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return emails.filter((email) => {
      if (filter === 'URGENT' && !isUrgentEmail(email)) return false;
      if (filter === 'PENDING' && email.status !== 'pending_approval') return false;
      if (filter === 'CRITICAL' && email.urgency_score !== 'CRITICAL') return false;
      if (filter === 'APPROVED' && email.status !== 'approved') return false;

      if (!normalizedQuery) return true;
      return (
        email.subject.toLowerCase().includes(normalizedQuery) ||
        email.sender.toLowerCase().includes(normalizedQuery) ||
        email.body.toLowerCase().includes(normalizedQuery) ||
        email.summary.toLowerCase().includes(normalizedQuery) ||
        email.category.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [emails, filter, query]);

  const urgentEmails = useMemo(
    () => filteredEmails.filter((email) => isUrgentEmail(email)),
    [filteredEmails]
  );
  const standardEmails = useMemo(
    () => filteredEmails.filter((email) => !isUrgentEmail(email)),
    [filteredEmails]
  );

  const filterTabs: { id: FilterMode; label: string }[] = [
    { id: 'ALL', label: `All (${emails.length})` },
    {
      id: 'URGENT',
      label: `Urgent (${emails.filter((e) => isUrgentEmail(e)).length})`,
    },
    {
      id: 'PENDING',
      label: `Pending (${emails.filter((e) => e.status === 'pending_approval').length})`,
    },
    {
      id: 'CRITICAL',
      label: `Critical (${emails.filter((e) => e.urgency_score === 'CRITICAL').length})`,
    },
    {
      id: 'APPROVED',
      label: `Approved (${emails.filter((e) => e.status === 'approved').length})`,
    },
  ];

  return (
    <section
      aria-label="Live Incoming Triage Feed"
      className="bg-white rounded-2xl border border-slate-200/90 shadow-xs flex flex-col overflow-hidden h-[680px]"
    >
      <div className="px-5 py-4 border-b border-slate-200/80 space-y-3 bg-slate-50/70">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <h2 className="text-sm font-bold text-slate-900 tracking-tight">
                Live Incoming Triage Feed
              </h2>
            </div>
            {ownerEmail && (
              <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                Mailbox: <span className="font-medium text-slate-700">{ownerEmail}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            title="Refresh feed"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 transition disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Sync
          </button>
        </div>

        <div className="relative">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by sender, subject, message, or summary..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            const isUrgentTab = tab.id === 'URGENT' || tab.id === 'CRITICAL';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  active
                    ? isUrgentTab
                      ? 'bg-red-600 text-white'
                      : 'bg-slate-900 text-white'
                    : isUrgentTab
                    ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading && emails.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 p-8 text-center">
            <RefreshCw className="h-6 w-6 animate-spin mb-2 text-indigo-500" />
            <p className="text-sm font-medium text-slate-600">Loading your mailbox...</p>
          </div>
        ) : filteredEmails.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 p-8 text-center">
            <MailOpen className="h-8 w-8 mb-2 text-slate-300" />
            <p className="text-sm font-semibold text-slate-600">
              {emails.length === 0 ? 'No emails in this mailbox yet' : 'No matching emails'}
            </p>
            <p className="text-xs text-slate-400 mt-1 max-w-xs leading-relaxed">
              {emails.length === 0
                ? 'Click "Sync My Gmail", "+ Add Email", or "Simulate Incoming Batch" in the top bar to populate this signed-in account.'
                : 'Try clearing your search or switching filter tabs.'}
            </p>
          </div>
        ) : (
          <div>
            {/* Separated & Highlighted Urgent Emails Section */}
            {urgentEmails.length > 0 && (
              <div>
                <div className="sticky top-0 z-10 px-4 py-2 bg-red-50/95 border-y border-red-200 flex items-center justify-between backdrop-blur-xs">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-red-800">
                    <Flame className="h-3.5 w-3.5 text-red-600" />
                    Urgent Emails &amp; Priority Messages ({urgentEmails.length})
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-red-700">
                    <AlertTriangle className="h-3 w-3" />
                    Highlighted
                  </span>
                </div>
                <div className="divide-y divide-red-100">
                  {urgentEmails.map((email) => (
                    <EmailCard
                      key={email.id}
                      email={email}
                      isSelected={email.id === selectedId}
                      onSelect={onSelect}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Standard & Routine Emails Section */}
            {standardEmails.length > 0 && (
              <div>
                <div className="sticky top-0 z-10 px-4 py-2 bg-slate-100/95 border-y border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600 backdrop-blur-xs">
                  Other Triaged Emails ({standardEmails.length})
                </div>
                <div className="divide-y divide-slate-100">
                  {standardEmails.map((email) => (
                    <EmailCard
                      key={email.id}
                      email={email}
                      isSelected={email.id === selectedId}
                      onSelect={onSelect}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
