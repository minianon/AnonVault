/* Owner sign-in. The data tables only answer to the owner's Supabase
   account (migration 010), so each device signs in once; the session is
   kept on the device and the PIN screen stays as the everyday quick lock. */

import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { getSupabaseClient } from '../services/supabase';
import Logo from './Logo';

export default function AuthGate({ children }) {
  const client = getSupabaseClient();
  // No Supabase configured: the app runs local-only, nothing to sign in to.
  const [state, setState] = useState(client ? 'checking' : 'in');

  useEffect(() => {
    if (!client) return;
    client.auth.getSession().then(({ data }) => setState(data.session ? 'in' : 'out'));
    const { data: sub } = client.auth.onAuthStateChange((_e, session) => setState(session ? 'in' : 'out'));
    return () => sub.subscription.unsubscribe();
  }, [client]);

  if (state === 'in') return children;
  if (state === 'checking') return <div className="lock-screen w-screen h-[100dvh]" />;
  return <SignInScreen client={client} />;
}

function SignInScreen({ client }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async e => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: err } = await client.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) setError(err.message || 'Could not sign in.');
  };

  return (
    <div className="lock-screen w-screen h-[100dvh] relative overflow-hidden flex flex-col">
      <div className="lock-aurora" aria-hidden="true"><span /><span /></div>
      <div className="lock-noise" aria-hidden="true" />
      <div className="relative flex items-center gap-2.5 px-5 sm:px-8 h-14 shrink-0">
        <Logo size={20} />
        <span className="text-[14px] text-slate-200 font-semibold tracking-[-0.01em]">AnonVault</span>
      </div>
      <div className="relative flex-1 flex items-center justify-center px-5">
        <form onSubmit={submit} className="lock-card w-full max-w-[380px] rounded-[28px] px-6 py-7 sm:px-8 flex flex-col items-center">
          <div className="mb-4 w-12 h-12 rounded-full flex items-center justify-center bg-white/[0.06] text-slate-200">
            <Lock size={20} strokeWidth={1.8} />
          </div>
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-slate-50">Sign in</h1>
          <p className="mt-1 text-[13px] text-slate-500 text-center">Once per device. After this, your passcode unlocks it.</p>
          <label className="w-full mt-6">
            <span className="block text-[12px] text-slate-400 mb-1.5">Email</span>
            <input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)}
              className="input-premium w-full h-10 px-3 rounded-lg text-[14px]" />
          </label>
          <label className="w-full mt-3">
            <span className="block text-[12px] text-slate-400 mb-1.5">Password</span>
            <input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)}
              className="input-premium w-full h-10 px-3 rounded-lg text-[14px]" />
          </label>
          <p aria-live="polite" className="w-full min-h-[20px] mt-2 text-[13px] text-rose-400">{error}</p>
          <button type="submit" disabled={busy} className="btn-primary w-full h-10 mt-2 rounded-lg text-[14px] cursor-pointer disabled:opacity-60">
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
