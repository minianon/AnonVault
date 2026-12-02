import {
  LayoutDashboard, CheckSquare, Timer, Wallet, KanbanSquare, Lightbulb, CalendarRange, StickyNote, CalendarDays, Video,
} from 'lucide-react';

/* Primary sections, in sidebar order. Number keys 1–9 and 0 follow this order.
   `countKey` reads from the stats object App passes to the sidebar. */
export const NAV = [
  // Today = do it now · Calendar = everything dated, any day · Meetings = manage meetings · Checklist = manage tasks & habits
  { id: 'dashboard', label: 'Today',      icon: LayoutDashboard, group: 'Plan' },
  { id: 'calendar',  label: 'Calendar',   icon: CalendarDays, group: 'Plan' },
  { id: 'meetings',  label: 'Meetings',   icon: Video, countKey: 'meetingsToday', group: 'Plan' },
  { id: 'tasks',     label: 'Checklist',  icon: CheckSquare, countKey: 'pendingTasks', group: 'Plan' },
  { id: 'board',     label: 'Board',      icon: KanbanSquare, countKey: 'boardOpen', group: 'Plan' },
  { id: 'focus',     label: 'Focus',      icon: Timer, group: 'Track' },
  { id: 'money',     label: 'Money',      icon: Wallet, group: 'Track' },
  { id: 'ideas',     label: 'Ideas',      icon: Lightbulb, countKey: 'totalIdeas', group: 'Collect' },
  { id: 'timeline',  label: 'Hackathons', icon: CalendarRange, countKey: 'upcomingApplications', group: 'Collect' },
  // Snippets, Quotes and Posts as tabs of one section (NotesSection).
  { id: 'notes',     label: 'Notes',      icon: StickyNote, countKey: 'postNotesWaiting', group: 'Collect' },
];

/* Notes tabs. Opening one saves it first, so it works even before the
   Notes screen has loaded; the event switches an already-open one. */
export const NOTES_TABS = ['snippets', 'quotes', 'posts'];
export const NOTES_TAB_KEY = 'anonvault_notes_tab';
export function openNotes(setActiveTab, tab) {
  try { localStorage.setItem(NOTES_TAB_KEY, tab); } catch { /* ignore */ }
  window.dispatchEvent(new CustomEvent('anonvault:notes-tab', { detail: tab }));
  setActiveTab('notes');
}
