import { useRef, useState } from 'react';
import { GripVertical, Plus, X } from 'lucide-react';
import { uid } from '../logic/dates';
import { GROUPS, groupOf } from '../logic/lifting';
import type { Routine, RoutineExercise } from '../logic/types';
import { get, removeRoutine, saveRoutine, set, toast } from '../state/store';
import { Button, Field, IconButton, Sheet, Stepper, TwoTap } from '../ui/kit';
import { ExercisePicker } from './ExercisePicker';

/** Drag by the handle, or focus it and use the arrow keys. */
export function ExerciseList({ list, onChange }: { list: RoutineExercise[]; onChange: (l: RoutineExercise[]) => void }) {
  const box = useRef<HTMLUListElement>(null), cur = useRef(list); cur.current = list;
  const [drag, setDrag] = useState<string | null>(null);
  const move = (from: number, to: number) => { if (to < 0 || to >= cur.current.length || from === to) return; const l = [...cur.current]; l.splice(to, 0, l.splice(from, 1)[0]); onChange(l); };
  const up = (id: string, p: Partial<RoutineExercise>) => onChange(list.map((e) => (e.id === id ? { ...e, ...p } : e)));
  const over = (y: number, id: string) => { const rows = [...box.current!.children] as HTMLElement[], from = cur.current.findIndex((e) => e.id === id); const to = rows.findIndex((r, i) => { const b = r.getBoundingClientRect(); return i < from ? y < b.top + b.height / 2 : i > from ? y > b.top + b.height / 2 && y < b.bottom + 40 : false; }); if (to >= 0) move(from, to); };
  return <ul ref={box} className="stack g12">{list.map((e, i) => <li key={e.id} className="inset stack g8" style={drag === e.id ? { outline: '2.5px solid var(--accent)' } : undefined}>
    <div className="row g4"><button type="button" className="handle" aria-label={`Move ${e.name}. Position ${i + 1} of ${list.length}. Use the arrow keys`} onPointerDown={(ev) => { ev.currentTarget.setPointerCapture(ev.pointerId); setDrag(e.id); }} onPointerMove={(ev) => drag === e.id && over(ev.clientY, e.id)} onPointerUp={() => setDrag(null)} onPointerCancel={() => setDrag(null)}
      onKeyDown={(ev) => { const d = ev.key === 'ArrowUp' ? -1 : ev.key === 'ArrowDown' ? 1 : 0; if (d) { ev.preventDefault(); move(i, i + d); } }}><GripVertical size={20} /></button><span className="grow h3">{e.name}</span><IconButton icon={X} label={`Remove ${e.name}`} onClick={() => onChange(list.filter((x) => x.id !== e.id))} /></div>
    <div className="wrap" style={{ alignItems: 'center' }}><Stepper label="sets" unit=" sets" value={e.sets} min={1} max={12} onChange={(sets) => up(e.id, { sets })} /><label className="row g8"><span className="sm dim">Reps</span><input className="in num" style={{ width: 92, minHeight: 44, background: 'var(--bg-elevated)' }} value={e.reps} onChange={(x) => up(e.id, { reps: x.target.value.slice(0, 14) })} placeholder="8-10" aria-label={`Reps for ${e.name}`} /></label>
      <select className="in" style={{ width: 'auto', minHeight: 44, backgroundColor: 'var(--bg-elevated)' }} aria-label={`Muscle group for ${e.name}`} value={groupOf(e.name, e.group)} onChange={(x) => up(e.id, { group: x.target.value })}>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select></div></li>)}</ul>;
}
export function RoutineEditor({ routine, onClose }: { routine: Routine; onClose: () => void }) {
  const [name, setName] = useState(routine.name), [list, setList] = useState(routine.exercises), [add, setAdd] = useState(false);
  const save = () => { saveRoutine({ ...routine, name: name.trim() || 'Workout', exercises: list }); toast('Routine saved'); onClose(); };
  const del = () => { const at = get().routines.findIndex((r) => r.id === routine.id); removeRoutine(routine.id); onClose(); toast(`Deleted ${routine.name}`, { action: { label: 'Undo', run: () => set((s) => { const l = [...s.routines]; l.splice(at, 0, routine); return { routines: l }; }) } }); };
  return <Sheet tall title={routine.id ? 'Edit routine' : 'New routine'} onClose={onClose} foot={<>{routine.id && <TwoTap text="Delete" label="Delete routine" className="fit" onConfirm={del} />}<Button kind="primary" disabled={!list.length} onClick={save}>Save routine</Button></>}>
    <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Push day" />
    {list.length ? <ExerciseList list={list} onChange={setList} /> : <p className="dim">Add the exercises in the order you do them.</p>}
    <Button onClick={() => setAdd(true)}><Plus size={18} />Add exercises</Button>
    {add && <ExercisePicker onClose={() => setAdd(false)} onDone={(n) => { setList([...list, ...n.map((x) => ({ id: uid(), name: x, sets: 3, reps: '8-10' }))]); setAdd(false); }} />}
  </Sheet>;
}
