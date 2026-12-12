import { useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  FileJson,
  Flame,
  Mail,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  ACTION_TAG_META,
  CATEGORY_STYLES,
  STATUS_META,
  URGENCY_STYLES,
  formatRelativeTime,
} from '../lib/triageStyles';
import type { TriagedEmail } from '../types/email';

interface ApprovalCardProps {
  email: TriagedEmail | null;
  saving: boolean;
  onApprove: (emailId: string, editedReply: string) => Promise<void>;
  onReject: (emailId: string) => Promise<void>;
}

export function ApprovalCard({ email, saving, onApprove, onReject }: ApprovalCardProps) {
  if (!email) {
    return (
      <section
        aria-label="Human-in-the-Loop Inspector"
        className="bg-white rounded-2xl border border-slate-200/90 shadow-xs h-[680px] flex flex-col items-center justify-center text-center p-8"
      >
        <div className="h-12 w-12 rounded-2xl bg-slate-100 flex items-center justify-center mb-3">
          <Mail className="h-6 w-6 text-slate-400" />
        </div>
        <h2 className="text-base font-bold text-slate-800">Select an Email to Inspect</h2>
        <p className="text-xs text-slate-500 mt-1.5 max-w-sm leading-relaxed">
          Click any card in the Live Incoming Triage Feed to inspect AI-extracted entities, edit the drafted reply, and approve downstream execution.
        </p>
      </section>
    );
  }

  return (
    <ApprovalInspector
      key={`${email.id}:${email.suggested_reply}`}
      email={email}
      saving={saving}
      onApprove={onApprove}
      onReject={onReject}
    />
  );
}

interface ApprovalInspectorProps {
  email: TriagedEmail;
  saving: boolean;
  onApprove: (emailId: string, editedReply: string) => Promise<void>;
  onReject: (emailId: string) => Promise<void>;
}

