/* "Changes only on this device" bar. Every service keeps the changes that
   haven't reached Supabase yet under a localStorage key ending in "pending"
   (an { id: op } map or an array of ids). The one-time toast used to be the
   only sign of a stuck change, which is how items went missing on other
   devices without anyone noticing. */

import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { pendingBySection } from '../services/syncStatus';
import { getSupabaseClient } from '../services/supabase';

export default function SyncBar({ onRetry }) {
  const [stuck, setStuck] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Only show what is still pending on two checks in a row, so an ordinary
    // save (pending for a split second) never flashes the bar.
    let prev = {};
    const check = () => {
      const now = pendingBySection();
      setStuck(Object.fromEntries(Object.entries(now).filter(([k]) => prev[k])));
      prev = now;
    };
    check();
    const t = setInterval(check, 4000);
    return () => clearInterval(t);
  }, []);

  const total = Object.values(stuck).reduce((a, b) => a + b, 0);
  if (!total || !getSupabaseClient()) return null;
  const detail = Object.entries(stuck).map(([k, v]) => `${k} ${v}`).join(' · ');
  const retry = async () => {
    setBusy(true);
    try { await onRetry?.(); } finally { setBusy(false); setStuck(pendingBySection()); }
  };

  return (
    <div className="glass-header !h-auto min-h-10 px-4 sm:px-6 py-1.5 text-[12.5px] text-slate-300 flex items-center gap-2.5 shrink-0" role="status">
      <span className="relative flex w-2 h-2 shrink-0" aria-hidden="true">
        <span className="absolute inset-0 rounded-full bg-amber-400/60 animate-ping" />
        <span className="relative w-2 h-2 rounded-full bg-amber-400" />
      </span>
      <span className="min-w-0 flex-1 truncate">
        {total} change{total === 1 ? '' : 's'} not synced yet{typeof navigator !== 'undefined' && !navigator.onLine ? ' (offline)' : ''}
        <span className="text-slate-500"> · {detail}</span>
      </span>
      <button onClick={retry} disabled={busy}
        className="btn-ghost h-7 px-2.5 rounded-md text-[12px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0">
        <RefreshCw size={12} className={busy ? 'animate-spin' : ''} /> {busy ? 'Syncing' : 'Retry'}
      </button>
    </div>
  );
}
