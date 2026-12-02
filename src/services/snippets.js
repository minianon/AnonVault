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
