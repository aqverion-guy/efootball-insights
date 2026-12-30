import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Lock, LogIn, Mail, User, UserPlus, X } from 'lucide-react';
import { loginWithEmail, registerWithEmail } from '../lib/firebase.ts';
import { isStandaloneMode } from '../lib/localLeagueStore.ts';
import type { AuthProfile } from '../types/league.ts';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (profile: AuthProfile) => void;
  onGoogleSignIn: () => Promise<void>;
  googleLoading?: boolean;
}

export function AuthModal({
  open,
  onClose,
  onAuthenticated,
  onGoogleSignIn,
  googleLoading = false,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const standalone = isStandaloneMode();

  const resetForm = () => {
    setError(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'signup') {
      if (displayName.trim().length < 2) {
        setError('Please enter your display name (at least 2 characters).');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setBusy(true);
    try {
      const profile =
        mode === 'signup'
          ? await registerWithEmail(displayName.trim(), email.trim(), password)
          : await loginWithEmail(email.trim(), password);
      onAuthenticated(profile);
      resetForm();
      setDisplayName('');
      setEmail('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="auth-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-md rounded-2xl bg-[#101016] border border-white/15 p-6 sm:p-7 shadow-2xl space-y-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="auth-modal-title"
                  className="font-display text-xl font-bold text-white"
                >
                  {mode === 'login' ? 'Sign In to Morden Football' : 'Create Your Account'}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {mode === 'login'
                    ? 'Access your player profile and submit league matches.'
                    : 'Join Morden Football as a player. Admin controls stay owner-only.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close sign in dialog"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#050507] border border-white/10">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  resetForm();
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  mode === 'login'
                    ? 'bg-[#ff2a3a] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  resetForm();
                }}
                className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                  mode === 'signup'
                    ? 'bg-[#ff2a3a] text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                Create Account
              </button>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === 'signup' && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">Display Name</span>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={50}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your player name"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#ff2a3a]/45"
                    />
                  </div>
                </label>
              )}

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Email</span>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#ff2a3a]/45"
                  />
                </div>
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-medium text-slate-300">Password</span>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={mode === 'signup' ? 8 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter password'}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#ff2a3a]/45"
                  />
                </div>
              </label>

              {mode === 'signup' && (
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-slate-300">Confirm Password</span>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      autoComplete="new-password"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#050507] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#ff2a3a]/45"
                    />
                  </div>
                </label>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl bg-[#ff2a3a] hover:bg-[#ff4757] text-white text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {busy
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
              </button>
            </form>

            {!standalone && (
              <>
                <div className="relative flex items-center gap-3 text-[11px] text-slate-500">
                  <span className="flex-1 h-px bg-white/10" />
                  <span>or</span>
                  <span className="flex-1 h-px bg-white/10" />
                </div>
                <button
                  type="button"
                  disabled={googleLoading || busy}
                  onClick={async () => {
                    setError(null);
                    try {
                      await onGoogleSignIn();
                      onClose();
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Google sign-in failed.');
                    }
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#14141b] hover:bg-[#15223b] border border-white/15 text-sm font-medium text-white transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.4c-.2 1.3-1.6 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                    />
                  </svg>
                  {googleLoading ? 'Connecting...' : 'Continue with Google'}
                </button>
              </>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
