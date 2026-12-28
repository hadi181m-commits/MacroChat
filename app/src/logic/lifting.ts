import { iso, uid } from './dates';
import { num, n0 } from './nutrition';
import type { ActiveWorkout, DoneExercise, DoneSet, LiveSet, Routine, Workout } from './types';

export const EXERCISES: Record<string, string[]> = {
  Chest: ['Bench press', 'Incline bench press', 'Dumbbell bench press', 'Incline dumbbell press', 'Chest fly', 'Cable crossover', 'Push-up', 'Chest dip'],
  Back: ['Deadlift', 'Pull-up', 'Chin-up', 'Lat pulldown', 'Barbell row', 'Dumbbell row', 'Seated cable row', 'T-bar row', 'Face pull'],
  Legs: ['Squat', 'Front squat', 'Leg press', 'Romanian deadlift', 'Lunge', 'Bulgarian split squat', 'Leg extension', 'Leg curl', 'Hip thrust', 'Calf raise'],
  Shoulders: ['Overhead press', 'Dumbbell shoulder press', 'Lateral raise', 'Rear delt fly', 'Arnold press', 'Shrug'],
  Arms: ['Barbell curl', 'Dumbbell curl', 'Hammer curl', 'Preacher curl', 'Triceps pushdown', 'Skull crusher', 'Overhead triceps extension', 'Close-grip bench press'],
  Core: ['Plank', 'Hanging leg raise', 'Cable crunch', 'Ab wheel', 'Russian twist'],
};
export const GROUPS = [...Object.keys(EXERCISES), 'Other'];
export const exerciseList = Object.entries(EXERCISES).flatMap(([group, l]) => l.map((name) => ({ name, group })));
const known = Object.fromEntries(exerciseList.map((e) => [e.name.toLowerCase(), e.group]));
const guess: [string, RegExp][] = [
  ['Shoulders', /rear delt|lateral|shoulder|overhead press|military|arnold|delt|upright row/],
  ['Back', /row|pulldown|pull-?down|pull-?up|chin-?up|\blat\b|face pull|shrug|back ext|hyperext|deadlift/],
  ['Legs', /squat|lunge|leg |calf|calves|hip thrust|glute|hamstring|quad|hack|step-?up/],
  ['Chest', /bench|chest|\bfly\b|flye|push-?up|\bdip|pec|crossover/],
  ['Arms', /curl|tricep|bicep|skull|pushdown|forearm|kickback/],
  ['Core', /crunch|plank|\bab\b|\babs\b|core|twist|leg raise|sit-?up|wheel/],
];
const low = (s: unknown) => String(s || '').trim().toLowerCase();
export const groupOf = (name: string, group?: string) => group || known[low(name)] || guess.find(([, r]) => r.test(low(name)))?.[0] || 'Other';

