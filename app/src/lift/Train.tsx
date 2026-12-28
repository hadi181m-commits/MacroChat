import { useState } from 'react';
import { Pencil, Play, Plus, Sparkles } from 'lucide-react';
import { ago, weekOf } from '../logic/dates';
import { fmtVol, groupOf, nextRoutine, startRoutine, volume } from '../logic/lifting';
import type { ActiveWorkout, Routine } from '../logic/types';
import { get, set, startSession, useStore } from '../state/store';
import { Button, Dialog, Empty, IconButton } from '../ui/kit';
import { uid } from '../logic/dates';
import { RoutineEditor } from './RoutineEditor';
import { AiBuilder } from './AiBuilder';
import { PlanBar } from './SetBar';

const groups = (r: Routine) => [...new Set(r.exercises.map((e) => groupOf(e.name, e.group)))].filter((g) => g !== 'Other').join(', ');
export function Train() {
  const routines = useStore((s) => s.routines), workouts = useStore((s) => s.workouts), today = useStore((s) => s.today), active = useStore((s) => s.active), first = useStore((s) => s.profile.weekStart ?? 0);
  const [edit, setEdit] = useState<Routine | null>(null), [ai, setAi] = useState(false), [pending, setPending] = useState<ActiveWorkout | null>(null);
  const next = nextRoutine(routines, workouts), wk = workouts.filter((w) => w.date >= weekOf(today, first));
  const last = (r: Routine) => { const w = [...workouts].filter((x) => x.routineId === r.id).sort((a, b) => b.start - a.start)[0]; return w ? `Last done ${ago(w.date, today)}` : 'Not done yet'; };
  const begin = (a: ActiveWorkout) => (get().active ? setPending(a) : startSession(a)), start = (r: Routine) => begin(startRoutine(r, workouts)), empty = () => begin({ id: uid(), name: 'Workout', routineId: '', start: Date.now(), exercises: [] });
  const rest = routines.filter((r) => r.id !== next?.id);
  return <div className="page"><div className="between"><h1 className="h1">Train</h1><div className="row g8"><IconButton icon={Sparkles} kind="fill" label="Build routines with AI" onClick={() => setAi(true)} /><IconButton icon={Plus} kind="fill" label="New routine" onClick={() => setEdit({ id: '', name: '', exercises: [] })} /></div></div>
    {next ? <section className="card stack g16" aria-label="Up next"><div className="between" style={{ alignItems: 'flex-start' }}><div className="grow"><p className="sm dim">Up next</p><h2 className="h1" style={{ marginTop: 2 }}>{next.name}</h2></div><IconButton icon={Pencil} label={`Edit ${next.name}`} onClick={() => setEdit(next)} /></div>
      <PlanBar sets={next.exercises.map((e) => e.sets)} />
      <ul className="list">{next.exercises.map((e) => <li key={e.id} className="between" style={{ padding: '9px 0' }}><span className="trunc">{e.name}</span><span className="num dim" style={{ whiteSpace: 'nowrap' }}>{e.sets} × {e.reps || '–'}</span></li>)}</ul>
      <Button kind="primary" block onClick={() => start(next)} style={{ minHeight: 56, fontSize: 17 }}><Play size={19} fill="currentColor" />Start workout</Button><p className="xs dim center">{last(next)}</p></section>
      : <section className="card"><Empty title="No routines yet" text="Pick exercises and set your sets and reps once, then start in one tap. If you already have a plan, AI can read it from text, a PDF or a screenshot."><Button kind="primary" onClick={() => setEdit({ id: '', name: '', exercises: [] })}>Build a routine</Button><Button onClick={() => setAi(true)}><Sparkles size={18} />Build with AI</Button></Empty></section>}
    {rest.length > 0 && <section className="stack g12" aria-label="Other routines"><h2 className="h2">Other routines</h2>{rest.map((r) => <article key={r.id} className="card routine"><div className="between" style={{ alignItems: 'flex-start' }}><button type="button" className="grow" style={{ minHeight: 44 }} onClick={() => setEdit(r)} aria-label={`Edit ${r.name}`}><span className="h2" style={{ display: 'block' }}>{r.name}</span><span className="sm dim">{groups(r) || 'Mixed'}. {r.exercises.length} exercises</span></button><Button size="small" kind="primary" onClick={() => start(r)} aria-label={`Start ${r.name}`}><Play size={16} fill="currentColor" />Start</Button></div><p className="xs dim">{last(r)}</p></article>)}</section>}
    <Button onClick={empty} block>Start an empty workout</Button>
    <section className="card" aria-label="This week"><h2 className="h2" style={{ marginBottom: 12 }}>This week</h2><dl className="stats"><div><dt>Workouts</dt><dd className="big">{wk.length}</dd></div><div><dt>Volume</dt><dd className="big">{fmtVol(wk.reduce((a, w) => a + volume(w), 0)).replace(/ (kg|t)$/, '')} <small>{fmtVol(wk.reduce((a, w) => a + volume(w), 0)).split(' ').pop()}</small></dd></div><div><dt>Sets</dt><dd className="big">{wk.reduce((a, w) => a + w.exercises.reduce((b, e) => b + e.sets.length, 0), 0)}</dd></div></dl></section>
    {edit && <RoutineEditor routine={edit} onClose={() => setEdit(null)} />}{ai && <AiBuilder onClose={() => setAi(false)} />}
    {pending && active && <Dialog title={`${active.name} is still running`} onClose={() => setPending(null)}><p className="dim">Only one workout can run at a time.</p><Button kind="primary" onClick={() => { setPending(null); set({ sessionOpen: true }); }}>Go back to it</Button><Button kind="soft-danger" onClick={() => { startSession(pending); setPending(null); }}>Discard it and start this one</Button></Dialog>}
  </div>;
}
