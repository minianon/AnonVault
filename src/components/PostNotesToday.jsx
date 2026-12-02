import { useState } from 'react';
import { Megaphone, ChevronRight, Plus } from 'lucide-react';
import { postNotes, addPostNote, isUsed, NOTE_MAX } from '../services/postNotes';
import { Card, CardHeader, LinkButton } from './ui';
import { openNotes } from '../nav';

/* Today card: jot a 1–2 line note for tomorrow's posts without leaving Today.
   Shows the latest waiting notes; the full list and Archive live in Posts. */
export default function PostNotesToday({ setActiveTab }) {
  const all = postNotes.useAll();
  const [text, setText] = useState('');
  const waiting = all.filter(n => !isUsed(n));

  const add = e => {
    e?.preventDefault();
    if (addPostNote(text)) setText('');
  };

  return (
    <Card>
      <CardHeader icon={Megaphone} title="Post notes" meta={waiting.length ? `${waiting.length} waiting` : null}
        action={<LinkButton onClick={() => openNotes(setActiveTab, 'posts')}>Open <ChevronRight size={12} /></LinkButton>} />
      <div className="px-4 pb-4 space-y-2">
        <form onSubmit={add} className="flex items-center gap-2">
          <input value={text} onChange={e => setText(e.target.value)} maxLength={NOTE_MAX}
            placeholder="What happened today?"
            className="input-premium flex-1 h-9 px-3 rounded-lg text-[13px]" />
          <button type="submit" className="btn-primary h-9 w-9 rounded-lg flex items-center justify-center cursor-pointer" title="Add note">
            <Plus size={14} />
          </button>
        </form>
        {waiting.slice(0, 3).map(n => (
          <p key={n.id} className="text-[12.5px] leading-snug text-slate-300 line-clamp-2">{n.text}</p>
        ))}
        {waiting.length === 0 && (
          <p className="text-[12px] text-slate-500">Notes here become posts in your own voice.</p>
        )}
      </div>
    </Card>
  );
}
