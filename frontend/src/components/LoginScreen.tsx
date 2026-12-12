import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  UserPlus,
  WifiOff,
  Zap,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';

interface LoginScreenProps {
  onEnterOfflineDemo: () => void;
}

export function LoginScreen({ onEnterOfflineDemo }: LoginScreenProps) {
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    if (!isSupabaseConfigured) {
      setErrorMessage(
        'Supabase environment variables are still placeholders in .env.local. Configure VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY or use Offline Safe-Fail Demo Mode below.'
      );
      return;
    }

    setLoading(true);
    if (authMode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorMessage(error.message);
      } else if (!data.session) {
        setInfoMessage(
          'Account created! Check your inbox to confirm your email (or confirm the user in Supabase Dashboard → Auth → Users), then sign in.'
        );
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        setErrorMessage(error.message);
      }
    }
    setLoading(false);
  };

  const handleGoogleGmailLogin = async () => {
    setErrorMessage(null);
    setInfoMessage(null);

    if (!isSupabaseConfigured) {
      setErrorMessage(
        'Supabase is not configured yet in .env.local. Configure Supabase first or use Offline Safe-Fail Demo Mode below.'
      );
      return;
    }

    setGoogleLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        scopes:
          'https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.compose',
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
        redirectTo: window.location.origin,
      },
    });
    if (error) {
      setErrorMessage(error.message);
      setGoogleLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setErrorMessage(null);
    setInfoMessage(null);

    if (!isSupabaseConfigured) {
      setErrorMessage(
        'Supabase is not configured yet in .env.local. Use "Launch Offline Safe-Fail Demo Mode" below to test the dashboard right away.'
      );
      return;
    }

    setDemoLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: 'demo@inboxcopilot.app',
      password: 'DemoPass123!',
    });
    if (error) {
      setErrorMessage(error.message);
    }
    setDemoLoading(false);
  };

  const busy = loading || demoLoading || googleLoading;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center px-4 py-10 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[640px] h-[360px] rounded-full bg-indigo-600/20 blur-3xl" />

      <div className="relative w-full max-w-md">
        <div className="flex flex-col items-center text-center mb-7">
          <div className="h-12 w-12 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg shadow-indigo-600/30 mb-4">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-white">InboxCopilot</h1>
          <p className="text-sm text-slate-400 mt-1">
            AI Executive Email Triage &amp; Human-in-the-Loop Execution OS
          </p>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl shadow-2xl p-6 sm:p-8 backdrop-blur">
          {!isSupabaseConfigured && (
            <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong className="font-semibold">Supabase not linked yet:</strong> Add{' '}
                <code className="text-amber-100">VITE_SUPABASE_URL</code> and{' '}
                <code className="text-amber-100">VITE_SUPABASE_ANON_KEY</code> in{' '}
                <code className="text-amber-100">frontend/.env.local</code>, or preview Offline Demo Mode below.
              </span>
            </div>
          )}

          {errorMessage && (
            <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-200 flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {infoMessage && (
            <div className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200 flex items-start gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{infoMessage}</span>
            </div>
          )}

          {/* Google Gmail OAuth Sign-In */}
          <button
            type="button"
            onClick={handleGoogleGmailLogin}
            disabled={busy}
            className="w-full rounded-xl bg-white hover:bg-slate-100 text-slate-900 px-4 py-2.5 text-sm font-semibold shadow-sm transition flex items-center justify-center gap-2.5 disabled:opacity-50 cursor-pointer mb-5"
          >
            <Mail className="h-4 w-4 text-rose-600" />
            {googleLoading ? 'Connecting Gmail...' : 'Continue with Google (Sync Real Gmail)'}
          </button>

          {/* Sign In / Create Account Tabs */}
          <div className="grid grid-cols-2 rounded-xl bg-slate-950/70 p-1 border border-slate-800 mb-4">
            <button
              type="button"
              onClick={() => {
                setAuthMode('signin');
                setErrorMessage(null);
              }}
              className={`rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                authMode === 'signin'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('signup');
                setErrorMessage(null);
              }}
              className={`rounded-lg py-1.5 text-xs font-semibold transition cursor-pointer ${
                authMode === 'signup'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-slate-300 mb-1.5">
                Your Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@gmail.com"
                  className="w-full rounded-xl bg-slate-950/80 border border-slate-700 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl bg-slate-950/80 border border-slate-700 pl-10 pr-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 px-4 py-2.5 text-sm font-semibold text-white transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {authMode === 'signup' && <UserPlus className="h-4 w-4" />}
              {loading
                ? authMode === 'signup'
                  ? 'Creating workspace...'
                  : 'Signing in...'
                : authMode === 'signup'
                ? 'Create Personal Mailbox'
                : 'Sign In'}
            </button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-800" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-slate-900 px-3 text-slate-500 font-medium tracking-wider">
                Judge Fast-Track
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDemoLogin}
            disabled={busy}
            className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Zap className="h-4 w-4" />
            {demoLoading ? 'Signing into Demo Workspace...' : 'One-Click Demo Login'}
          </button>
          <p className="mt-2 text-center text-[11px] text-slate-400">
            Pre-seeded demo account (<code className="text-slate-300">demo@inboxcopilot.app</code>)
          </p>

          <div className="mt-5 pt-4 border-t border-slate-800/80">
            <button
              type="button"
              onClick={onEnterOfflineDemo}
              className="w-full rounded-xl border border-slate-700/80 bg-slate-950/60 hover:bg-slate-800/80 px-4 py-2.5 text-xs font-medium text-slate-300 transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <WifiOff className="h-3.5 w-3.5 text-amber-400" />
              Launch Offline Safe-Fail Demo Mode (No Backend Needed)
            </button>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          <span>Per-Mailbox Isolation via Supabase RLS &amp; Human-in-the-Loop Guardrails</span>
        </div>
      </div>
    </div>
  );
}
