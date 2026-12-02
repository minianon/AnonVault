import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NAV } from '../nav';
import { Search, PanelLeftClose, PanelLeftOpen, Square, X, Download } from 'lucide-react';
import Logo from './Logo';
import { sessions, isRunning, durationMs, formatDuration, useNow, stopSession } from '../services/focus';
import { board, dueInfo } from '../services/board';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/* Collapsing animates only the width. Every icon sits at the same x in both
   states (the rail is 60px and every row keeps the same left padding), so
   nothing slides sideways; labels just fade and get clipped by the edge.
   Blocks that only exist when expanded collapse their height with a
   grid-rows transition instead of popping in and out. */
const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';

function Fade({ show, children, className = '' }) {
  return (
    <span className={`whitespace-nowrap transition-opacity ${className}`}
      style={{ opacity: show ? 1 : 0, transitionDuration: show ? '220ms' : '120ms', transitionDelay: show ? '80ms' : '0ms' }}>
      {children}
    </span>
  );
}

function Collapse({ open, children }) {
  return (
    <div className="grid transition-[grid-template-rows,opacity] duration-300"
      style={{ gridTemplateRows: open ? '1fr' : '0fr', opacity: open ? 1 : 0, transitionTimingFunction: EASE }}>
      <div className="overflow-hidden min-h-0">{children}</div>
    </div>
  );
}

