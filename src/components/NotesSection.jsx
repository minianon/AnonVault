/* Notes: Snippets, Quotes and Posts under one roof, as tabs. Each keeps its
   own data and table; all three stay mounted so switching keeps each one's
   typing and scroll. Pattern from IdeasSection. */

import { useEffect, useState } from 'react';
import SnippetsView from './SnippetsView';
import QuotesView from './QuotesView';
import PostsView from './PostsView';
import { Segmented, NewButton } from './ui';
import { NOTES_TABS, NOTES_TAB_KEY } from '../nav';
import { postNotes, isUsed } from '../services/postNotes';

const VIEWS = { snippets: SnippetsView, quotes: QuotesView, posts: PostsView };

export default function NotesSection(props) {
  const [tab, setTab] = useState(() => {
    try { const t = localStorage.getItem(NOTES_TAB_KEY); return NOTES_TABS.includes(t) ? t : 'snippets'; } catch { return 'snippets'; }
  });
  const switchTab = t => { setTab(t); try { localStorage.setItem(NOTES_TAB_KEY, t); } catch { /* ignore */ } };
  useEffect(() => {
    const onTab = e => { if (NOTES_TABS.includes(e.detail)) setTab(e.detail); };
    window.addEventListener('anonvault:notes-tab', onTab);
    return () => window.removeEventListener('anonvault:notes-tab', onTab);
  }, []);

  const waiting = postNotes.useAll().filter(n => !isUsed(n)).length;
  const tabs = (
    <div className="ml-1 sm:ml-2">
      <Segmented size="sm" value={tab} onChange={switchTab} options={[
        { value: 'snippets', label: 'Snippets' },
        { value: 'quotes', label: 'Quotes' },
        { value: 'posts', label: waiting ? `Posts · ${waiting}` : 'Posts' },
      ]} />
    </div>
  );

  return NOTES_TABS.map(t => {
    const View = VIEWS[t];
    return (
      <div key={t} className={tab === t ? 'h-full' : 'hidden'}>
        <View {...props} headerExtra={tabs} headerAction={<NewButton label={{ snippets: 'snippet', quotes: 'quote', posts: 'post' }[t]} />} />
      </div>
    );
  });
}
