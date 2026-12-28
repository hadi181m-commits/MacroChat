import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Minus, Plus, X } from 'lucide-react';
import { uid } from '../logic/dates';
import { blankSet, finishWorkout, fmtClock, fmtSet, previousSets } from '../logic/lifting';
import type { LiveExercise, LiveSet } from '../logic/types';
import { set, setActive, toast, useStore } from '../state/store';
import { useBack } from '../ui/overlay';
import { Button, Dialog, IconButton, TwoTap } from '../ui/kit';
import { ExercisePicker } from './ExercisePicker';
import { SetBar } from './SetBar';
import { bumpRest, chime, skipRest, startRest, wakeAudio } from './rest';

export function useNow(on: boolean) { const [n, set] = useState(Date.now()); useEffect(() => { if (!on) return; set(Date.now()); const t = setInterval(() => set(Date.now()), 250); return () => clearInterval(t); }, [on]); return n; }
/** Compact rest bar. The chime is fired here so it also sounds while the workout is minimised. */
export function RestBar() {
  const end = useStore((s) => s.active?.restEnd || 0), total = useStore((s) => s.active?.restTotal || s.rest || 90), now = useNow(!!end), rung = useRef(0), left = Math.ceil((end - now) / 1000);
  useEffect(() => { if (end && left <= 0 && rung.current !== end) { rung.current = end; if (Date.now() - end < 4000) chime(); } }, [left, end]);
  if (!end) return null;
  const go = left <= 0;
  return <div className="rest" data-go={go || undefined} role="timer" aria-label={go ? 'Rest is over' : `Rest, ${left} seconds left`}>
    {!go && <span className="fillbar" style={{ transform: `scaleX(${Math.max(0, Math.min(1, left / total))})` }} />}
    <span className="big" style={{ fontSize: 27, padding: '0 10px', minWidth: 88 }}>{go ? 'Go' : fmtClock(left)}</span><span className="grow sm" style={{ fontWeight: 600 }}>{go ? <span className="num">{fmtClock(-left)} ago</span> : ''}</span>
    {!go && <><Button onClick={() => bumpRest(-15)} aria-label="15 seconds less" className="num">−15</Button><Button onClick={() => bumpRest(15)} aria-label="15 seconds more" className="num">+15</Button></>}
    <Button onClick={skipRest}>{go ? 'Done' : 'Skip'}</Button></div>;
}
const Elapsed = ({ start }: { start: number }) => <span className="num">{fmtClock((useNow(true) - start) / 1000)}</span>;