export const volume = (w: { exercises: DoneExercise[] }) => w.exercises.reduce((a, e) => a + e.sets.reduce((b, s) => b + num(s.kg) * num(s.reps), 0), 0);
export const setCount = (w: { exercises: DoneExercise[] }) => w.exercises.reduce((a, e) => a + e.sets.length, 0);
export const minutes = (w: Workout) => (w.end && w.start ? Math.max(1, Math.round((w.end - w.start) / 6e4)) : 0);
export const fmtDur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
export const fmtVol = (v: number) => (v >= 1e4 ? `${(v / 1e3).toFixed(1)} t` : `${n0(v)} kg`);
export const fmtClock = (s: number) => {
  const t = Math.max(0, Math.floor(s)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), p = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(t % 60)}` : `${m}:${p(t % 60)}`;
};
export const fmtSet = (s?: DoneSet | null) => (!s ? '' : num(s.kg) ? `${num(s.kg)} × ${num(s.reps)}` : `${num(s.reps)} reps`);

/** Last time this exercise was done, in any workout. */
export function previousSets(workouts: Workout[], name: string): DoneSet[] {
  let best: { start: number; sets: DoneSet[] } | null = null;
  for (const w of workouts) {
    const e = w.exercises.find((x) => low(x.name) === low(name));
    if (e?.sets.length && (!best || w.start > best.start)) best = { start: w.start, sets: e.sets };
  }
  return best ? best.sets : [];
}
export const blankSet = (from?: { kg?: unknown; reps?: unknown } | null): LiveSet =>
  ({ id: uid(), kg: from?.kg ? String(from.kg) : '', reps: from?.reps ? String(from.reps) : '', done: false });
export function startRoutine(r: Routine, workouts: Workout[]): ActiveWorkout {
  return {
    id: uid(), name: r.name, routineId: r.id, start: Date.now(),
    exercises: r.exercises.map((e) => {
      const prev = previousSets(workouts, e.name), n = Math.max(1, num(e.sets) || 3);
      return { id: uid(), name: e.name, group: e.group || '', plan: { sets: n, reps: String(e.reps || '').trim() }, sets: Array.from({ length: n }, (_, i) => blankSet(prev[i] || prev[prev.length - 1])) };
    }),
  };
}
export function repeatWorkout(w: Workout): ActiveWorkout {
  return { id: uid(), name: w.name, routineId: w.routineId || '', start: Date.now(), exercises: w.exercises.map((e) => ({ id: uid(), name: e.name, group: e.group || '', sets: e.sets.map((s) => blankSet(s)) })) };
}
/** Only ticked sets are saved. */
export function finishWorkout(a: ActiveWorkout): Workout | null {
  const ex = a.exercises.map((e) => ({
    id: e.id, name: e.name, ...(e.group ? { group: e.group } : null),
    sets: e.sets.filter((s) => s.done).map((s) => ({ kg: num(s.kg), reps: num(s.reps) })),
  })).filter((e) => e.sets.length);
  return ex.length ? { id: a.id, date: iso(), start: a.start, end: Date.now(), name: a.name, routineId: a.routineId, exercises: ex } : null;
}
/** The routine after the one done most recently, so the plan simply rolls on. */
export function nextRoutine(routines: Routine[], workouts: Workout[]): Routine | null {
  if (!routines.length) return null;
  const last = [...workouts].sort((a, b) => b.start - a.start).find((w) => routines.some((r) => r.id === w.routineId));
  return last ? routines[(routines.findIndex((r) => r.id === last.routineId) + 1) % routines.length] : routines[0];
}
export const e1rm = (kg: number, reps: number) => (kg > 0 && reps > 0 && reps <= 12 ? kg * (1 + reps / 30) : 0);

/* ---------- After a workout: what changed since last time ---------- */
const round1 = (v: number) => Math.round(v * 10) / 10;
function digest(e: DoneExercise) {
  let top: DoneSet | null = null, best1 = 0, maxReps = 0, vol = 0, reps = 0;
  const at: Record<number, number> = {};
  for (const s of e.sets) {
    const kg = num(s.kg), r = num(s.reps);
    vol += kg * r; reps += r; maxReps = Math.max(maxReps, r); best1 = Math.max(best1, e1rm(kg, r)); at[kg] = Math.max(at[kg] || 0, r);
    if (!top || kg > top.kg || (kg === top.kg && r > top.reps)) top = { kg, reps: r };
  }
  return { name: e.name, group: groupOf(e.name, e.group), sets: e.sets, count: e.sets.length, top, maxKg: top?.kg || 0, best1, maxReps, vol, reps, at };
}
export type RowStatus = 'up' | 'same' | 'down' | 'new' | 'none';
export function summarise(w: Workout, all: Workout[]) {
  const past = all.filter((x) => x.id !== w.id && x.start < w.start).sort((a, b) => a.start - b.start);
  const now = w.exercises.map(digest);
  const same = (x: Workout) => (!!w.routineId && x.routineId === w.routineId) || low(x.name) === low(w.name);
  const prev = [...past].reverse().find(same) || null;
  const best: Record<string, ReturnType<typeof digest>> = {};
  for (const x of past) for (const e of x.exercises) {
    const d = digest(e), k = low(e.name), b = best[k];
    if (!b) { best[k] = d; continue; }
    b.maxKg = Math.max(b.maxKg, d.maxKg); b.best1 = Math.max(b.best1, d.best1); b.maxReps = Math.max(b.maxReps, d.maxReps); b.vol = Math.max(b.vol, d.vol);
    for (const [kg, r] of Object.entries(d.at)) b.at[+kg] = Math.max(b.at[+kg] || 0, r);
  }
  const records: { name: string; text: string }[] = [];
  for (const d of now) {
    const b = best[low(d.name)]; if (!b) continue;
    if (d.maxKg > b.maxKg && d.maxKg > 0) records.push({ name: d.name, text: `${round1(d.maxKg)} kg, up from ${round1(b.maxKg)} kg` });
    else if (d.best1 > b.best1 + 0.05) records.push({ name: d.name, text: `Estimated max ${Math.round(d.best1)} kg, up from ${Math.round(b.best1)} kg` });
    else if (d.maxKg === 0 && d.maxReps > b.maxReps && b.maxReps > 0) records.push({ name: d.name, text: `${d.maxReps} reps, up from ${b.maxReps}` });
  }
  const pd: Record<string, ReturnType<typeof digest>> = {};
  prev?.exercises.forEach((e) => { pd[low(e.name)] = digest(e); });
  const rows = now.map((d) => {
    const p = pd[low(d.name)];
    let status: RowStatus = !prev ? 'none' : !p ? 'new' : 'same';
    if (p) {
      if (d.maxKg > p.maxKg || (d.maxKg === p.maxKg && (d.reps > p.reps || (d.reps === p.reps && d.count > p.count)))) status = 'up';
      else if (d.maxKg < p.maxKg || d.vol < p.vol * 0.9) status = 'down';
    }
    return { name: d.name, group: d.group, status, now: fmtSet(d.top), before: p ? fmtSet(p.top) : '', sets: d.count, lighter: !!p && d.maxKg < p.maxKg, fewer: p ? p.count - d.count : 0 };
  });
  const focus: string[] = [], step = (g: string) => (g === 'Legs' || g === 'Back' ? 5 : 2.5);
  for (const r of rows) if (r.status === 'down') focus.push(r.lighter ? `${r.name}: get back to ${r.before} first, then build on it.` : r.fewer > 0 ? `${r.name}: same weight, but ${r.fewer} fewer ${r.fewer === 1 ? 'set' : 'sets'} than last time. Add ${r.fewer === 1 ? 'it' : 'them'} back first.` : `${r.name}: same weight, fewer reps than last time. Match those before adding weight.`);
  for (const d of now) {
    const kg = num(d.sets[0].kg), min = Math.min(...d.sets.map((s) => num(s.reps)));
    if (d.count >= 2 && kg > 0 && d.sets.every((s) => num(s.kg) === kg) && min >= 10 && !focus.some((f) => f.startsWith(d.name)))
      focus.push(`${d.name}: every set hit ${min} or more at ${round1(kg)} kg. Try ${round1(kg + step(d.group))} kg next time.`);
  }
  const flat = rows.filter((r) => r.status === 'same').map((r) => r.name);
  if (flat.length) focus.push(`${flat.slice(0, 2).join(' and ')} matched last time. Add one rep per set to move past it.`);
  if (!focus.length) focus.push(prev ? 'Everything moved forward. Keep the plan and add a little where it felt easy.' : 'Next time, match these numbers and add a rep where it felt easy.');
  const vol = volume(w), pv = prev ? volume(prev) : 0;
  return {
    prevDate: prev?.date || null, records, rows, focus: focus.slice(0, 4),
    stats: { minutes: minutes(w), volume: vol, sets: setCount(w), reps: now.reduce((a, d) => a + d.reps, 0) },
    deltas: prev ? { minutes: minutes(w) - minutes(prev), volumePct: pv ? Math.round(((vol - pv) / pv) * 100) : null, sets: setCount(w) - setCount(prev) } : null,
    title: records.length ? (records.length === 1 ? 'New personal best' : `${records.length} personal bests`) : prev ? (vol >= pv ? 'Stronger than last time' : 'Workout done') : 'First one logged',
  };
}
