import { useEffect, useRef, useState } from 'react';
import { ChartColumn, Dumbbell, History as HistoryIcon, PanelLeftClose, PanelLeftOpen, PersonStanding, Play, Settings as Gear, Utensils, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import { fmtClock } from './logic/lifting';
import { set, services, takeAutoBackup, tick, useStore, raw, type AppMode, type View } from './state/store';
import { resolveConflict, startSync } from './state/sync';
import { startKeyboard, startOverlays, useBack } from './ui/overlay';
import { Button, Dialog, IconButton, Segmented, Toasts } from './ui/kit';
import { AuthGate, Splash } from './Auth';
import { Today } from './food/Today';
import { ChatDock } from './food/Chat';
import { Trends } from './food/Trends';
import { Train } from './lift/Train';
import { History, Summary } from './lift/History';
import { RestBar, Session, useNow } from './lift/Session';
import { Body } from './body/Body';
import { Settings } from './settings/Settings';

const NAV: Record<AppMode, { id: View; name: string; icon: LucideIcon }[]> = {
  food: [{ id: 'today', name: 'Today', icon: Utensils }, { id: 'trends', name: 'Trends', icon: ChartColumn }, { id: 'body', name: 'Body', icon: PersonStanding }, { id: 'settings', name: 'Settings', icon: Gear }],
  lift: [{ id: 'train', name: 'Train', icon: Dumbbell }, { id: 'history', name: 'History', icon: HistoryIcon }, { id: 'body', name: 'Body', icon: PersonStanding }, { id: 'settings', name: 'Settings', icon: Gear }],
};
const HOME: Record<AppMode, View> = { food: 'today', lift: 'train' }, VIEWS: Record<View, () => JSX.Element> = { today: Today, trends: Trends, train: Train, history: History, body: Body, settings: Settings };
const useWide = (q: string) => { const [m, set] = useState(() => matchMedia(q).matches); useEffect(() => { const l = matchMedia(q), f = () => set(l.matches); l.addEventListener('change', f); return () => l.removeEventListener('change', f); }, [q]); return m; };
/** Each mode remembers the screen it was left on. */
const lastView: Record<AppMode, View> = { food: 'today', lift: 'train' };
const switchMode = (mode: AppMode) => set((s) => { if (s.mode === mode) return {}; lastView[s.mode] = s.view; return { mode, view: lastView[mode] }; });
const ModeSwitch = ({ slim }: { slim?: boolean }) => { const mode = useStore((s) => s.mode); return <Segmented className="mode" hideText={slim} label="Food or Lift" value={mode} onChange={switchMode} options={[{ id: 'food', label: 'Food', icon: UtensilsCrossed }, { id: 'lift', label: 'Lift', icon: Dumbbell }]} />; };
function Sync({ slim }: { slim?: boolean }) {
  const s = useStore((x) => (x.user ? x.sync : 'local')), t = { idle: 'Synced', syncing: 'Syncing', offline: 'Offline', error: 'Not synced', local: 'On this device' }[s];
  return <button type="button" className="sync" data-s={s} aria-label={`${t}. Open settings`} onClick={() => set({ view: 'settings' })}><i />{!slim && t}</button>;
}
function ActiveBar() {
  const w = useStore((s) => s.active)!, now = useNow(true), done = w.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
  return <><RestBar /><button type="button" className="btn primary block" onClick={() => set({ sessionOpen: true })} style={{ justifyContent: 'space-between', minHeight: 54 }}><span className="row g8 trunc"><Play size={18} fill="currentColor" /><span className="trunc">{w.name}</span></span><span className="num" style={{ whiteSpace: 'nowrap' }}>{fmtClock((now - w.start) / 1000)}, {done} sets</span></button></>;
}
export function App() {
  const mode = useStore((s) => s.mode), view = useStore((s) => s.view), user = useStore((s) => s.user), local = useStore((s) => s.localOnly), active = useStore((s) => !!s.active), open = useStore((s) => s.sessionOpen), finished = useStore((s) => s.justFinished), conflict = useStore((s) => s.conflict);
  const wide = useWide('(min-width:1160px)'), main = useRef<HTMLElement>(null), foot = useRef<HTMLElement>(null), [shut, setShut] = useState(raw.get('mc_rail') === 'shut'), V = VIEWS[view];
  useEffect(() => { startOverlays(); startKeyboard(); takeAutoBackup(); const off = startSync(), t = setInterval(tick, 30000); document.addEventListener('visibilitychange', tick); return () => { off(); clearInterval(t); document.removeEventListener('visibilitychange', tick); }; }, []);
  useEffect(() => { main.current?.scrollTo(0, 0); }, [view]);
  // Toasts sit just above whatever is docked at the bottom.
  useEffect(() => { const f = foot.current; if (!f) return; const o = new ResizeObserver(() => document.documentElement.style.setProperty('--foot', innerWidth < 768 || view === 'today' ? `${f.offsetHeight}px` : '20px')); o.observe(f); return () => o.disconnect(); }, [view, !!user, local]);
  useBack(view !== HOME[mode], () => set({ view: HOME[mode] }));
  if (user === undefined && !local && !services.demo) return <Splash />;
  if (!user && !local && !services.demo) return <><AuthGate /><Toasts /></>;
  const split = view === 'today' && wide;
  return <><div className={`app ${split ? 'split' : ''}`} {...(open && active ? ({ inert: '' } as object) : null)}>
    <aside className={`rail ${shut ? 'shut' : ''}`}><ModeSwitch slim={shut} /><nav className="stack g4" aria-label="Main">{NAV[mode].map((n) => <button key={n.id} type="button" className="go" aria-label={n.name} aria-current={view === n.id ? 'page' : undefined} onClick={() => set({ view: n.id })}><n.icon size={20} strokeWidth={2.2} />{!shut && n.name}</button>)}</nav><span style={{ flex: 1 }} /><div className="between" style={shut ? { flexDirection: 'column' } : undefined}><Sync slim={shut} /><IconButton icon={shut ? PanelLeftOpen : PanelLeftClose} label={shut ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => { setShut(!shut); raw.set('mc_rail', shut ? null : 'shut'); }} /></div></aside>
    <header className="top"><ModeSwitch /><Sync /></header>
    <main className="scroll" ref={main} tabIndex={-1}><V key={view} /></main>
    <footer className="foot" ref={foot}>{active && !open && !split && <ActiveBar />}{view === 'today' && <ChatDock wide={split} />}
      <nav className="nav" aria-label="Main">{NAV[mode].map((n) => <button key={n.id} type="button" aria-current={view === n.id ? 'page' : undefined} onClick={() => set({ view: n.id })}><n.icon size={21} strokeWidth={2.2} />{n.name}</button>)}</nav></footer>
  </div>
    {open && active && <Session />}{finished && <Summary w={finished} onClose={() => set({ justFinished: null })} />}
    {conflict && <Dialog title="Which log do you want to keep?" onClose={() => {}}><p className="dim">This device and your account both have data. Combining keeps every entry from each.</p><Button kind="primary" onClick={() => resolveConflict('both')}>Combine them</Button><Button onClick={() => resolveConflict('cloud')}>Use my account’s ({conflict.items.length} entries)</Button><Button onClick={() => resolveConflict('device')}>Use this device’s</Button></Dialog>}
    <Toasts /></>;
}