function Exercise({ e, i }: { e: LiveExercise; i: number }) {
  const workouts = useStore((s) => s.workouts), routines = useStore((s) => s.routines), rid = useStore((s) => s.active!.routineId), prev = previousSets(workouts, e.name);
  const r = e.plan ? null : routines.find((x) => x.id === rid)?.exercises.find((x) => x.name === e.name), plan = e.plan || (r && { sets: r.sets, reps: r.reps });
  const up = (f: (x: LiveExercise) => LiveExercise) => setActive((a) => ({ ...a, exercises: a.exercises.map((x) => (x.id === e.id ? f(x) : x)) })), one = (id: string, p: Partial<LiveSet>) => up((x) => ({ ...x, sets: x.sets.map((s) => (s.id === id ? { ...s, ...p } : s)) }));
  const tick = (s: LiveSet) => { wakeAudio(); one(s.id, { done: !s.done }); if (!s.done) { startRest(); try { navigator.vibrate?.(20); } catch { /* no vibration */ } } };
  const clean = (v: string) => v.replace(',', '.').replace(/[^\d.]/g, '');
  return <section className="card stack g12" id={`ex-${e.id}`} aria-label={e.name} style={{ scrollMarginTop: 8 }}>
    <div className="between" style={{ alignItems: 'flex-start' }}><div className="grow"><h2 className="h2">{e.name}</h2>{plan && <p className="sm acc num" style={{ marginTop: 3, fontWeight: 600 }}>Plan: {plan.sets} × {plan.reps || '–'}</p>}</div><TwoTap icon={X} label={`Remove ${e.name}`} confirm="Remove?" onConfirm={() => setActive((a) => ({ ...a, exercises: a.exercises.filter((x) => x.id !== e.id) }))} /></div>
    <div className="stack g8"><div className="sets" aria-hidden><span className="th">Set</span><span className="th">Previous</span><span className="th">kg</span><span className="th">Reps</span><span /></div>
      {e.sets.map((s, k) => { const p = prev[k]; return <div key={s.id} className="sets"><b className="num center dim">{k + 1}</b>
        {p ? <button type="button" className="prev num" onClick={() => one(s.id, { kg: p.kg ? String(p.kg) : '', reps: String(p.reps) })} aria-label={`Last time ${fmtSet(p)}. Copy to set ${k + 1}`}>{fmtSet(p)}</button> : <span className="prev" style={{ display: 'grid', placeItems: 'center' }}>–</span>}
        <input className={`in num ${s.done ? 'done' : ''}`} inputMode="decimal" value={s.kg} placeholder="0" onFocus={(x) => x.target.select()} onChange={(x) => one(s.id, { kg: clean(x.target.value) })} aria-label={`${e.name} set ${k + 1} weight in kg`} />
        <input className={`in num ${s.done ? 'done' : ''}`} inputMode="numeric" value={s.reps} placeholder={(plan?.reps || '').match(/\d+/)?.[0] || '0'} onFocus={(x) => x.target.select()} onChange={(x) => one(s.id, { reps: clean(x.target.value) })} aria-label={`${e.name} set ${k + 1} reps`} />
        <button type="button" className="check" aria-pressed={s.done} aria-label={`Set ${k + 1} of ${e.name} done`} onClick={() => tick(s)}><Check size={26} strokeWidth={3.4} /></button></div>; })}</div>
    <div className="row g8"><Button size="small" className="grow" onClick={() => up((x) => ({ ...x, sets: [...x.sets, blankSet(x.sets[x.sets.length - 1])] }))}><Plus size={17} />Add set</Button>{e.sets.length > 0 && <TwoTap icon={Minus} text="Remove set" label={`Remove the last set of ${e.name}`} onConfirm={() => up((x) => ({ ...x, sets: x.sets.slice(0, -1) }))} />}</div>
    <span className="sr">Exercise {i + 1}</span></section>;
}
export function Session() {
  const w = useStore((s) => s.active)!, [ask, setAsk] = useState(false), [add, setAdd] = useState(false), done = w.exercises.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0), all = w.exercises.reduce((a, e) => a + e.sets.length, 0), workouts = useStore((s) => s.workouts), hide = () => set({ sessionOpen: false });
  useBack(true, hide);
  const save = () => { const r = finishWorkout(w); set((s) => ({ active: null, sessionOpen: false, ...(r ? { workouts: [...s.workouts, r], justFinished: r } : null) })); if (!r) toast('No sets were ticked, so nothing was saved'); };
  return <div className="session" role="dialog" aria-modal aria-label={`${w.name} workout`}>
    <header className="session-top"><div className="row g8"><IconButton icon={ChevronDown} kind="fill" label="Minimise workout" onClick={hide} /><div className="grow" style={{ paddingLeft: 4 }}><h1 className="h2 trunc">{w.name}</h1><p className="sm dim num"><Elapsed start={w.start} />, {done} of {all} sets</p></div><Button size="small" kind="primary" onClick={() => setAsk(true)}>Finish</Button></div>
      {all > 0 && <SetBar w={w} onPick={(id) => document.getElementById(`ex-${id}`)?.scrollIntoView({ behavior: 'smooth' })} />}</header>
    <div className="scroll"><div className="page" style={{ maxWidth: 720 }}>
      {!w.exercises.length && <p className="dim center" style={{ padding: '32px 0' }}>Add your first exercise to begin.</p>}
      {w.exercises.map((e, i) => <Exercise key={e.id} e={e} i={i} />)}
      <Button onClick={() => setAdd(true)}><Plus size={18} />Add exercise</Button></div></div>
    <div className="foot" style={{ width: '100%', maxWidth: 720, margin: '0 auto', minHeight: 'env(safe-area-inset-bottom)' }}><RestBar /></div>
    {add && <ExercisePicker onClose={() => setAdd(false)} onDone={(n) => { setAdd(false); setActive((a) => ({ ...a, exercises: [...a.exercises, ...n.map((name) => { const p = previousSets(workouts, name); return { id: uid(), name, sets: (p.length ? p : [null, null, null]).map((x) => blankSet(x)) }; })] })); }} />}
    {ask && <Dialog title={done ? (done < all ? `Finish with ${all - done} sets left?` : 'Finish workout?') : 'Nothing ticked yet'} onClose={() => setAsk(false)}><p className="dim">{done ? (done < all ? 'Only the sets you ticked are saved.' : 'Every set is done.') : 'Tick the sets you did, or discard this workout.'}</p>{done > 0 && <Button kind="primary" onClick={save}>Finish and save</Button>}<Button onClick={() => setAsk(false)}>Keep going</Button><TwoTap text="Discard workout" label="Discard workout" confirm="Tap again to discard" onConfirm={() => set({ active: null, sessionOpen: false })} /></Dialog>}
  </div>;
}