function ApprovalInspector({ email, saving, onApprove, onReject }: ApprovalInspectorProps) {
  const [editedReply, setEditedReply] = useState(email.suggested_reply ?? '');
  const [copiedJson, setCopiedJson] = useState(false);

  const urgency = URGENCY_STYLES[email.urgency_score];
  const category = CATEGORY_STYLES[email.category];
  const actionTag = ACTION_TAG_META[email.action_tag];
  const status = STATUS_META[email.status];
  const isCritical = email.urgency_score === 'CRITICAL';
  const isHigh = email.urgency_score === 'HIGH';
  const isUrgent = isCritical || isHigh;

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(email.extracted_entities ?? {}, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  };

  return (
    <section
      aria-label="Human-in-the-Loop Inspector and Approval Panel"
      className={`bg-white rounded-2xl border shadow-xs flex flex-col overflow-hidden h-[680px] ${
        isCritical
          ? 'border-red-300 ring-1 ring-red-200'
          : isHigh
          ? 'border-amber-300 ring-1 ring-amber-200'
          : 'border-slate-200/90'
      }`}
    >
      {/* Urgent Highlight Banner */}
      {isUrgent && (
        <div
          className={`px-6 py-2.5 flex items-center justify-between gap-2 text-xs font-bold ${
            isCritical
              ? 'bg-red-600 text-white'
              : 'bg-amber-500 text-amber-950'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {isCritical ? <Flame className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            {isCritical
              ? 'CRITICAL URGENT EMAIL — IMMEDIATE EXECUTIVE ACTION RECOMMENDED'
              : 'HIGH PRIORITY URGENT EMAIL — PROMPT RESPONSE ADVISED'}
          </span>
          <span className="text-[11px] uppercase tracking-wider opacity-90">
            {email.category}
          </span>
        </div>
      )}

      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200/80 bg-slate-50/70">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${urgency.badge}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${urgency.dot}`} />
              {urgency.label}
            </span>
            <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${category.className}`}>
              {category.label}
            </span>
            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${status.className}`}>
              {status.label}
            </span>
          </div>
          <span className="text-xs text-slate-400">
            Received {formatRelativeTime(email.created_at)}
          </span>
        </div>

        <h2 className="text-base font-bold text-slate-900 leading-snug">{email.subject}</h2>
        <p className="text-xs text-slate-500 mt-1">
          From: <span className="font-medium text-slate-700">{email.sender}</span>
        </p>
      </div>

      {/* Scrollable Inspector Body */}
      <div className="flex-1 overflow-y-auto p-6 space-y-5">
        {/* AI Decision Breakdown */}
        <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bot className="h-4 w-4 text-indigo-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-950">
                AI Decision Breakdown
              </h3>
            </div>
            <span className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-[11px] font-mono font-semibold ${actionTag.className}`}>
              <Sparkles className="h-3 w-3" />
              action_tag: {actionTag.label}
            </span>
          </div>

          <p className="text-sm text-slate-700 leading-relaxed">{email.summary}</p>

          <div className="rounded-xl bg-slate-900 text-slate-100 overflow-hidden border border-slate-800">
            <div className="flex items-center justify-between px-3.5 py-2 bg-slate-950/70 border-b border-slate-800">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-slate-300">
                <FileJson className="h-3.5 w-3.5 text-indigo-400" />
                extracted_entities
              </div>
              <button
                type="button"
                onClick={handleCopyJson}
                className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white transition cursor-pointer"
              >
                {copiedJson ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy JSON
                  </>
                )}
              </button>
            </div>
            <pre className="p-3.5 text-xs font-mono text-emerald-300 overflow-x-auto leading-relaxed">
              {JSON.stringify(email.extracted_entities ?? {}, null, 2)}
            </pre>
          </div>
        </div>

        {/* Original Email Message (Highlighted when Urgent) */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3
              className={`text-xs font-bold uppercase tracking-wider ${
                isCritical
                  ? 'text-red-700'
                  : isHigh
                  ? 'text-amber-800'
                  : 'text-slate-500'
              }`}
            >
              {isUrgent ? 'Highlighted Urgent Email Message' : 'Original Email Message'}
            </h3>
            {isUrgent && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                  isCritical
                    ? 'bg-red-100 text-red-700 border border-red-300'
                    : 'bg-amber-100 text-amber-800 border border-amber-300'
                }`}
              >
                <AlertTriangle className="h-3 w-3" />
                Urgent Content
              </span>
            )}
          </div>
          <div
            className={`rounded-xl border p-4 text-xs whitespace-pre-wrap leading-relaxed max-h-44 overflow-y-auto ${
              isCritical
                ? 'border-red-300 bg-red-50/80 text-red-950 font-medium shadow-2xs'
                : isHigh
                ? 'border-amber-300 bg-amber-50/80 text-amber-950 font-medium shadow-2xs'
                : 'border-slate-200 bg-slate-50 text-slate-700'
            }`}
          >
            {email.body}
          </div>
        </div>

        {/* Editable Draft Reply */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label
              htmlFor="suggested-reply-textarea"
              className="text-xs font-bold uppercase tracking-wider text-slate-500"
            >
              Editable Draft Reply
            </label>
            <span className="text-[11px] text-slate-400">
              Saved to <code className="text-slate-600">suggested_reply</code> on approval
            </span>
          </div>
          <textarea
            id="suggested-reply-textarea"
            rows={5}
            value={editedReply}
            onChange={(e) => setEditedReply(e.target.value)}
            placeholder="No reply drafted (e.g. newsletter/noise). Add a custom response if needed..."
            className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 leading-relaxed"
          />
        </div>
      </div>

      {/* Footer Actions */}
      <div className="px-6 py-4 border-t border-slate-200/80 bg-slate-50/80 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">
          Approving updates Postgres &amp; triggers downstream webhook automation (Sheets / Gmail / Slack).
        </p>

        <div className="flex items-center gap-2.5 ml-auto">
          <button
            type="button"
            disabled={saving || email.status === 'rejected'}
            onClick={() => onReject(email.id)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <XCircle className="h-4 w-4" />
            {email.status === 'rejected' ? 'Rejected' : 'Reject'}
          </button>

          <button
            type="button"
            disabled={saving || email.status === 'approved'}
            onClick={() => onApprove(email.id, editedReply)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-emerald-600/20 transition disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            {email.status === 'approved' ? (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Approved &amp; Executed
              </>
            ) : (
              <>
                <Send className="h-3.5 w-3.5" />
                {saving ? 'Executing...' : 'Approve & Execute'}
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