export default function Sidebar({ activeTab, setActiveTab, stats, mobileOpen, setMobileOpen, onOpenPalette, onBackup }) {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('anonvault_sidebar_collapsed') === 'true');
  const toggle = () => {
    setCollapsed(c => {
      localStorage.setItem('anonvault_sidebar_collapsed', String(!c));
      return !c;
    });
  };

  // "[" toggles the sidebar, like most desktop tools.
  useEffect(() => {
    const onKey = e => {
      if (e.key !== '[' || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      if (document.querySelector('.modal-overlay')) return;
      toggle();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const boardOverdue = board.useAll().filter(i => dueInfo(i)?.tone === 'bad').length;
  const all = sessions.useAll();
  const running = all.filter(isRunning);
  const now = useNow(1000, running.length > 0);

  const total = stats.totalTasks || 0;
  const done = stats.completedTasks || 0;

  // Tablets (768–1023px) get a permanent icon rail; phones get a drawer.
  const [rail, setRail] = useState(() => window.matchMedia('(min-width: 768px) and (max-width: 1023.98px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px) and (max-width: 1023.98px)');
    const on = () => { setRail(mq.matches); if (window.innerWidth >= 768) setMobileOpen(false); };
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const go = id => { setActiveTab(id); setMobileOpen(false); };

  // Sliding highlight: measure the active row and glide a pill to it.
  const listRef = useRef(null);
  const [pill, setPill] = useState(null);
  useLayoutEffect(() => {
    const el = listRef.current?.querySelector(`[data-nav="${activeTab}"]`);
    if (el) setPill({ top: el.offsetTop, height: el.offsetHeight });
  }, [activeTab]);
  // The phone drawer is always full width; collapse applies to the rail and desktop.
  const open = mobileOpen || (!collapsed && !rail);
  // Only the desktop sidebar can be expanded; the tablet rail and phone drawer can't.
  const canExpand = collapsed && !rail && !mobileOpen;

  return (
    <>
      <div
        className={`fixed inset-0 bg-black/60 z-40 md:hidden transition-opacity duration-200 ${mobileOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={() => setMobileOpen(false)}
      />

      <aside
        className={`glass-sidebar h-full flex flex-col shrink-0 select-none overflow-hidden
          fixed md:static inset-y-0 left-0 z-50 w-[260px] md:w-[60px] ${open ? 'lg:w-[232px]' : 'lg:w-[60px]'}
          ${mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
        style={{ transition: `width 300ms ${EASE}, transform 300ms ${EASE}` }}>

        {/* Brand: collapse sits here; when collapsed, hovering the logo turns it into "expand". */}
        <div className="h-14 flex items-center shrink-0 pl-[19px] pr-2.5">
          <button onClick={() => (canExpand ? toggle() : go('dashboard'))}
            className="group/brand flex items-center gap-2.5 min-w-0 cursor-pointer"
            title={canExpand ? 'Expand sidebar  [' : 'AnonVault'} aria-label={canExpand ? 'Expand sidebar' : 'AnonVault'}>
            <span className="relative w-[22px] h-[22px] shrink-0 grid place-items-center">
              <Logo size={22} className={`transition-opacity duration-150 ${canExpand ? 'group-hover/brand:opacity-0' : ''}`} />
              {canExpand && <PanelLeftOpen size={16} className="absolute text-slate-300 opacity-0 group-hover/brand:opacity-100 transition-opacity duration-150" />}
            </span>
            <Fade show={open} className="text-[14px] font-semibold tracking-[-0.01em] text-slate-100">AnonVault</Fade>
          </button>
          {open && !mobileOpen && (
            <button onClick={toggle} className="icon-btn !w-7 !h-7 hidden lg:inline-flex ml-auto text-slate-500"
              title="Collapse sidebar  [" aria-label="Collapse sidebar">
              <PanelLeftClose size={15} />
            </button>
          )}
          <button onClick={() => setMobileOpen(false)} className="icon-btn md:hidden ml-auto" aria-label="Close navigation">
            <X size={15} />
          </button>
        </div>

        {/* Search */}
        <div className="px-2.5 pb-3">
          <button onClick={onOpenPalette}
            className="w-full h-8 rounded-lg border border-white/[0.07] bg-white/[0.025] hover:bg-white/[0.05] hover:border-white/[0.1] transition-colors cursor-pointer flex items-center gap-2 pl-[12px] pr-2 text-slate-500 overflow-hidden"
            title="Search and commands">
            <Search size={14} className="shrink-0" />
            <Fade show={open} className="text-[12.5px] flex-1 text-left">Search…</Fade>
            <Fade show={open} className="flex items-center gap-0.5">
              <span className="kbd">{isMac ? '⌘' : 'Ctrl'}</span><span className="kbd">K</span>
            </Fade>
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden min-h-0 px-2.5 pb-2">
          <div ref={listRef} className="relative">
            {pill && (
              <span aria-hidden="true" className="absolute left-0 right-0 rounded-lg bg-white/[0.07] pointer-events-none"
                style={{ top: pill.top, height: pill.height, transition: `top 260ms ${EASE}, height 260ms ${EASE}` }}>
                <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[2px] h-3.5 rounded-full bg-[var(--accent)]" />
              </span>
            )}
            {NAV.map(({ id, label, icon: Icon, countKey, group }, i) => {
              const active = activeTab === id;
              const count = countKey ? stats[countKey] : 0;
              const alert = id === 'board' && boardOverdue > 0;
              const live = id === 'focus' && running.length > 0;
              const newGroup = i === 0 || NAV[i - 1].group !== group;
              return (
                <div key={id}>
                  {newGroup && (
                    <div className={`relative flex items-end pb-1 ${i === 0 ? 'h-5' : 'h-7'}`}>
                      <Fade show={open} className="pl-[12px] text-[11px] font-medium text-slate-600 tracking-[0.02em]">{group}</Fade>
                      {i > 0 && (
                        <span className="absolute left-[14px] right-[14px] bottom-2.5 h-px bg-white/[0.06] transition-opacity duration-200"
                          style={{ opacity: open ? 0 : 1 }} />
                      )}
                    </div>
                  )}
                  <button data-nav={id} onClick={() => go(id)}
                    className={`nav-item group relative !pl-[12px] !bg-transparent ${active ? 'active' : 'hover:!bg-white/[0.04]'}`}
                    title={i < 10 ? `${label} · press ${i === 9 ? 0 : i + 1}` : label}
                    aria-current={active ? 'page' : undefined}>
                    <span className="relative shrink-0">
                      <Icon size={15} className="nav-icon" strokeWidth={active ? 2.1 : 1.8} />
                      {live && <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-400 transition-opacity"
                        style={{ opacity: open ? 0 : 1 }} />}
                      {alert && !open && <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-rose-400" />}
                    </span>
                    <Fade show={open} className="flex-1 text-left">{label}</Fade>
                    <Fade show={open} className="flex items-center">
                      {live ? (
                        <span className="live-dot" />
                      ) : count > 0 ? (
                        <span title={alert ? `${boardOverdue} overdue` : undefined}
                          className={`min-w-[20px] h-[18px] px-1.5 rounded-full text-[11px] font-medium tabular-nums leading-[18px] text-center ${
                            alert ? 'bg-rose-400/15 text-rose-300'
                              : active ? 'bg-white/[0.12] text-slate-100' : 'bg-white/[0.05] text-slate-400'}`}>
                          {count > 99 ? '99+' : count}
                        </span>
                      ) : null}
                    </Fade>
                  </button>
                </div>
              );
            })}
          </div>
        </nav>

        {/* Now tracking */}
        <Collapse open={open && running.length > 0}>
          <div className="mx-3 mb-3 w-[208px] rounded-lg border border-emerald-400/20 bg-emerald-400/[0.04] p-2.5 space-y-2">
            <div className="flex items-center gap-2">
              <span className="live-dot" />
              <span className="text-[11.5px] font-medium text-emerald-400 whitespace-nowrap">
                {running.length > 1 ? `${running.length} timers running` : 'Tracking'}
              </span>
            </div>
            {running.slice(0, 3).map(s => (
              <div key={s.id} className="flex items-center gap-2">
                <button onClick={() => go('focus')} className="flex-1 min-w-0 text-left cursor-pointer">
                  <p className="text-[12.5px] text-slate-200 truncate leading-tight">{s.label}</p>
                </button>
                <span className="font-mono text-[11.5px] text-slate-400 tabular-nums">{formatDuration(durationMs(s, now), { seconds: true })}</span>
                <button onClick={() => stopSession(s.id)} className="w-5 h-5 rounded flex items-center justify-center text-slate-500 hover:text-slate-100 hover:bg-white/[0.08] cursor-pointer" title="Stop">
                  <Square size={9} fill="currentColor" />
                </button>
              </div>
            ))}
          </div>
        </Collapse>

        {/* Footer: today's progress (the ring stays as an icon when collapsed) and backup */}
        <div className="border-t border-white/[0.06] shrink-0 px-2.5 py-2.5">
          <div className={`flex items-center gap-1 ${open ? '' : 'flex-col'}`}>
            <button onClick={() => go('tasks')} title={total ? `Today's checklist: ${done} of ${total} done` : "Today's checklist"}
              className={`min-w-0 flex items-center gap-3 rounded-lg hover:bg-white/[0.04] transition-colors cursor-pointer text-left overflow-hidden ${open ? 'flex-1 p-1.5' : 'p-[7px]'}`}>
              <svg width="26" height="26" viewBox="0 0 30 30" className="-rotate-90 shrink-0" aria-hidden="true">
                <circle cx="15" cy="15" r="12" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3.5" />
                <circle cx="15" cy="15" r="12" fill="none" stroke={total && done === total ? 'var(--ok)' : 'var(--accent)'} strokeWidth="3.5" strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 12} strokeDashoffset={2 * Math.PI * 12 * (1 - (total ? done / total : 0))}
                  style={{ transition: 'stroke-dashoffset .7s var(--ease)' }} />
              </svg>
              <Fade show={open} className="min-w-0">
                <span className="block text-[12.5px] text-slate-200 leading-tight">{total ? `${done} of ${total} done` : 'No tasks today'}</span>
                <span className="block text-[11.5px] text-slate-500 leading-tight mt-0.5">Today’s checklist</span>
              </Fade>
            </button>
            {onBackup && (
              <button onClick={onBackup} className="icon-btn !w-8 !h-8 shrink-0 text-slate-500" title="Download a backup" aria-label="Download a backup"><Download size={14} /></button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
