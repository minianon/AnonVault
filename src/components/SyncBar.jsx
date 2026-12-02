/* "Changes only on this device" bar. Every service keeps the changes that
   haven't reached Supabase yet under a localStorage key ending in "pending"
   (an { id: op } map or an array of ids). The one-time toast used to be the
   only sign of a stuck change, which is how items went missing on other
   devices without anyone noticing. */

import { useEffect, useState } from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';
import { pendingBySection } from '../services/syncStatus';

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
  if (!total) return null;
  const detail = Object.entries(stuck).map(([k, v]) => `${k} ${v}`).join(' · ');
  const retry = async () => {
    setBusy(true);
    try { await onRetry?.(); } finally { setBusy(false); setStuck(pendingBySection()); }
  };

  return (
    <div className="px-4 sm:px-6 min-h-10 py-1.5 bg-amber-500/[0.08] border-b border-amber-500/20 text-[13px] text-amber-200 flex items-center gap-3 shrink-0" role="status">
      <CloudOff size={14} className="shrink-0" />
      <span className="min-w-0 flex-1">
        {total} change{total === 1 ? '' : 's'} only on this device{typeof navigator !== 'undefined' && !navigator.onLine ? ' (offline)' : ''}
        <span className="text-amber-200/60"> · {detail}</span>
      </span>
      <button onClick={retry} disabled={busy}
        className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 text-amber-100 text-[12.5px] cursor-pointer disabled:opacity-60 shrink-0">
        <RefreshCw size={12} className={busy ? 'animate-spin' : ''} /> {busy ? 'Syncing' : 'Retry'}
      </button>
    </div>
  );
}
