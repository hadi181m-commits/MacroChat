import { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Equal, Play, Trophy } from 'lucide-react';
import { addDays, fmt, long, short, weekOf } from '../logic/dates';
import { fmtDur, fmtSet, fmtVol, minutes, repeatWorkout, setCount, summarise, volume, type RowStatus } from '../logic/lifting';
import { n0 } from '../logic/nutrition';
import type { Workout } from '../logic/types';
import { get, removeWorkout, set, startSession, toast, useStore } from '../state/store';
import { DayBars } from '../ui/charts';
import { Button, Empty, Sheet, Tag, TwoTap } from '../ui/kit';

const ICON: Record<RowStatus, [typeof ArrowUp | null, string]> = { up: [ArrowUp, 'Up'], same: [Equal, 'Same'], down: [ArrowDown, 'Down'], new: [null, 'New'], none: [null, ''] };
export function Summary({ w, onClose }: { w: Workout; onClose: () => void }) {
  const s = summarise(w, get().workouts), d = s.deltas, sg = (v: number) => (v > 0 ? `+${v}` : String(v));
  return <Sheet title={w.name} onClose={onClose} foot={<Button kind="primary" onClick={onClose}>Done</Button>}>
    <div><h3 className="h1">{s.title}</h3><p className="dim sm" style={{ marginTop: 4 }}>{long(w.date)}{s.prevDate ? `, compared with ${short(s.prevDate)}` : ''}</p></div>
    <dl className="stats"><div><dt>Time</dt><dd className="big">{s.stats.minutes} <small>min</small></dd></div><div><dt>Volume</dt><dd className="big">{n0(s.stats.volume)} <small>kg</small></dd>{d?.volumePct != null && <span className="xs dim num">{sg(d.volumePct)}%</span>}</div><div><dt>Sets</dt><dd className="big">{s.stats.sets}</dd>{d && <span className="xs dim num">{d.sets ? sg(d.sets) : 'Same'}</span>}</div></dl>
    {s.records.length > 0 && <section className="inset stack g8"><h4 className="row g8 h3"><Trophy size={18} className="acc" />Personal bests</h4>{s.records.map((r) => <p key={r.name}><b>{r.name}</b><br /><span className="sm dim num">{r.text}</span></p>)}</section>}
    <ul className="list">{s.rows.map((r) => { const [I, t] = ICON[r.status]; return <li key={r.name} className="between" style={{ padding: '10px 0' }}><div className="grow"><div className="trunc" style={{ fontWeight: 600 }}>{r.name}</div><div className="xs dim num">{r.sets} sets{r.before ? `, was ${r.before}` : ''}</div></div><b className="num">{r.now}</b>{t && <span className={`row g4 sm ${r.status === 'up' ? 'good' : r.status === 'down' ? 'warn' : 'dim'}`} style={{ width: 62, fontWeight: 600 }}>{I && <I size={15} strokeWidth={2.8} />}{t}</span>}</li>; })}</ul>
    <section className="stack g8"><h4 className="h3">Next time</h4><ul className="stack g8" style={{ listStyle: 'disc', paddingLeft: 18 }}>{s.focus.map((f) => <li key={f}>{f}</li>)}</ul></section>
  </Sheet>;
}
function Item({ w, onSummary }: { w: Workout; onSummary: () => void }) {
  const [open, setOpen] = useState(false);
  const del = () => { removeWorkout(w.id); toast(`Deleted ${w.name}`, { action: { label: 'Undo', run: () => set((s) => ({ workouts: [...s.workouts, w].sort((a, b) => a.start - b.start) })) } }); };
  return <article className="card" style={{ paddingTop: 8, paddingBottom: open ? 16 : 8 }}><button type="button" className="tap" aria-expanded={open} onClick={() => setOpen(!open)}><span className="grow"><span className="h2 trunc" style={{ display: 'block' }}>{w.name}</span><span className="sm dim num">{fmt(w.date)}. {fmtDur(minutes(w))}, {setCount(w)} sets, {fmtVol(volume(w))}</span></span><ChevronDown size={20} className="dim" style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform .2s' }} /></button>
    {open && <div className="stack g12"><ul className="list">{w.exercises.map((e) => <li key={e.id} style={{ padding: '10px 0' }}><b>{e.name}</b><div className="wrap num sm" style={{ marginTop: 5, gap: '4px 14px' }}>{e.sets.map((s, i) => <span key={i} className="dim">{fmtSet(s)}</span>)}</div></li>)}</ul>
      <div className="wrap"><Button size="small" onClick={onSummary}>Summary</Button><Button size="small" onClick={() => { if (get().active) return toast('Finish the workout in progress first'); startSession(repeatWorkout(w)); }}><Play size={15} fill="currentColor" />Repeat</Button><TwoTap text="Delete" label={`Delete ${w.name}`} onConfirm={del} /></div></div>}</article>;
}
export function History() {
  const workouts = useStore((s) => s.workouts), today = useStore((s) => s.today), first = useStore((s) => s.profile.weekStart ?? 0), [n, setN] = useState(12), [sum, setSum] = useState<Workout | null>(null), [pick, setPick] = useState<string | null>(null);
  const list = [...workouts].sort((a, b) => b.start - a.start), wk0 = weekOf(today, first), weeks = Array.from({ length: 8 }, (_, i) => addDays(wk0, -7 * (7 - i)));
  const vol = (d: string) => Math.round(workouts.filter((w) => weekOf(w.date, first) === d).reduce((a, w) => a + volume(w), 0));
  let last = '';
  return <div className="page"><div className="between"><h1 className="h1">History</h1>{list.length > 0 && <Tag>{list.length} workouts</Tag>}</div>
    {!list.length ? <section className="card"><Empty title="No workouts yet" text="Finish a workout and it shows up here, with what changed since the time before."><Button kind="primary" onClick={() => set({ view: 'train' })}>Go to Train</Button></Empty></section> : <>
      <section className="card stack g8"><h2 className="h2">Weekly volume</h2><DayBars label="Volume lifted per week" unit="kg" today={wk0} picked={pick} onPick={setPick} days={weeks.map((d) => ({ date: d, v: vol(d) }))} /><p className="xs dim">Each bar is a week, labelled by its first day. The lighter one is still going.</p></section>
      {list.slice(0, n).map((w) => { const m = fmt(w.date, { month: 'long', year: 'numeric' }), head = m !== last; last = m; return <div key={w.id} className="stack g12">{head && <h2 className="h3 dim" style={{ marginTop: 6 }}>{m}</h2>}<Item w={w} onSummary={() => setSum(w)} /></div>; })}
      {list.length > n && <Button onClick={() => setN(n + 20)}>Show older workouts</Button>}</>}
    {sum && <Summary w={sum} onClose={() => setSum(null)} />}</div>;
}
