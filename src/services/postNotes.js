/* ─────────────────────────────────────────────────────────
   postNotes.js — 1–2 line notes that become social posts.

   Tushar writes a short note ("got a HackerRank interview on Sunday").
   His daily posting job (minianon/x-queue) reads the pending notes from
   the Supabase `post_notes` table, writes a post around each one, and
   marks it used — which moves it to the Archive here.

   { id, text, status: 'pending' | 'used', used_at, used_in, channel, created_at }
   ───────────────────────────────────────────────────────── */

import { createCollection } from './localStore';

export const postNotes = createCollection({
  storageKey: 'anonvault_post_notes_v1',
  table: 'post_notes',
  sort: (a, b) => (b.created_at || '').localeCompare(a.created_at || ''),
});

export const NOTE_MAX = 280;

export function addPostNote(text) {
  const clean = (text || '').trim().slice(0, NOTE_MAX);
  if (!clean) return null;
  return postNotes.add({ text: clean, status: 'pending', used_at: null, used_in: '', channel: '' });
}

export const isUsed = n => n?.status === 'used';
