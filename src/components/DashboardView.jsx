import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  Check, ChevronRight, Plus, Repeat2, Play, Square, CalendarClock, CalendarRange, KanbanSquare, TrendingUp, CircleDollarSign,
  CheckSquare, Timer, X, AlertCircle, Zap, Lightbulb, Bookmark, Video,
} from 'lucide-react';
import {
  getTasksForDate, getTasksForDateSync, toggleTaskCompletion, toggleSubtaskCompletion,
  getStreakDetails, getHackathonProgress,
} from '../services/tasks';
import {
  sessions, isRunning, durationMs, totalForDay, formatDuration, useNow, startSession, stopSession, recentLabels,
} from '../services/focus';
import {
  transactions, useMoneySettings, formatMoney, monthKey, ymd,
  emis, emiStats, incomeSources, receivedFrom, payEmi, receiveIncome, monthLabel,
  isExtraIncome, categoryMeta, parseIncome, EXTRA_INCOME_CATEGORIES,
} from '../services/money';
import { board, dueInfo, moveItem, addItem } from '../services/board';
import { addIdea } from '../services/ideas';
import { addSnippet, fromShare } from '../services/snippets';
import { parseCapture } from '../services/nlp';
import { quotes, dayOffset, addQuote } from '../services/quotes';
import { addPostNote } from '../services/postNotes';
import { PageHeader, Card, CardHeader, LinkButton, Empty, StreakIcon } from './ui';
import MeetingsToday from './MeetingsToday';
import { openNotes } from '../nav';
import { ExtraIncomeForm } from './MoneyOverview';

/* Add to any section without leaving Today. `inline` ones open the one-line
   box below; the rest need a full form, so they open their section's. */
/* Where a Snippet-box entry goes (Notes tab). */
const NOTE_KINDS = [
  { id: 'snippets', label: 'Snippet' },
  { id: 'quotes', label: 'Quote' },
  { id: 'posts', label: 'Post' },
];

const QUICK_ACTIONS = [
  { id: 'task', label: 'Task', icon: Plus, inline: true, placeholder: 'Add a task for today…' },
  { id: 'timer', label: 'Timer', icon: Play, inline: true, placeholder: 'What are you working on?' },
  { id: 'card', label: 'Card', icon: KanbanSquare, inline: true, placeholder: 'New card, e.g. call bank tomorrow 5pm #personal !high' },
  { id: 'idea', label: 'Idea', icon: Lightbulb, inline: true, placeholder: 'An idea, in a few words…' },
  { id: 'snippet', label: 'Note', icon: Bookmark, inline: true, placeholder: 'A snippet, quote or post idea…' },
  { id: 'meetings', label: 'Meeting', icon: Video, section: 'Meetings' },
  { id: 'income', label: 'Income', icon: TrendingUp, inline: true, placeholder: 'Extra income, e.g. 500 topmate' },
];

/* Tasks done today as a ring. Fills smoothly when you tick things off. */
function ProgressRing({ value, label, sub, onClick }) {
  const r = 34, c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, value || 0));
  const color = pct >= 1 ? 'var(--ok)' : 'var(--text-1)';
  return (
    <button onClick={onClick} className="hidden sm:flex relative w-[92px] h-[92px] shrink-0 items-center justify-center cursor-pointer group" title="Open checklist">
      <svg width="92" height="92" viewBox="0 0 92 92" className="absolute inset-0 -rotate-90">
        <circle cx="46" cy="46" r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="6" />
        <circle cx="46" cy="46" r={r} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
          style={{ transition: 'stroke-dashoffset 0.8s var(--ease), stroke 0.3s ease' }} />
      </svg>
      <span className="relative text-center">
        <span className="block text-[17px] font-semibold tabular-nums text-slate-100 leading-none">{label}</span>
        <span className="block text-[11px] text-slate-500 mt-1 group-hover:text-slate-300 transition-colors">{sub}</span>
      </span>
    </button>
  );
}

/* Your saved quotes, one quiet line under the greeting. Rotates every
   15s, pauses while hovered, click to open Quotes. Hidden when there are none. */
function QuoteLine({ onOpen }) {
  const all = quotes.useAll();
  const len = all.length;
  const [i, setI] = useState(() => dayOffset(quotes.getAll().length));
  const [fading, setFading] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (len < 2 || paused) return;
    const t = setInterval(() => {
      setFading(true);
      setTimeout(() => { setI(x => (x + 1) % len); setFading(false); }, 220);
    }, 15000);
    return () => clearInterval(t);
  }, [len, paused]);

  if (!len) return null;
  const q = all[i % len];
  const by = q.author && q.author !== 'Unknown' ? ` — ${q.author}` : '';
  return (
    <button onClick={onOpen} title="Open Quotes"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      className="block max-w-[640px] mt-1.5 text-left cursor-pointer transition-[opacity,transform] duration-200"
      style={{ opacity: fading ? 0 : 1, transform: fading ? 'translateY(2px)' : 'none' }}>
      <span className="text-[13px] italic leading-snug text-slate-500 hover:text-slate-300 transition-colors line-clamp-2">
        “{q.text}”{by}
      </span>
    </button>
  );
}

