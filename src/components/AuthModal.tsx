import { useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Loader2,
  LogIn,
  LogOut,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import ranceLogoImg from '../assets/images/rance_logo_emblem_1795804036901.jpg';

export function AuthModal() {
  const {
    authOpen,
    setAuthOpen,
    authUser,
    authLoading,
    cloudSyncStatus,
    cloudCodeRunsCount,
    signInPrivateAccount,
    signOutPrivateAccount,
    state,
  } = useApp();

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!authOpen) return null;

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await signInPrivateAccount();
      setAuthOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or blocked by popup settings.';
      if (msg.includes('popup-closed-by-user')) {
        setErrorMsg('Sign-in window was closed. Click the button again whenever you are ready.');
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await signOutPrivateAccount();
      setAuthOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not sign out right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rance-auth-title"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm"
        onClick={() => setAuthOpen(false)}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md bg-[#130b2c] text-slate-100 rounded-2xl border border-violet-400/25 shadow-2xl shadow-violet-950/70 overflow-hidden">
        {/* Header */}
        <div className="bg-[#0a0518] text-white px-6 py-5 flex items-start justify-between gap-3 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-black border border-amber-400/45 overflow-hidden shrink-0">
              <img
                src={ranceLogoImg}
                alt="Rance emblem"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover scale-110"
              />
            </div>
            <div>
              <h2 id="rance-auth-title" className="font-display font-bold text-lg text-white">
                {authUser ? 'Your Private Rance Account' : 'Log In or Sign Up — Rance'}
              </h2>
              <p className="text-xs text-amber-300 mt-0.5">
                LEARN · BUILD · GROW · 100% Free Cloud Save
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAuthOpen(false)}
            aria-label="Close account modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {authUser ? (
            <>
              <div className="flex items-center gap-3.5 p-4 rounded-xl bg-[#1a113a] border border-white/10">
                {authUser.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt={authUser.displayName || 'Student profile'}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full border border-violet-400/40 object-cover shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full rance-cta-gradient text-white font-display font-bold text-base flex items-center justify-center shrink-0">
                    {(authUser.displayName || authUser.email || 'R')[0].toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">
                    {authUser.displayName || 'Rance Student'}
                  </p>
                  <p className="text-xs text-slate-400 truncate">{authUser.email}</p>
                  <p className="text-[11px] font-medium text-emerald-300 mt-0.5 inline-flex items-center gap-1">
                    <Cloud className="w-3 h-3" aria-hidden="true" />
                    <span>
                      {cloudSyncStatus === 'synced'
                        ? 'Private Cloud Sync Active'
                        : cloudSyncStatus === 'syncing'
                          ? 'Syncing to your private vault...'
                          : 'Connected to Rance Cloud'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#1a113a] border border-white/10">
                  <p className="text-slate-400">Proof Vault Items</p>
                  <p className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                    {state.ledger.length}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#1a113a] border border-white/10">
                  <p className="text-slate-400">Saved Code Runs</p>
                  <p className="font-mono text-lg font-bold text-white tabular-nums mt-0.5">
                    {cloudCodeRunsCount}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setAuthOpen(false)}
                  className="flex-1 px-4 py-2.5 text-xs font-semibold text-white rance-cta-gradient rounded-xl transition-all"
                >
                  Back to Rance
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSignOut}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-rose-300 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 rounded-xl transition-colors disabled:opacity-50"
                >
                  {busy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>Sign Out</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <p className="text-sm font-semibold text-white">
                  Create your private Rance account in one click.
                </p>
                <p>
                  Everything in your workspace — your classes, Proof Vault receipts, Python/C++/C/Lua/Java
                  coding runs, and AI Mentor progress — is locked strictly to your private account.
                </p>
              </div>

              <ul className="space-y-2.5 text-xs text-slate-200">
                <li className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span>100% Free right now — no credit card, no paywalls</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-violet-400 shrink-0" aria-hidden="true" />
                  <span>Private database rules — only you can read or edit your data</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <UserCheck className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
                  <span>Sync across devices &amp; keep your XP streak forever</span>
                </li>
              </ul>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/30 text-xs text-rose-200">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={busy || authLoading}
                  onClick={handleGoogleSignIn}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 text-sm font-semibold text-white rance-cta-gradient rounded-xl shadow-lg shadow-fuchsia-600/25 transition-all disabled:opacity-60"
                >
                  {busy || authLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>Sign Up / Log In with Google</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAuthOpen(false)}
                  className="w-full px-4 py-2.5 text-xs font-medium text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-colors"
                >
                  Continue as Guest (Local Preview Only)
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
