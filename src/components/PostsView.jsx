import { useEffect, useRef, useState } from 'react';
import { Megaphone, Pencil, Trash2, Archive, RotateCcw, CheckCheck } from 'lucide-react';
import { postNotes, addPostNote, isUsed, NOTE_MAX } from '../services/postNotes';
import { PageHeader, Card, Empty, Modal, Field } from './ui';

function when(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function EditModal({ item, onClose }) {
  const [text, setText] = useState(item.text);
  const save = e => {
    e?.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    postNotes.update(item.id, { text: clean.slice(0, NOTE_MAX) });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title="Edit note" width={480}
      footer={<>
        <button onClick={onClose} className="btn-ghost h-8 px-3 rounded-lg text-[13px] cursor-pointer">Cancel</button>
        <button onClick={save} className="btn-primary h-8 px-4 rounded-lg text-[13px] cursor-pointer">Save</button>
      </>}>
      <form onSubmit={save}>
        <Field label="Note">
          <textarea value={text} onChange={e => setText(e.target.value)} rows={3} maxLength={NOTE_MAX}
            className="input-premium w-full px-3 py-2 rounded-lg text-[13.5px] resize-y" />
        </Field>
      </form>
    </Modal>
  );
}

export default function PostsView({ onLock, onMenuToggle, showToast, headerExtra, headerAction }) {
  const all = postNotes.useAll();
  const [text, setText] = useState('');
  const [tab, setTab] = useState('waiting');
  const [editing, setEditing] = useState(null);
  const textRef = useRef(null);

  useEffect(() => {
    const onNew = () => { if (textRef.current?.closest('[aria-hidden="false"]') && textRef.current.offsetParent) textRef.current.focus(); };
    window.addEventListener('anonvault:new', onNew);
    return () => window.removeEventListener('anonvault:new', onNew);
  }, []);

  const waiting = all.filter(n => !isUsed(n));
  const archive = all.filter(isUsed).sort((a, b) => (b.used_at || '').localeCompare(a.used_at || ''));

  const add = e => {
    e?.preventDefault();
    if (addPostNote(text)) { setText(''); setTab('waiting'); textRef.current?.focus(); }
  };
  const remove = n => {
    postNotes.remove(n.id);
    showToast?.('warning', 'Note deleted', n.text.slice(0, 40), 6000, { label: 'Undo', onClick: () => postNotes.restore(n) });
  };
  const markDone = n => postNotes.update(n.id, { status: 'used', used_at: new Date().toISOString(), channel: n.channel || 'manual' });
  const moveBack = n => postNotes.update(n.id, { status: 'pending', used_at: null, used_in: '', channel: '' });

  const list = tab === 'waiting' ? waiting : archive;

  return (
    <div className="h-full flex flex-col">
      <PageHeader title="Notes" headerChildren={headerExtra} actions={headerAction}
        stats={[{ value: waiting.length, label: 'waiting', always: true }, { value: archive.length, label: 'posted' }]}
        onMenuToggle={onMenuToggle} onLock={onLock} />
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[1100px] mx-auto px-4 lg:px-6 py-6 space-y-5">
          <Card className="p-3">
            <form onSubmit={add} className="space-y-2">
              <textarea ref={textRef} value={text} onChange={e => setText(e.target.value)} rows={2} maxLength={NOTE_MAX}
                onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) add(e); }}
                placeholder="What happened? 1–2 lines, e.g. got a 20 min interview with HackerRank's lead engineer on Sunday"
                className="w-full bg-transparent px-2 py-1.5 text-[14px] text-slate-100 placeholder:text-slate-500 outline-none resize-none leading-relaxed" />
              <div className="flex items-center gap-2 border-t border-white/[0.05] pt-2">
                <span className="flex-1 text-[12px] text-slate-500">
                  The daily posting job turns each note into a post, then moves it to Archive.
                </span>
                <span className="text-[11.5px] text-slate-600 tabular-nums">{text.length}/{NOTE_MAX}</span>
                <button type="submit" className="btn-primary h-8 px-4 rounded-lg text-[13px] cursor-pointer">Add note</button>
              </div>
            </form>
          </Card>

          <div className="flex items-center gap-1 text-[13px]" role="tablist">
            {[['waiting', `Waiting (${waiting.length})`], ['archive', `Archive (${archive.length})`]].map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
                className={`h-8 px-3 rounded-lg cursor-pointer ${tab === id ? 'bg-white/[0.08] text-slate-100' : 'text-slate-400 hover:text-slate-200'}`}>
                {label}
              </button>
            ))}
          </div>

          {list.length === 0 ? (
            tab === 'waiting'
              ? <Empty icon={Megaphone} title="Nothing waiting" body="Add a quick note about your day. It becomes a post in your own voice." />
              : <Empty icon={Archive} title="No posts yet" body="Notes move here once they've been turned into a post." />
          ) : (
            <div className="space-y-3">
              {list.map(n => (
                <div key={n.id} className="group panel panel-hover p-4">
                  <p className="text-[14px] leading-relaxed text-slate-200 whitespace-pre-wrap">{n.text}</p>
                  {isUsed(n) && n.used_in && (
                    <div className="mt-3 border-l-2 border-white/[0.08] pl-3">
                      <p className="text-[11.5px] text-slate-500 mb-1">Became this post{n.channel ? ` · ${n.channel}` : ''}</p>
                      <p className="text-[13px] leading-relaxed text-slate-400 whitespace-pre-wrap">{n.used_in}</p>
                    </div>
                  )}
                  <div className="flex items-center justify-between mt-3">
                    <span className="text-[12px] text-slate-500">
                      {isUsed(n) ? `Posted ${when(n.used_at)}` : `Added ${when(n.created_at)}`}
                    </span>
                    <span className="flex opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      {isUsed(n) ? (
                        <button onClick={() => moveBack(n)} className="icon-btn !w-7 !h-7" title="Move back to Waiting"><RotateCcw size={12} /></button>
                      ) : (<>
                        <button onClick={() => markDone(n)} className="icon-btn !w-7 !h-7" title="Mark as done"><CheckCheck size={12} /></button>
                        <button onClick={() => setEditing(n)} className="icon-btn !w-7 !h-7" title="Edit"><Pencil size={12} /></button>
                      </>)}
                      <button onClick={() => remove(n)} className="icon-btn !w-7 !h-7 hover:!text-rose-400" title="Delete"><Trash2 size={12} /></button>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {editing && <EditModal item={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