const PRIORITY_DOT = { high: 'bg-rose-400', medium: 'bg-amber-400', low: 'bg-slate-600' };

function daysUntil(deadline) {
  if (!deadline) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const t = new Date(deadline); t.setHours(0, 0, 0, 0);
  return Math.round((t - today) / 86400000);
}

function greetingFor(h) {
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 22 ? 'Good evening' : 'Good night';
}

function Checkbox({ checked, onChange, small }) {
  const sz = small ? 'w-[15px] h-[15px] rounded-[4px]' : 'w-[17px] h-[17px] rounded-[5px]';
  return (
    <button type="button" role="checkbox" aria-checked={checked}
      onClick={e => { e.stopPropagation(); onChange(); }}
      className={`${sz} shrink-0 flex items-center justify-center border transition-colors duration-150 cursor-pointer ${
        checked ? 'bg-slate-100 border-slate-100 text-slate-950' : 'border-white/[0.22] hover:border-white/[0.45] bg-transparent'
      }`}>
      <Check size={small ? 10 : 11} strokeWidth={3}
        style={{ opacity: checked ? 1 : 0, transform: checked ? 'scale(1)' : 'scale(0.6)', transition: 'all .18s var(--ease)' }} />
    </button>
  );
}

/* Streak at a glance: current run, this week's days, and what today needs. */
const STREAK_DOT = {
  clean: 'var(--ok)', partial: 'rgba(240,180,69,0.6)', missed: 'rgba(245,118,138,0.45)', none: 'rgba(255,255,255,0.05)', today: 'transparent',
};
function StreakCard({ version, onOpen }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const st = useMemo(() => getStreakDetails(365, 7), [version]);
  const left = st.today.due - st.today.done;
  const line = st.today.state === 'progress' ? `${left} task${left === 1 ? '' : 's'} left to make it ${st.current + 1}`
    : st.today.state === 'clean' ? 'Today is done — streak safe'
    : 'Nothing due today';
  return (
    <Card>
      <CardHeader icon={Zap} title="Streak" action={<LinkButton onClick={onOpen}>Habits <ChevronRight size={12} /></LinkButton>} />
      <div className="px-4 pb-4">
        <div className="flex items-end justify-between gap-3">
          <p className="flex items-center gap-1.5">
            <span className="text-[28px] leading-8 font-semibold tabular-nums text-slate-50">{st.current}</span>
            <StreakIcon active={st.current > 0} size={18} />
            <span className="text-[12px] text-slate-500 ml-0.5">day{st.current === 1 ? '' : 's'}</span>
          </p>
          <div className="flex gap-1.5">
            {st.days.map(c => {
              const d = new Date(c.date + 'T00:00:00');
              const label = c.state === 'none' ? 'nothing due' : c.state === 'today' ? `${c.done} of ${c.due} so far` : `${c.done} of ${c.due} done`;
              return (
                <span key={c.date} className="flex flex-col items-center gap-1">
                  <span title={`${d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} — ${label}`}
                    className={`w-[18px] h-[18px] rounded-[5px] ${c.state === 'today' ? 'border border-dashed border-white/40' : ''}`}
                    style={{ background: STREAK_DOT[c.state] }} />
                  <span className="text-[9.5px] text-slate-600">{d.toLocaleDateString(undefined, { weekday: 'narrow' })}</span>
                </span>
              );
            })}
          </div>
        </div>
        <p className={`mt-2 text-[12px] ${st.today.state === 'clean' ? 'text-emerald-300' : st.today.state === 'progress' ? 'text-slate-300' : 'text-slate-500'}`}>
          {line}{st.longest > st.current ? <span className="text-slate-500"> · best {st.longest}</span> : null}
        </p>
      </div>
    </Card>
  );
}

const ATTN_KIND = {
  card:      { icon: KanbanSquare,      color: '#6c96ff', label: 'Board' },
  hackathon: { icon: CalendarRange,     color: '#f0b445', label: 'Deadline' },
  emi:       { icon: CalendarClock,     color: '#f5768a', label: 'EMI' },
  income:    { icon: CircleDollarSign,  color: '#4fd1a0', label: 'Income' },
};

