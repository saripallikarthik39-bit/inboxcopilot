import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  CheckCircle2,
  Flame,
  LogOut,
  MailPlus,
  Radio,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { ApprovalCard } from './components/ApprovalCard';
import { EmailQueue } from './components/EmailQueue';
import { LoginScreen } from './components/LoginScreen';
import { MetricsBar } from './components/MetricsBar';
import {
  MOCK_EMAILS,
  SIMULATED_BATCH_PAYLOAD,
  createSimulatedTriagedEmails,
} from './data/mockEmails';
import {
  getIngestEdgeFunctionUrl,
  getSyncGmailEdgeFunctionUrl,
  isSupabaseConfigured,
  supabase,
} from './lib/supabaseClient';
import type { TriagedEmail } from './types/email';

interface ToastBanner {
  type: 'success' | 'info' | 'error';
  message: string;
}

const GMAIL_TOKEN_STORAGE_KEY = 'inboxcopilot_gmail_provider_token';

function readStoredGmailToken(): string | null {
  try {
    return window.sessionStorage.getItem(GMAIL_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredGmailToken(token: string | null) {
  try {
    if (token) {
      window.sessionStorage.setItem(GMAIL_TOKEN_STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(GMAIL_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [offlineDemoBypass, setOfflineDemoBypass] = useState(false);
  const [gmailProviderToken, setGmailProviderToken] = useState<string | null>(readStoredGmailToken);

  const [safeFailMode, setSafeFailMode] = useState(false);
  const [emails, setEmails] = useState<TriagedEmail[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [feedLoading, setFeedLoading] = useState(false);
  const [savingAction, setSavingAction] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [syncingGmail, setSyncingGmail] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [customSender, setCustomSender] = useState('');
  const [customSubject, setCustomSubject] = useState('');
  const [customBody, setCustomBody] = useState('');
  const [addingCustom, setAddingCustom] = useState(false);
  const [toast, setToast] = useState<ToastBanner | null>(null);

  const autoSyncedSessionRef = useRef<string | null>(null);

  const showToast = useCallback((type: ToastBanner['type'], message: string) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Phase 3: Session Guard + capture Google OAuth provider_token when present
  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        const currentSession = data.session ?? null;
        setSession(currentSession);
        if (currentSession?.provider_token) {
          setGmailProviderToken(currentSession.provider_token);
          writeStoredGmailToken(currentSession.provider_token);
        }
        setAuthLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        setAuthLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession) {
        setOfflineDemoBypass(false);
        if (nextSession.provider_token) {
          setGmailProviderToken(nextSession.provider_token);
          writeStoredGmailToken(nextSession.provider_token);
        }
      } else {
        setGmailProviderToken(null);
        writeStoredGmailToken(null);
        autoSyncedSessionRef.current = null;
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const fetchEmails = useCallback(async () => {
    if (safeFailMode || !isSupabaseConfigured) {
      setEmails((prev) => (prev.length > 0 ? prev : MOCK_EMAILS));
      return;
    }

    setFeedLoading(true);
    const { data, error } = await supabase
      .from('emails')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      showToast('error', `Failed to load emails: ${error.message}`);
    } else if (data) {
      const typedRows = data as TriagedEmail[];
      setEmails(typedRows);
      setSelectedId((prev) => prev ?? typedRows[0]?.id ?? null);
    }
    setFeedLoading(false);
  }, [safeFailMode, showToast]);

  const handleSyncGmail = useCallback(async () => {
    if (!session?.access_token || !gmailProviderToken) {
      showToast(
        'info',
        'Sign in with "Continue with Google (Sync Real Gmail)" to pull your live Gmail inbox.'
      );
      return;
    }

    setSyncingGmail(true);
    try {
      const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '';
      const res = await fetch(getSyncGmailEdgeFunctionUrl(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
          ...(anonKey ? { apikey: anonKey } : {}),
        },
        body: JSON.stringify({
          provider_token: gmailProviderToken,
          max_results: 10,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `HTTP ${res.status}`);
      }

      await fetchEmails();
      showToast(
        'success',
        `Gmail synced for ${session.user.email}: ${data.synced_count ?? 0} new email(s) triaged.`
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown sync error';
      showToast('error', `Gmail sync failed: ${message}`);
    } finally {
      setSyncingGmail(false);
    }
  }, [session, gmailProviderToken, fetchEmails, showToast]);

  // Phase 4: Fetch initial rows for this signed-in user + subscribe to Supabase Realtime
  useEffect(() => {
    if (!session || safeFailMode || !isSupabaseConfigured) return;

    let active = true;

    supabase
      .from('emails')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          showToast('error', `Failed to load emails: ${error.message}`);
          return;
        }
        if (data) {
          const typedRows = data as TriagedEmail[];
          setEmails(typedRows);
          setSelectedId((prev) => prev ?? typedRows[0]?.id ?? null);
        }
      });

    const channel = supabase
      .channel('realtime-emails')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'emails' },
        () => {
          fetchEmails();
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [session, safeFailMode, fetchEmails, showToast]);

  // Automatically sync real Gmail messages once when a user signs in via Google OAuth
  useEffect(() => {
    if (
      !session?.access_token ||
      !gmailProviderToken ||
      safeFailMode ||
      !isSupabaseConfigured
    ) {
      return;
    }
    if (autoSyncedSessionRef.current === session.user.id) return;
    autoSyncedSessionRef.current = session.user.id;
    Promise.resolve().then(() => handleSyncGmail());
  }, [session, gmailProviderToken, safeFailMode, handleSyncGmail]);

  const handleToggleSafeFailMode = () => {
    setSafeFailMode((prev) => {
      const next = !prev;
      if (next) {
        setEmails(MOCK_EMAILS);
        setSelectedId(MOCK_EMAILS[0]?.id ?? null);
        showToast('info', 'Safe-Fail Demo Mode enabled — using local resilient mock dataset.');
      } else {
        showToast('info', 'Switched back to Live Supabase Mode.');
      }
      return next;
    });
  };

  const handleApprove = async (emailId: string, editedReply: string) => {
    setSavingAction(true);

    if (safeFailMode || !isSupabaseConfigured) {
      setEmails((prev) =>
        prev.map((item) =>
          item.id === emailId
            ? { ...item, status: 'approved', suggested_reply: editedReply }
            : item
        )
      );
      showToast('success', 'Approved locally (Safe-Fail Demo Mode). Downstream execution simulated.');
      setSavingAction(false);
      return;
    }

    const { error } = await supabase
      .from('emails')
      .update({
        status: 'approved',
        suggested_reply: editedReply,
      })
      .eq('id', emailId);

    if (error) {
      showToast('error', `Approval failed: ${error.message}`);
    } else {
      setEmails((prev) =>
        prev.map((item) =>
          item.id === emailId
            ? { ...item, status: 'approved', suggested_reply: editedReply }
            : item
        )
      );
      showToast('success', 'Approved & executed! Database webhook triggered.');
    }
    setSavingAction(false);
  };

  const handleReject = async (emailId: string) => {
    setSavingAction(true);

    if (safeFailMode || !isSupabaseConfigured) {
      setEmails((prev) =>
        prev.map((item) => (item.id === emailId ? { ...item, status: 'rejected' } : item))
      );
      showToast('info', 'Email marked as rejected (Safe-Fail Demo Mode).');
      setSavingAction(false);
      return;
    }

    const { error } = await supabase
      .from('emails')
      .update({ status: 'rejected' })
      .eq('id', emailId);

    if (error) {
      showToast('error', `Reject failed: ${error.message}`);
    } else {
      setEmails((prev) =>
        prev.map((item) => (item.id === emailId ? { ...item, status: 'rejected' } : item))
      );
      showToast('info', 'Email marked as rejected.');
    }
    setSavingAction(false);
  };

  const ingestEmailsForCurrentUser = async (
    items: { sender: string; subject: string; body: string }[]
  ) => {
    const ingestUrl = getIngestEdgeFunctionUrl();
    const accessToken = session?.access_token;
    const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '';

    const responses = await Promise.all(
      items.map((payload) =>
        fetch(ingestUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
            ...(anonKey ? { apikey: anonKey } : {}),
          },
          body: JSON.stringify({
            ...payload,
            owner_email: session?.user?.email,
            user_id: session?.user?.id,
          }),
        })
      )
    );

    const failedCount = responses.filter((res) => !res.ok).length;
    if (failedCount > 0) {
      throw new Error(`${failedCount} of ${responses.length} ingest requests failed.`);
    }
  };

  const handleSimulateBatch = async () => {
    setSimulating(true);

    if (safeFailMode || !isSupabaseConfigured) {
      const simulated = createSimulatedTriagedEmails();
      setEmails((prev) => [...simulated, ...prev]);
      setSelectedId(simulated[0].id);
      showToast('success', 'Simulated 3 incoming emails locally (Safe-Fail Demo Mode).');
      setSimulating(false);
      return;
    }

    try {
      await ingestEmailsForCurrentUser(SIMULATED_BATCH_PAYLOAD);
      await fetchEmails();
      showToast(
        'success',
        `Simulated 3 incoming emails for ${session?.user?.email ?? 'your mailbox'}!`
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      showToast(
        'error',
        `Edge Function error (${message}). Tip: Toggle Safe-Fail Demo Mode for live stage resilience.`
      );
    } finally {
      setSimulating(false);
    }
  };

  const handleAddCustomEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!customSender.trim() || !customSubject.trim() || !customBody.trim()) return;

    setAddingCustom(true);
    try {
      if (safeFailMode || !isSupabaseConfigured) {
        const lower = `${customSubject} ${customBody}`.toLowerCase();
        const isCritical = lower.includes('urgent') || lower.includes('overdue') || lower.includes('critical');
        const created: TriagedEmail = {
          id: `custom-${Date.now()}`,
          owner_email: session?.user?.email ?? 'demo@inboxcopilot.app',
          sender: customSender.trim(),
          subject: customSubject.trim(),
          body: customBody.trim(),
          urgency_score: isCritical ? 'CRITICAL' : 'HIGH',
          category: lower.includes('invoice') ? 'Billing' : 'Support',
          action_tag: isCritical ? 'flag_VIP' : 'auto_draft',
          summary: `Incoming message from ${customSender.trim()} regarding "${customSubject.trim()}".`,
          suggested_reply: `Hi,\n\nThank you for your email regarding "${customSubject.trim()}". I am reviewing this right away and will follow up shortly.\n\nBest regards`,
          extracted_entities: { sender: customSender.trim() },
          status: 'pending_approval',
          created_at: new Date().toISOString(),
        };
        setEmails((prev) => [created, ...prev]);
        setSelectedId(created.id);
      } else {
        await ingestEmailsForCurrentUser([
          {
            sender: customSender.trim(),
            subject: customSubject.trim(),
            body: customBody.trim(),
          },
        ]);
        await fetchEmails();
      }

      setCustomSender('');
      setCustomSubject('');
      setCustomBody('');
      setShowAddModal(false);
      showToast('success', 'Email triaged and added to your personal mailbox!');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to add email';
      showToast('error', message);
    } finally {
      setAddingCustom(false);
    }
  };

  const handleSignOut = async () => {
    writeStoredGmailToken(null);
    setGmailProviderToken(null);
    autoSyncedSessionRef.current = null;
    if (offlineDemoBypass) {
      setOfflineDemoBypass(false);
      setSafeFailMode(false);
      setEmails([]);
      setSelectedId(null);
      return;
    }
    await supabase.auth.signOut();
    setEmails([]);
    setSelectedId(null);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Sparkles className="h-5 w-5 text-indigo-400 animate-pulse" />
          Checking session...
        </div>
      </div>
    );
  }

  if (!session && !offlineDemoBypass) {
    return (
      <LoginScreen
        onEnterOfflineDemo={() => {
          setOfflineDemoBypass(true);
          setSafeFailMode(true);
          setEmails(MOCK_EMAILS);
          setSelectedId(MOCK_EMAILS[0]?.id ?? null);
        }}
      />
    );
  }

  const activeAccountEmail = session?.user?.email ?? 'demo@inboxcopilot.app (Offline Preview)';
  const selectedEmail = emails.find((item) => item.id === selectedId) ?? emails[0] ?? null;
  const urgentPendingEmails = emails.filter(
    (item) =>
      (item.urgency_score === 'CRITICAL' || item.urgency_score === 'HIGH') &&
      item.status === 'pending_approval'
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Executive Navigation Bar */}
      <header className="sticky top-0 z-30 bg-slate-950 text-white border-b border-slate-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md shadow-indigo-600/30 shrink-0">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight">InboxCopilot</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    safeFailMode
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  }`}
                >
                  <Radio className="h-2.5 w-2.5" />
                  {safeFailMode ? 'Safe-Fail Demo' : 'Realtime Live'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">{activeAccountEmail}</p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2">
            {gmailProviderToken && !safeFailMode && (
              <button
                type="button"
                onClick={handleSyncGmail}
                disabled={syncingGmail}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-semibold text-white transition disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncingGmail ? 'animate-spin' : ''}`} />
                <span className="hidden md:inline">{syncingGmail ? 'Syncing Gmail...' : 'Sync My Gmail'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 transition cursor-pointer"
            >
              <MailPlus className="h-3.5 w-3.5 text-indigo-400" />
              <span className="hidden sm:inline">Add Email</span>
            </button>

            <button
              type="button"
              onClick={handleSimulateBatch}
              disabled={simulating}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-3 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/30 transition disabled:opacity-50 cursor-pointer"
            >
              <Zap className={`h-3.5 w-3.5 ${simulating ? 'animate-pulse' : ''}`} />
              <span className="hidden lg:inline">
                {simulating ? 'Simulating...' : 'Simulate Incoming Batch'}
              </span>
              <span className="lg:hidden">{simulating ? '...' : 'Simulate'}</span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={safeFailMode}
              onClick={handleToggleSafeFailMode}
              className={`inline-flex items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-medium transition cursor-pointer ${
                safeFailMode
                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">Safe-Fail Demo Mode</span>
              <span
                className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition ${
                  safeFailMode ? 'bg-amber-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`h-3 w-3 rounded-full bg-white transition-transform ${
                    safeFailMode ? 'translate-x-3' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-300 transition cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div
            className={`rounded-xl px-4 py-2.5 text-xs font-medium flex items-center gap-2 border ${
              toast.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : toast.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-indigo-50 border-indigo-200 text-indigo-800'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* Main 3-Zone Dashboard */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {/* Highlighted Urgent Fires Banner */}
        {urgentPendingEmails.length > 0 && (
          <div className="rounded-2xl border border-red-300 bg-red-50/90 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0">
                <Flame className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-red-800">
                  {urgentPendingEmails.length} Urgent Email{urgentPendingEmails.length > 1 ? 's' : ''} Requiring Action
                </p>
                <p className="text-xs text-red-900 truncate">
                  Top urgent: <span className="font-semibold">{urgentPendingEmails[0].subject}</span> —{' '}
                  {urgentPendingEmails[0].body.slice(0, 110)}...
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedId(urgentPendingEmails[0].id)}
              className="rounded-xl bg-red-600 hover:bg-red-500 px-3.5 py-2 text-xs font-semibold text-white transition cursor-pointer shrink-0"
            >
              Inspect Top Urgent →
            </button>
          </div>
        )}

        {/* Zone 1: Executive KPI Metrics Bar */}
        <MetricsBar emails={emails} />

        {/* Zone 2 & Zone 3 Split Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5">
            <EmailQueue
              emails={emails}
              selectedId={selectedEmail?.id ?? null}
              loading={feedLoading}
              ownerEmail={session?.user?.email ?? null}
              onSelect={(email) => setSelectedId(email.id)}
              onRefresh={fetchEmails}
            />
          </div>
          <div className="lg:col-span-7">
            <ApprovalCard
              email={selectedEmail}
              saving={savingAction}
              onApprove={handleApprove}
              onReject={handleReject}
            />
          </div>
        </div>
      </main>

      {/* Add Custom Email Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Add Email to Your Mailbox</h2>
                <p className="text-xs text-slate-500">
                  Triaged by AI and saved privately to <span className="font-medium">{activeAccountEmail}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddCustomEmail} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">From (Sender)</label>
                <input
                  type="text"
                  required
                  value={customSender}
                  onChange={(e) => setCustomSender(e.target.value)}
                  placeholder="billing@vendor.com"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  placeholder="URGENT: Overdue Invoice #9921 (₹85,000)"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Message Body</label>
                <textarea
                  rows={4}
                  required
                  value={customBody}
                  onChange={(e) => setCustomBody(e.target.value)}
                  placeholder="Paste the email message content here..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingCustom}
                  className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
                >
                  {addingCustom ? 'Triaging...' : 'Triage & Add Email'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
