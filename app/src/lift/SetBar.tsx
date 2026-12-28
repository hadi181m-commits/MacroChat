import type { ActiveWorkout } from '../logic/types';
/** The session as one bar: a block per exercise, a cell per set. Cells fill as sets are ticked. */
export function SetBar({ w, onPick }: { w: ActiveWorkout; onPick: (id: string) => void }) {
  return <div className="setbar" role="group" aria-label="Session progress">{w.exercises.map((e) => { const d = e.sets.filter((s) => s.done).length; return <button key={e.id} type="button" style={{ flex: `${Math.max(1, e.sets.length)} 1 0` }} aria-label={`${e.name}: ${d} of ${e.sets.length} sets done. Go to it`} onClick={() => onPick(e.id)}>{e.sets.map((s) => <i key={s.id} data-d={s.done || undefined} />)}</button>; })}</div>;
}
export const PlanBar = ({ sets }: { sets: number[] }) => <div className="setbar still" style={{ height: 10 }} aria-hidden>{sets.map((n, i) => <span key={i} style={{ flex: `${n} 1 0` }}>{Array.from({ length: n }, (_, k) => <i key={k} data-d />)}</span>)}</div>;
