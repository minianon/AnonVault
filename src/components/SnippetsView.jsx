import { useEffect, useRef, useState } from 'react';
import { Bookmark, Pencil, Trash2, Search, Copy, ExternalLink, Lightbulb, KanbanSquare } from 'lucide-react';
import { snippets, addSnippet, sharedOnLoad } from '../services/snippets';
import { withProtocol, hostOf } from '../utils/links';
import { addIdea } from '../services/ideas';
import { addItem } from '../services/board';
import { goTo } from '../utils/jump';
import { PageHeader, Card, Empty, Modal, Field, inputCls } from './ui';

let toldShared = false; // once per page load, even if the effect re-runs

function EditModal({ item, onClose }) {
  const [text, setText] = useState(item.text);
  const [source, setSource] = useState(item.source || '');
  const save = e => {
    e?.preventDefault();
    if (!text.trim()) return;
    snippets.update(item.id, { text: text.trim(), source: source.trim() });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title="Edit snippet" width={520}
      footer={<>
        <button onClick={onClose} className="btn-ghost h-8 px-3 rounded-lg text-[13px] cursor-pointer">Cancel</button>
        <button onClick={save} className="btn-primary h-8 px-4 rounded-lg text-[13px] cursor-pointer">Save</button>
      </>}>
      <form onSubmit={save} className="space-y-4">
        <Field label="Text">
          <textarea value={text} onChange={e => setText(e.target.value)} rows={6}
            className="input-premium w-full px-3 py-2 rounded-lg text-[13.5px] resize-y" />
        </Field>
        <Field label="Source link">
          <input value={source} onChange={e => setSource(e.target.value)} placeholder="Optional" className={inputCls} />
        </Field>
      </form>
    </Modal>
  );
}

export default function SnippetsView({ onLock, onMenuToggle, showToast, headerExtra, headerAction }) {
  const all = snippets.useAll();
  const [text, setText] = useState('');
  const [source, setSource] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  const textRef = useRef(null);

  useEffect(() => {
    if (sharedOnLoad && !toldShared) { toldShared = true; showToast?.('success', 'Saved to Snippets', sharedOnLoad.text.slice(0, 60), 4000); }
  }, [showToast]);

  useEffect(() => {
    const onNew = () => { if (textRef.current?.closest('[aria-hidden="false"]') && textRef.current.offsetParent) textRef.current.focus(); };
    window.addEventListener('anonvault:new', onNew);
    return () => window.removeEventListener('anonvault:new', onNew);
  }, []);

  const add = e => {
    e?.preventDefault();
    if (addSnippet({ text, source })) { setText(''); setSource(''); textRef.current?.focus(); }
  };
  const remove = s => {
    snippets.remove(s.id);
    showToast?.('warning', 'Snippet deleted', s.text.slice(0, 40), 6000, { label: 'Undo', onClick: () => snippets.restore(s) });
  };
  const copy = s => {
    navigator.clipboard?.writeText(s.text)
      .then(() => showToast?.('success', 'Copied', s.text.slice(0, 40), 2500))
      .catch(() => showToast?.('error', 'Could not copy', 'Select the text and copy it instead.'));
  };

  // Copy into Ideas or Board; the snippet stays here. First line = title.
  const send = (s, where) => {
    const title = s.text.split('\n')[0].trim().slice(0, 80);
    const links = s.source ? [{ url: s.source, label: '' }] : [];
    const saved = where === 'ideas'
      ? addIdea({ title, content: s.text, links })
      : addItem({ title, description: s.text, links });
    if (saved) showToast?.('success', where === 'ideas' ? 'Copied to Ideas' : 'Copied to Board', title, 5000, { label: 'Open', onClick: () => goTo(where) });
  };

  const q = query.trim().toLowerCase();
  const list = all.filter(s => !q || (s.text + ' ' + (s.source || '')).toLowerCase().includes(q));

  return (
    <div className="h-full flex flex-col">
      <PageHeader title="Notes" headerChildren={headerExtra} actions={headerAction} stats={[{ value: all.length, label: 'saved', always: true }]} onMenuToggle={onMenuToggle} onLock={onLock} />
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[1100px] mx-auto px-4 lg:px-6 py-6 space-y-5">
          <Card className="p-3">
            <form onSubmit={add} className="space-y-2">
              <textarea ref={textRef} value={text} onChange={e => setText(e.target.value)} rows={3}
                onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) add(e); }}
                placeholder="Paste something you found online…"
                className="w-full bg-transparent px-2 py-1.5 text-[14px] text-slate-100 placeholder:text-slate-500 outline-none resize-y leading-relaxed" />
              <div className="flex items-center gap-2 border-t border-white/[0.05] pt-2">
                <input value={source} onChange={e => setSource(e.target.value)} placeholder="Source link (optional)"
                  className="flex-1 min-w-0 h-8 px-2 bg-transparent text-[13px] text-slate-200 placeholder:text-slate-500 outline-none" />
                <span className="hidden sm:flex items-center gap-1 text-[11.5px] text-slate-600"><span className="kbd">Ctrl</span><span className="kbd">↵</span></span>
                <button type="submit" className="btn-primary h-8 px-4 rounded-lg text-[13px] cursor-pointer">Save</button>
              </div>
            </form>
          </Card>

          {all.length > 4 && (
            <div className="relative max-w-xs">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
              <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search snippets"
                className="input-premium w-full h-8 pl-8 pr-3 rounded-lg text-[13px]" />
            </div>
          )}

          {all.length === 0 ? (
            <Empty icon={Bookmark} title="No snippets yet" body="Save text you find online: tips, prompts, commands, paragraphs worth keeping." />
          ) : (
            <div className="space-y-3">
              {list.map(s => (
                <div key={s.id} className="group panel panel-hover p-4">
                  <p className="text-[14px] leading-relaxed text-slate-200 whitespace-pre-wrap break-words">{s.text}</p>
                  <div className="flex items-center justify-between mt-3 gap-2">
                    {s.source ? (
                      <a href={withProtocol(s.source)} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[12.5px] text-slate-500 hover:text-slate-300 truncate min-w-0">
                        <ExternalLink size={11} className="shrink-0" />{hostOf(s.source)}
                      </a>
                    ) : <span />}
                    <span className="flex shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                      <button onClick={() => copy(s)} className="icon-btn !w-7 !h-7" title="Copy"><Copy size={12} /></button>
                      <button onClick={() => send(s, 'ideas')} className="icon-btn !w-7 !h-7" title="Copy to Ideas"><Lightbulb size={12} /></button>
                      <button onClick={() => send(s, 'board')} className="icon-btn !w-7 !h-7" title="Copy to Board"><KanbanSquare size={12} /></button>
                      <button onClick={() => setEditing(s)} className="icon-btn !w-7 !h-7" title="Edit"><Pencil size={12} /></button>
                      <button onClick={() => remove(s)} className="icon-btn !w-7 !h-7 hover:!text-rose-400" title="Delete"><Trash2 size={12} /></button>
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
