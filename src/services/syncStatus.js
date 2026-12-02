/* ─────────────────────────────────────────────────────────
   syncStatus.js — one place for "a save didn't reach Supabase".

   The services keep the change locally and retry later, so a failure is
   never data loss, but it used to be invisible: a warning in the console
   and nothing on screen. Services report here; App shows a toast once per
   distinct problem.
   ───────────────────────────────────────────────────────── */

const listeners = new Set();

/**
 * @param {string} key      stable id for the problem, so repeats are deduped
 * @param {string} message  short text for the user
 * @param {unknown} [detail] logged to the console
 */
export function reportSyncIssue(key, message, detail) {
  console.warn(`[sync] ${message}`, detail ?? '');
  listeners.forEach(fn => {
    try { fn({ key, message }); } catch { /* a listener must not break a save */ }
  });
}

export function onSyncIssue(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Pull the "missing column" name out of a PostgREST error, if that's what it is. */
export function missingColumnIn(error) {
  const m = /Could not find the '([^']+)' column/i.exec(error?.message || '');
  return m ? m[1] : null;
}

/* Changes still waiting to upload. Every service keeps them under a
   localStorage key ending in "pending" ({ id: op } map or array of ids). */
const LABELS = [
  ['anonvault_ideas', 'Ideas'], ['anonvault_board', 'Board'], ['anonvault_tasks', 'Checklist'],
  ['anonvault_daily_notes', 'Daily log'], ['anonvault_prefs', 'Settings'], ['anonvault_focus', 'Focus'],
  ['anonvault_companies', 'Focus'], ['anonvault_meetings', 'Calendar'], ['anonvault_quotes', 'Quotes'],
  ['anonvault_post_notes', 'Posts'], ['anonvault_snippets', 'Snippets'],
  ['anonvault_transactions', 'Money'], ['anonvault_income', 'Money'], ['anonvault_investments', 'Money'],
  ['anonvault_loans', 'Money'], ['anonvault_emis', 'Money'],
];

/** { label: count } of changes still waiting to upload. */
export function pendingBySection(storage = localStorage) {
  const out = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key?.startsWith('anonvault_') || !key.endsWith('pending')) continue;
    let n = 0;
    try { const v = JSON.parse(storage.getItem(key) || 'null'); n = Array.isArray(v) ? v.length : v ? Object.keys(v).length : 0; } catch { /* unreadable: skip */ }
    if (!n) continue;
    const label = LABELS.find(([p]) => key.startsWith(p))?.[1] || 'Other';
    out[label] = (out[label] || 0) + n;
  }
  return out;
}