export default function DashboardView({
  applications,
  onTasksChange,
  tasksVersion,
  setActiveTab,
  onMenuToggle,
  onLock,
  showToast,
  onQuickAddTask,
  onOpenBoard,
  onSelectHackathon,
}) {
  const todayStr = ymd();
  const [tasks, setTasks] = useState(() => getTasksForDateSync(todayStr));
  const [expanded, setExpanded] = useState(null);
  const [newTask, setNewTask] = useState('');
  const [focusLabel, setFocusLabel] = useState('');
  const taskInputRef = useRef(null);

  /* ── tasks ── */
  const loadTodayTasks = useCallback(async () => {
    try { setTasks(await getTasksForDate(todayStr)); }
    catch (err) { console.error('Failed to load today tasks:', err); }
  }, [todayStr]);

  useEffect(() => {
    let alive = true;
    getTasksForDate(todayStr).then(list => { if (alive) setTasks(list); }).catch(() => {});
    return () => { alive = false; };
  }, [todayStr]);

  const seenVersion = useRef(tasksVersion);
  useEffect(() => {
    if (seenVersion.current === tasksVersion) return;
    seenVersion.current = tasksVersion;
    setTasks(getTasksForDateSync(todayStr));
  }, [tasksVersion, todayStr]);

  useEffect(() => {
    const onNew = () => { if (taskInputRef.current?.closest('[aria-hidden="false"]')) taskInputRef.current.focus(); };
    window.addEventListener('anonvault:new', onNew);
    return () => window.removeEventListener('anonvault:new', onNew);
  }, []);

  const toggleTask = async task => {
    const next = !task.completed;
    setTasks(prev => prev.map(t => t.id === task.id
      ? { ...t, completed: next, subtasks: (t.subtasks || []).map(st => ({ ...st, completed: next })) } : t));
    try { await toggleTaskCompletion(task, todayStr, next); onTasksChange?.(); }
    catch { await loadTodayTasks(); }
  };

  const toggleSub = async (task, sub) => {
    const next = !sub.completed;
    setTasks(prev => prev.map(t => {
      if (t.id !== task.id) return t;
      const subs = (t.subtasks || []).map(st => st.id === sub.id ? { ...st, completed: next } : st);
      return { ...t, subtasks: subs, completed: subs.length > 0 && subs.every(s => s.completed) };
    }));
    try { await toggleSubtaskCompletion(task, sub.id, todayStr, next); onTasksChange?.(); }
    catch { await loadTodayTasks(); }
  };

  const addTask = async e => {
    e.preventDefault();
    const title = newTask.trim();
    if (!title) return;
    setNewTask('');
    await onQuickAddTask?.(title);
    setTasks(getTasksForDateSync(todayStr));
  };

  const sortedTasks = useMemo(() => {
    const rank = { high: 0, medium: 1, low: 2 };
    return [...tasks].sort((a, b) =>
      Number(a.completed) - Number(b.completed) || (rank[a.priority] ?? 1) - (rank[b.priority] ?? 1));
  }, [tasks]);
  const done = tasks.filter(t => t.completed).length;

  /* ── focus ── */
  const allSessions = sessions.useAll();
  const running = allSessions.filter(isRunning);
  const now = useNow(1000, true);
  const focusedToday = totalForDay(allSessions, new Date(), now);
  const recents = recentLabels(allSessions, 3);
  const quickStart = e => {
    e.preventDefault();
    if (startSession({ label: focusLabel })) setFocusLabel('');
  };

  /* ── money ── */
  const allTx = transactions.useAll();
  const settings = useMoneySettings();
  const fmt = n => formatMoney(n, settings.currency);
  const thisMonth = monthKey();
  const emiList = emis.useAll();
  const sourceList = incomeSources.useAll();

  /* ── one list of everything that needs you: board items due soon,
        close hackathon deadlines, EMIs and income still open this month ── */
  const hackProgress = useMemo(() => getHackathonProgress(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasksVersion]);
  const boardItems = board.useAll();
  const attention = [];
  for (const i of boardItems) {
    if (i.status === 'done') continue;
    const due = dueInfo(i);
    if (!(i.status === 'doing' || (due && due.days <= 2))) continue;
    attention.push({
      kind: 'card', id: i.id, title: i.title, rank: due ? due.days : 50,
      sub: [i.status === 'doing' ? 'In progress' : null, i.label || null].filter(Boolean).join(' · '),
      when: due ? due.text : null, tone: due?.tone,
      action: { label: 'Done', run: () => { moveItem(i.id, 'done'); showToast?.('success', 'Done', i.title, 5000, { label: 'Undo', onClick: () => moveItem(i.id, i.status) }); } },
      open: () => (onOpenBoard ? onOpenBoard() : setActiveTab('board')),
    });
  }
  for (const a of applications || []) {
    if (!a || a.status === 'rejected') continue;
    const days = daysUntil(a.deadline);
    if (days == null || days < 0 || days > 3) continue;
    const prog = hackProgress[a.id];
    attention.push({
      kind: 'hackathon', id: a.id, title: a.name, rank: days,
      sub: prog ? `${prog.done}/${prog.total} steps` : a.company || '',
      when: days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `in ${days}d`, tone: days <= 1 ? 'bad' : 'warn',
      open: () => onSelectHackathon?.(a.id),
    });
  }
  const dayOfMonth = new Date().getDate();
  for (const e of emiList) {
    const st = emiStats(e);
    if (st.done || st.paidThisMonth) continue;
    const dueDay = Number(e.due_day) || 1;
    attention.push({
      kind: 'emi', id: e.id, title: e.name, rank: dueDay - dayOfMonth,
      sub: fmt(st.amount), when: dueDay < dayOfMonth ? 'Overdue' : dueDay === dayOfMonth ? 'Today' : `on the ${dueDay}${dueDay % 10 === 1 && dueDay !== 11 ? 'st' : dueDay % 10 === 2 && dueDay !== 12 ? 'nd' : dueDay % 10 === 3 && dueDay !== 13 ? 'rd' : 'th'}`,
      tone: dueDay <= dayOfMonth ? 'bad' : dueDay - dayOfMonth <= 3 ? 'warn' : undefined,
      action: { label: 'Paid', run: () => {
        const r = payEmi(e);
        showToast?.('success', `${monthLabel(r.month, { month: 'short' })} EMI paid`, `${fmt(r.amount)} · ${e.name}`, 6000, { label: 'Undo', onClick: r.undo });
      } },
      open: () => { setActiveTab('money'); window.dispatchEvent(new CustomEvent('anonvault:money-tab', { detail: 'emi' })); },
    });
  }
  for (const s of sourceList) {
    if (s.active === false || s.frequency === 'one-time' || receivedFrom(allTx, s.id, thisMonth).length) continue;
    attention.push({
      kind: 'income', id: s.id, title: s.name, rank: 40,
      sub: s.kind === 'range' ? `${fmt(s.min)}–${fmt(s.max)}` : fmt(Number(s.amount) || 0), when: 'This month',
      action: { label: 'Received', run: () => {
        if (s.kind === 'range') { setActiveTab('money'); window.dispatchEvent(new CustomEvent('anonvault:money-tab', { detail: 'income' })); return; }
        const r = receiveIncome(s, thisMonth, s.amount);
        showToast?.('success', `${monthLabel(thisMonth, { month: 'short' })} received`, `${fmt(s.amount)} · ${s.name}`, 6000, { label: 'Undo', onClick: r.undo });
      } },
      open: () => { setActiveTab('money'); window.dispatchEvent(new CustomEvent('anonvault:money-tab', { detail: 'income' })); },
    });
  }
  attention.sort((a, b) => a.rank - b.rank);

  // Extra income logged today, shown next to the quick log form.
  const extraToday = allTx.filter(t => isExtraIncome(t) && t.date === todayStr).reduce((s, t) => s + (Number(t.amount) || 0), 0);
  const logExtra = row => {
    const t = transactions.add(row);
    showToast?.('success', 'Extra income added', `${fmt(t.amount)} · ${categoryMeta(t.category).label}`, 6000,
      { label: 'Undo', onClick: () => transactions.remove(t.id) });
  };
  const overdueCount = attention.filter(a => a.tone === 'bad').length;

  /* ── hero ── */
  const [quickMode, setQuickMode] = useState(null); // null | an inline QUICK_ACTIONS id
  const [quickText, setQuickText] = useState('');
  // The chip picked under the Snippet / Income box; null = default (income: guessed from the words).
  const [quickPick, setQuickPick] = useState(null);
  const quickRef = useRef(null);
  const go = (tab, moneyTab) => {
    setActiveTab(tab);
    if (moneyTab) window.dispatchEvent(new CustomEvent('anonvault:money-tab', { detail: moneyTab }));
    setTimeout(() => window.dispatchEvent(new CustomEvent('anonvault:new')), 80);
  };
  const quick = id => {
    if (QUICK_ACTIONS.find(a => a.id === id)?.inline) {
      setQuickMode(m => (m === id ? null : id));
      setQuickText('');
      setQuickPick(null);
      setTimeout(() => quickRef.current?.focus(), 30);
    } else if (id === 'income') go('money', 'overview');
    else go(id);
  };
  const submitQuick = async e => {
    e.preventDefault();
    const text = quickText.trim();
    if (!text) return quickRef.current?.focus();
    if (quickMode === 'task') {
      setQuickText('');
      await onQuickAddTask?.(text);
      setTasks(getTasksForDateSync(todayStr));
      quickRef.current?.focus();
    } else if (quickMode === 'timer') {
      if (startSession({ label: text })) {
        showToast?.('success', 'Timer started', text);
        setQuickText('');
        setQuickMode(null);
      }
    } else {
      // Card, idea or snippet: saved where it belongs, box stays open for the next one.
      let saved = null;
      if (quickMode === 'card') {
        const p = parseCapture(text);
        saved = addItem({ title: p.title, label: p.label || '', priority: p.priority || 'medium', due_date: p.date, due_time: p.time });
      } else if (quickMode === 'idea') saved = addIdea({ title: text });
      else if (quickMode === 'snippet') {
        const kind = quickPick || 'snippets';
        saved = kind === 'quotes' ? addQuote({ text }) : kind === 'posts' ? addPostNote(text) : addSnippet(fromShare({ text }));
        if (saved) {
          const label = NOTE_KINDS.find(k => k.id === kind).label;
          showToast?.('success', `Saved as a ${label.toLowerCase()}`, saved.text, 4000, { label: 'Open', onClick: () => openNotes(setActiveTab, kind) });
          setQuickText('');
          quickRef.current?.focus();
        }
        return;
      }
      else if (quickMode === 'income') {
        const inc = parseIncome(text);
        if (!inc) { showToast?.('error', 'Start with the amount', 'e.g. 500 topmate'); return; }
        inc.category = quickPick || inc.category;
        saved = transactions.add({ type: 'income', amount: inc.amount, category: inc.category, note: inc.note, method: 'bank', date: ymd(), source_id: null });
        const tx = saved;
        showToast?.('success', `${formatMoney(inc.amount, settings.currency)} logged`, inc.note || categoryMeta(inc.category).label, 5000, { label: 'Undo', onClick: () => transactions.remove(tx.id) });
        setQuickText('');
        quickRef.current?.focus();
        return;
      }
      if (saved) {
        const where = { card: ['Card added to Board', 'board'], idea: ['Idea saved', 'ideas'], snippet: ['Saved to Snippets', null] }[quickMode];
        showToast?.('success', where[0], saved.title || saved.text, 4000, {
          label: 'Open', onClick: () => (where[1] ? setActiveTab(where[1]) : openNotes(setActiveTab, 'snippets')),
        });
        setQuickText('');
        quickRef.current?.focus();
      }
    }
  };

  const clock = new Date(now);
  const summary = [];
  if (tasks.length) summary.push(done === tasks.length ? 'All tasks done' : `${tasks.length - done} task${tasks.length - done === 1 ? '' : 's'} left`);
  if (overdueCount) summary.push(`${overdueCount} need${overdueCount === 1 ? 's' : ''} attention`);
  if (running.length) summary.push(`${running.length} timer${running.length === 1 ? '' : 's'} running`);

  return (
    <div className="h-full flex flex-col">
      <PageHeader title="Today"
        stats={[
          { value: tasks.length - done, label: 'tasks left' },
          { value: overdueCount, label: 'urgent', tone: 'bad' },
          { value: running.length, label: 'running', tone: 'good' },
        ]}
        onMenuToggle={onMenuToggle} onLock={onLock} />

      <div className="flex-1 overflow-y-auto">
        <div className="max-w-[1100px] mx-auto px-4 lg:px-6 py-6 space-y-5 reveal-stagger">

          {/* Hero: where the day stands, and the two things you do most */}
          <div className="panel relative overflow-hidden px-5 py-5 sm:px-6">
            <div className="absolute inset-0 pointer-events-none"
              style={{ background: 'radial-gradient(70% 120% at 100% 0%, rgba(79,123,255,0.07) 0%, transparent 60%)' }} />
            <div className="relative flex items-center gap-6">
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] text-slate-500">
                  {clock.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
                  <span className="text-slate-700 mx-1.5">·</span>
                  <span className="font-mono tabular-nums">{clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </p>
                <h2 className="text-[24px] sm:text-[26px] font-semibold tracking-[-0.03em] text-slate-50 mt-1">{greetingFor(clock.getHours())}.</h2>
                <p className="text-[13.5px] text-slate-400 mt-0.5">{summary.length ? summary.join(' · ') : 'A clear day. Add a task or start a timer.'}</p>
                <QuoteLine onOpen={() => openNotes(setActiveTab, 'quotes')} />
                <div className="flex flex-wrap items-center gap-2 mt-4">
                  {QUICK_ACTIONS.map(a => {
                    const on = quickMode === a.id;
                    return a.inline ? (
                      <button key={a.id} onClick={() => quick(a.id)} aria-expanded={on}
                        className={`h-8 px-3 rounded-lg text-[12.5px] font-medium border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                          on ? 'bg-slate-100 border-slate-100 text-slate-950' : 'text-slate-200 bg-white/[0.06] border-white/[0.1] hover:bg-white/[0.1] hover:text-slate-50'}`}>
                        <a.icon size={13} className={on ? 'text-slate-700' : 'text-slate-400'} /> {a.label}
                      </button>
                    ) : (
                      <button key={a.id} onClick={() => quick(a.id)} title={`New ${a.label.toLowerCase()} in ${a.section}`}
                        className="h-8 px-2.5 rounded-lg text-[12.5px] text-slate-400 hover:text-slate-100 hover:bg-white/[0.05] transition-colors cursor-pointer inline-flex items-center gap-1.5">
                        <a.icon size={13} className="text-slate-500" /> {a.label}
                      </button>
                    );
                  })}
                </div>
                <div className="grid transition-[grid-template-rows,opacity] duration-300"
                  style={{ gridTemplateRows: quickMode ? '1fr' : '0fr', opacity: quickMode ? 1 : 0, transitionTimingFunction: 'var(--ease)' }}>
                  <div className="overflow-hidden">
                    {(() => {
                      const action = QUICK_ACTIONS.find(a => a.id === quickMode);
                      const Icon = action?.icon || Plus;
                      const picker = quickMode === 'snippet' ? NOTE_KINDS : quickMode === 'income' ? EXTRA_INCOME_CATEGORIES : null;
                      const guessed = quickMode === 'income' ? parseIncome(quickText) : null;
                      const current = quickPick || (quickMode === 'snippet' ? 'snippets' : guessed?.category || 'other-in');
                      const where = {
                        task: "Adds to today's checklist",
                        timer: 'Starts a focus timer',
                        card: 'Goes to Board · To do. Dates, #label and !high work too',
                        idea: 'Saved to Ideas as New',
                      }[quickMode];
                      return (
                        <form onSubmit={submitQuick}
                          className="mt-4 max-w-[600px] rounded-xl border border-white/[0.09] bg-black/25 focus-within:border-white/[0.2] focus-within:bg-black/30 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.6)] transition-colors">
                          <div className="flex items-center gap-2.5 pl-2.5 pr-1.5 pt-2.5 pb-1">
                            <span className="w-7 h-7 rounded-lg bg-white/[0.06] border border-white/[0.06] flex items-center justify-center shrink-0">
                              <Icon size={13} className="text-slate-300" />
                            </span>
                            <input ref={quickRef} value={quickText} onChange={e => setQuickText(e.target.value)} tabIndex={quickMode ? 0 : -1}
                              onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setQuickMode(null); } }}
                              placeholder={action?.placeholder || ''} aria-label={action ? `New ${action.label.toLowerCase()}` : undefined}
                              className="flex-1 min-w-0 h-9 bg-transparent text-[14px] text-slate-100 placeholder:text-slate-500 outline-none" />
                            <button type="button" onClick={() => setQuickMode(null)} tabIndex={quickMode ? 0 : -1} className="icon-btn !w-7 !h-7 shrink-0" aria-label="Close"><X size={13} /></button>
                          </div>
                          <div className="flex items-center gap-2 px-2.5 py-2 border-t border-white/[0.05]">
                            {picker ? (
                              <div className="flex flex-wrap items-center gap-1 min-w-0" role="radiogroup" aria-label={quickMode === 'snippet' ? 'Save as' : 'Kind of income'}>
                                <span className="text-[11.5px] text-slate-500 mr-1">{quickMode === 'snippet' ? 'Save as' : 'Kind'}</span>
                                {picker.map(o => (
                                  <button key={o.id} type="button" role="radio" aria-checked={current === o.id} tabIndex={quickMode ? 0 : -1}
                                    onClick={() => { setQuickPick(o.id); quickRef.current?.focus(); }}
                                    className={`h-6 px-2 rounded-md text-[11.5px] inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                      current === o.id ? 'bg-white/[0.1] text-slate-100' : 'text-slate-500 hover:text-slate-200 hover:bg-white/[0.04]'}`}>
                                    {o.color && <span className="w-1.5 h-1.5 rounded-full" style={{ background: o.color }} />}{o.label}
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <span className="text-[11.5px] text-slate-500 truncate min-w-0">{where}</span>
                            )}
                            <div className="ml-auto flex items-center gap-2 shrink-0">
                              {guessed && <span className="text-[12.5px] font-medium text-emerald-300 tabular-nums">+{formatMoney(guessed.amount, settings.currency)}</span>}
                              <span className="hidden sm:flex items-center text-[11px] text-slate-600"><span className="kbd">↵</span></span>
                              <button type="submit" tabIndex={quickMode ? 0 : -1} disabled={!quickText.trim()}
                                className="btn-primary h-7 px-3 rounded-md text-[12.5px] cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-default">
                                {quickMode === 'timer' ? <><Play size={11} fill="currentColor" /> Start</> : 'Add'}
                              </button>
                            </div>
                          </div>
                        </form>
                      );
                    })()}
                  </div>
                </div>
              </div>
              <ProgressRing value={tasks.length ? done / tasks.length : 0} label={tasks.length ? `${done}/${tasks.length}` : '—'} sub="tasks" onClick={() => setActiveTab('tasks')} />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-5 items-start">
            {/* ── main column: what to do ── */}
            <div className="space-y-5 min-w-0">
              <Card className="overflow-hidden">
                <CardHeader icon={CheckSquare} title="Today's tasks" meta={tasks.length ? `${done}/${tasks.length}` : null}
                  action={<LinkButton onClick={() => setActiveTab('tasks')}>Checklist <ChevronRight size={12} /></LinkButton>} />
                {tasks.length > 0 && (
                  <div className="mx-4 mb-2 h-1 rounded-full bg-white/[0.05] overflow-hidden">
                    <div className="h-full rounded-full transition-[width] duration-500"
                      style={{ width: `${(done / tasks.length) * 100}%`, background: done === tasks.length ? 'var(--ok)' : 'rgba(255,255,255,0.5)' }} />
                  </div>
                )}
                <form onSubmit={addTask} className="mx-4 mb-1 flex items-center gap-2 h-9 px-2.5 rounded-lg border border-dashed border-white/[0.1] focus-within:border-white/[0.2] focus-within:border-solid transition-colors">
                  <Plus size={14} className="text-slate-500" />
                  <input ref={taskInputRef} value={newTask} onChange={e => setNewTask(e.target.value)}
                    placeholder="Add a task for today…"
                    className="flex-1 bg-transparent text-[13px] text-slate-100 placeholder:text-slate-500 outline-none" />
                  {newTask && <span className="kbd">↵</span>}
                </form>
                {tasks.length === 0 ? (
                  <Empty icon={CheckSquare} title="No tasks for today" body="Add one above, or set up repeating tasks in Checklist." />
                ) : (
                  <ul className="py-1.5">
                    {sortedTasks.slice(0, 12).map(t => {
                      const subs = t.subtasks || [];
                      const subDone = subs.filter(s => s.completed).length;
                      const open = expanded === t.id;
                      return (
                        <li key={t.id}>
                          <div className="group flex items-center gap-3 px-4 min-h-[42px] py-1.5 hover:bg-white/[0.02] transition-colors cursor-pointer"
                            onClick={() => subs.length && setExpanded(open ? null : t.id)}>
                            <Checkbox checked={!!t.completed} onChange={() => toggleTask(t)} />
                            <span className={`text-[13.5px] truncate strikethrough-draw ${t.completed ? 'strikethrough-completed' : 'text-slate-200'}`}>{t.title}</span>
                            {t.is_recurring && <Repeat2 size={12} className="text-slate-600 shrink-0" />}
                            <span className="ml-auto flex items-center gap-2.5 shrink-0">
                              {subs.length > 0 && (
                                <span className="text-[11.5px] text-slate-500 tabular-nums inline-flex items-center gap-1">
                                  {subDone}/{subs.length}
                                  <ChevronRight size={12} className="transition-transform" style={{ transform: open ? 'rotate(90deg)' : 'none' }} />
                                </span>
                              )}
                              <span className={`w-1.5 h-1.5 rounded-full ${PRIORITY_DOT[t.priority] || PRIORITY_DOT.medium}`} title={`${t.priority || 'medium'} priority`} />
                            </span>
                          </div>
                          {open && (
                            <ul className="pl-11 pr-4 pb-2 space-y-1 fade-up">
                              {subs.map(s => (
                                <li key={s.id} className="flex items-center gap-2.5 h-7">
                                  <Checkbox small checked={!!s.completed} onChange={() => toggleSub(t, s)} />
                                  <span className={`text-[12.5px] truncate ${s.completed ? 'text-slate-500 line-through' : 'text-slate-300'}`}>{s.title}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </li>
                      );
                    })}
                    {tasks.length > 12 && (
                      <li className="px-4 pt-1"><LinkButton onClick={() => setActiveTab('tasks')}>+{tasks.length - 12} more</LinkButton></li>
                    )}
                  </ul>
                )}
              </Card>

              <Card className="overflow-hidden">
                <CardHeader icon={AlertCircle} title="Needs attention" meta={attention.length || null}
                  action={<LinkButton onClick={() => setActiveTab('calendar')}>Calendar <ChevronRight size={12} /></LinkButton>} />
                {/* log extra income without leaving Today */}
                <div className="mx-4 mb-3 rounded-xl border border-white/[0.06] bg-white/[0.015] p-3">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[12.5px] font-medium text-slate-300 inline-flex items-center gap-1.5"><TrendingUp size={13} className="text-emerald-400" />Log extra income</span>
                    {extraToday > 0 && <span className="text-[12px] text-emerald-300 tabular-nums">+{fmt(extraToday)} today</span>}
                  </div>
                  <ExtraIncomeForm compact onSubmit={logExtra} />
                </div>
                {attention.length === 0 ? (
                  <p className="px-4 pb-4 text-[12.5px] text-slate-500">Nothing due — no overdue cards, close deadlines or open payments.</p>
                ) : (
                  <ul className="pb-1.5">
                    {attention.slice(0, 8).map(a => {
                      const K = ATTN_KIND[a.kind];
                      return (
                        <li key={a.kind + a.id} className="group flex items-center gap-3 px-4 min-h-[48px] py-1.5 hover:bg-white/[0.02] transition-colors">
                          <span className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0" style={{ background: K.color + '1c' }}>
                            <K.icon size={13} style={{ color: K.color }} />
                          </span>
                          <button onClick={a.open} className="flex-1 min-w-0 text-left cursor-pointer">
                            <p className="text-[13.5px] text-slate-200 truncate">{a.title}</p>
                            <p className="text-[11.5px] text-slate-500 truncate">{[K.label, a.sub].filter(Boolean).join(' · ')}</p>
                          </button>
                          {a.when && (
                            <span className={`text-[11.5px] tabular-nums shrink-0 ${a.tone === 'bad' ? 'text-rose-400' : a.tone === 'warn' ? 'text-amber-400' : 'text-slate-500'}`}>{a.when}</span>
                          )}
                          {a.action && (
                            <button onClick={a.action.run}
                              className="h-7 px-2.5 rounded-md text-[12px] text-slate-300 border border-white/[0.1] hover:bg-white/[0.07] hover:text-slate-50 cursor-pointer shrink-0 transition-colors">
                              {a.action.label}
                            </button>
                          )}
                        </li>
                      );
                    })}
                    {attention.length > 8 && <li className="px-4 pt-1 pb-1 text-[12px] text-slate-500">+{attention.length - 8} more on the Calendar</li>}
                  </ul>
                )}
              </Card>
            </div>

            {/* ── side column: schedule, timer, streak ── */}
            <div className="space-y-5 min-w-0">
              <MeetingsToday setActiveTab={setActiveTab} showToast={showToast} />

              <Card>
                <CardHeader icon={Timer} title="Focus" meta={focusedToday ? formatDuration(focusedToday) + ' today' : null}
                  action={<LinkButton onClick={() => setActiveTab('focus')}>Open <ChevronRight size={12} /></LinkButton>} />
                <div className="px-4 pb-4 space-y-2">
                  {running.map(s => (
                    <div key={s.id} className="flex items-center gap-2.5 h-10 px-3 rounded-lg border border-emerald-400/20 bg-emerald-400/[0.04]">
                      <span className="live-dot" />
                      <span className="text-[13px] text-slate-100 truncate flex-1">{s.label}</span>
                      <span className="font-mono text-[12.5px] text-slate-300 tabular-nums">{formatDuration(durationMs(s, now), { seconds: true })}</span>
                      <button onClick={() => stopSession(s.id)} className="icon-btn !w-6 !h-6" title="Stop"><Square size={10} fill="currentColor" /></button>
                    </div>
                  ))}
                  <form onSubmit={quickStart} className="flex items-center gap-2">
                    <input value={focusLabel} onChange={e => setFocusLabel(e.target.value)}
                      placeholder={running.length ? 'Start another in parallel…' : 'What are you working on?'}
                      className="input-premium flex-1 h-9 px-3 rounded-lg text-[13px]" />
                    <button type="submit" className="btn-primary h-9 w-9 rounded-lg flex items-center justify-center cursor-pointer" title="Start timer">
                      <Play size={13} fill="currentColor" />
                    </button>
                  </form>
                  {!running.length && recents.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {recents.map(r => (
                        <button key={r.label + r.project} onClick={() => startSession(r)}
                          className="h-6 px-2 rounded-md text-[11.5px] text-slate-400 hover:text-slate-100 bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.06] cursor-pointer transition-colors truncate max-w-full">
                          {r.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </Card>

              <StreakCard version={tasksVersion} onOpen={() => setActiveTab('tasks')} />
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
