/* ─────────────────────────────────────────────────────────
   snippets.js — text found online worth keeping: a tip, a prompt,
   a paragraph, a command. Optional link back to where it came from.

   { id, text, source (url or ''), created_at }
   ───────────────────────────────────────────────────────── */

import { createCollection } from './localStore';

export const snippets = createCollection({
  storageKey: 'anonvault_snippets_v1',
  table: 'snippets',
  sort: (a, b) => (b.created_at || '').localeCompare(a.created_at || ''),
});

export function addSnippet({ text, source }) {
  const clean = (text || '').trim();
  if (!clean) return null;
  return snippets.add({ text: clean, source: (source || '').trim() });
}

/** Split what Android's Share sheet sends into text + source link. */
export function fromShare({ title = '', text = '', url = '' }) {
  title = title.trim(); text = text.trim(); url = url.trim();
  // Most apps put the link inside `text`, not `url`.
  const found = url || (text.match(/https?:\/\/\S+/) || [''])[0];
  const body = text.replace(found, '').trim();
  return { text: body || title || found, source: found };
}

/* Opened from the Share sheet (manifest share_target): save it once, then
   drop the params so a reload doesn't save it again. Runs at import, before
   App picks its first tab. */
export const sharedOnLoad = (() => {
  if (typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search);
  if (!['share_title', 'share_text', 'share_url'].some(k => q.has(k))) return null;
  const row = addSnippet(fromShare({ title: q.get('share_title') || '', text: q.get('share_text') || '', url: q.get('share_url') || '' }));
  ['share_title', 'share_text', 'share_url'].forEach(k => q.delete(k));
  q.set('tab', 'snippets');
  window.history.replaceState(null, '', `${window.location.pathname}?${q}`);
  return row;
})();
