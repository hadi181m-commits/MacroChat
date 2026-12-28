import type { AppData, BodyEntry, Profile } from './types';

const union = <T,>(mine: T[] | undefined, theirs: T[] | undefined, key: (t: T) => string) => {
  const m = new Map<string, T>();
  for (const x of theirs || []) m.set(key(x), x);
  for (const x of mine || []) m.set(key(x), x);
  return [...m.values()];
};
const mergeBody = (a?: BodyEntry[], b?: BodyEntry[]) => {
  const m = new Map<string, BodyEntry>();
  for (const e of [...(b || []), ...(a || [])]) if (e?.date) m.set(e.date, { date: e.date, m: { ...(m.get(e.date)?.m || {}), ...(e.m || {}) } });
  return [...m.values()].sort((x, y) => (x.date < y.date ? -1 : 1));
};
/** Both sides changed: keep everything, this device wins on the same entry. */
export function mergeData(mine: Partial<AppData>, theirs: Partial<AppData>): AppData {
  const p: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(mine.profile || {})) if (v !== '' && v != null) p[k] = v;
  return {
    v: 1,
    items: union(mine.items, theirs.items, (x) => x.id),
    targets: union(mine.targets, theirs.targets, (x) => x.from).sort((a, b) => (a.from < b.from ? -1 : 1)),
    profile: { ...(theirs.profile || {}), ...p } as Profile,
    weights: union(mine.weights, theirs.weights, (x) => x.date).sort((a, b) => (a.date < b.date ? -1 : 1)),
    body: mergeBody(mine.body, theirs.body),
    routines: union(mine.routines, theirs.routines, (x) => x.id),
    workouts: union(mine.workouts, theirs.workouts, (x) => x.id).sort((a, b) => a.start - b.start),
  };
}
/** Same fingerprint as the previous version of the app, so its saved sync state stays valid. */
export function hashData(t: AppData) {
  const extra = t.routines?.length || t.workouts?.length || t.body?.length;
  const s = JSON.stringify(extra ? [t.items, t.targets, t.profile, t.weights, t.routines || [], t.workouts || [], t.body || []] : [t.items, t.targets, t.profile, t.weights]);
  let n = 5381;
  for (let i = 0; i < s.length; i++) n = ((n << 5) + n + s.charCodeAt(i)) | 0;
  return `${s.length}:${n}`;
}
export const hasData = (t?: Partial<AppData> | null) => !!(t && (t.items?.length || t.weights?.length || t.routines?.length || t.workouts?.length || t.body?.length));
