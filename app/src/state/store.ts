import { useSyncExternalStore } from 'react';
import { addDays, clock, iso, isDate, uid } from '../logic/dates';
import { buildLibrary } from '../logic/foods';
import { cleanItem, DEFAULT_TARGET, num } from '../logic/nutrition';
import { logBody, removeSite } from '../logic/body';
import type { ActiveWorkout, AppData, BodyEntry, ChatMsg, FoodDraft, FoodItem, LibFood, Macros, Profile, Routine, SiteId, TargetEntry, WeighIn, Workout } from '../logic/types';
import { demoData, demoServices } from '../services/demo';
import { liveServices } from '../services/live';
import type { Services, User } from '../services/types';

declare const __DEMO__: boolean;
export const services: Services = __DEMO__ ? demoServices() : liveServices();

/* ---------- Storage. Same keys as the previous version, so existing data is picked up as it is. ---------- */
const P = __DEMO__ ? 'demo_' : '';
export const load = <T,>(k: string, d: T): T => { try { const r = localStorage.getItem(P + k); return r ? (JSON.parse(r) as T) : d; } catch { return d; } };
/** False only when the device is really full. Blocked storage, as in a private window, is not that. */
export const save = (k: string, v: unknown) => { try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch (e) { return !(e instanceof DOMException && e.name === 'QuotaExceededError'); } };
export const raw = {
  get: (k: string) => { try { return localStorage.getItem(P + k); } catch { return null; } },
  set: (k: string, v: string | null) => { try { v === null ? localStorage.removeItem(P + k) : localStorage.setItem(P + k, v); } catch { /* private window */ } },
};
const KEY = { items: 'mc3_items', foodlib: 'mc3_foodlib', targets: 'mc3_targets', profile: 'mc3_profile', weights: 'mc3_weights', body: 'mc3_body', routines: 'mc3_routines', workouts: 'mc3_workouts', active: 'mc3_w_active', msgs: 'macro_chat_messages_v2' } as const;
export const DATA_KEYS = [...Object.values(KEY), 'mc3_backup', 'mc3_insight', 'mc_auto_backup'];

export type SyncState = 'idle' | 'syncing' | 'offline' | 'error' | 'local';
export type AppMode = 'food' | 'lift';
export type View = 'today' | 'trends' | 'train' | 'history' | 'body' | 'settings';
export interface Toast { id: number; text: string; tag?: string; action?: { label: string; run: () => void }; bad?: boolean; ms?: number }
export interface State {
  items: FoodItem[]; targets: TargetEntry[]; profile: Profile; weights: WeighIn[]; body: BodyEntry[]; routines: Routine[]; workouts: Workout[];
  active: ActiveWorkout | null; msgs: ChatMsg[]; foodlib: LibFood[];
  user: User | null | undefined; localOnly: boolean; sync: SyncState; syncedAt: string; conflict: AppData | null;
  mode: AppMode; view: View; date: string; today: string; rest: number; toasts: Toast[]; busy: boolean; sessionOpen: boolean; justFinished: Workout | null;
}
const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const blank: Profile = { sex: '', birthDate: '', heightCm: '', activity: 'moderate', goal: 'maintain' };
const d0 = __DEMO__ && !raw.get(KEY.items) ? demoData() : null;
const restRaw = raw.get('mc_rest');
const items0 = d0?.items ?? arr<FoodItem>(load(KEY.items, []));
const targets0 = d0?.targets ?? arr<TargetEntry>(load(KEY.targets, []));
let state: State = {
  items: items0, targets: targets0.length ? targets0 : [DEFAULT_TARGET], profile: d0?.profile ?? { ...blank, ...load(KEY.profile, blank) },
  weights: d0?.weights ?? arr(load(KEY.weights, [])), body: (d0?.body as BodyEntry[]) ?? arr(load(KEY.body, [])),
  routines: d0?.routines ?? arr(load(KEY.routines, [])), workouts: d0?.workouts ?? arr(load(KEY.workouts, [])),
  active: load(KEY.active, null), msgs: arr<ChatMsg>(load(KEY.msgs, [])).filter((m) => m.id !== 'welcome-1'), foodlib: buildLibrary(arr(load(KEY.foodlib, [])), items0),
  user: undefined, localOnly: raw.get('mc_local_only') === '1', sync: 'idle', syncedAt: '', conflict: null,
  mode: raw.get('mc_mode') === 'lift' ? 'lift' : 'food', view: raw.get('mc_mode') === 'lift' ? 'train' : 'today', date: iso(), today: iso(),
  rest: restRaw === null ? 90 : num(restRaw), toasts: [], busy: false, sessionOpen: false, justFinished: null,
};
const subs = new Set<() => void>();
export const get = () => state;
export function set(p: Partial<State> | ((s: State) => Partial<State>)) {
  const next = typeof p === 'function' ? p(state) : p, old = state;
  state = { ...state, ...next };
  if (state.items !== old.items) { state.foodlib = buildLibrary(old.foodlib, state.items); save(KEY.foodlib, state.foodlib); }
  for (const k of Object.keys(KEY) as (keyof typeof KEY)[]) if (k !== 'foodlib' && state[k] !== old[k]) {
    const v = k === 'msgs' ? state.msgs.slice(-80).map((m, i, l) => (i < l.length - 5 && m.imageDataUrl ? { ...m, imageDataUrl: null } : m)) : state[k];
    if (!save(KEY[k], v) && !storageWarned) { storageWarned = true; setTimeout(() => toast('This device is out of storage, so new entries may not be kept here.', { bad: true })); }
  }
  if (state.mode !== old.mode) raw.set('mc_mode', state.mode);
  if (state.rest !== old.rest) raw.set('mc_rest', String(state.rest));
  subs.forEach((f) => f());
}
let storageWarned = false;
if (d0) (Object.keys(d0) as (keyof AppData)[]).forEach((k) => k !== 'v' && save(KEY[k], d0[k]));
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
/** Re-renders only when the picked value changes. Pick stored values, not freshly built ones. */
export const useStore = <T,>(pick: (s: State) => T): T => useSyncExternalStore(subscribe, () => pick(state));

/* ---------- Toasts ---------- */
let tid = 0;
export function toast(text: string, o: Omit<Toast, 'id' | 'text'> = {}) {
  const t = { id: ++tid, text, ...o };
  set((s) => ({ toasts: [...s.toasts.slice(-1), t] }));
  setTimeout(() => dismiss(t.id), o.ms || (o.action ? 6000 : 3200));
}
export const dismiss = (id: number) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));

/* ---------- Food ---------- */
export function addFoods(drafts: FoodDraft[], date = state.date): FoodItem[] {
  const out = drafts.map((d) => cleanItem({ ...d, id: uid(), date, timestamp: clock() }));
  set((s) => ({ items: [...out, ...s.items] }));
  return out;
}
export const updateFood = (f: FoodItem) => set((s) => ({ items: s.items.map((i) => (i.id === f.id ? cleanItem(f) : i)) }));
export function removeFood(id: string) {
  const at = state.items.findIndex((i) => i.id === id), f = state.items[at];
  if (!f) return;
  set((s) => ({ items: s.items.filter((i) => i.id !== id) }));
  toast(`Removed ${f.name}`, { action: { label: 'Undo', run: () => set((s) => { const l = [...s.items]; l.splice(Math.min(at, l.length), 0, f); return { items: l }; }) } });
}
export const pushMsg = (m: Omit<ChatMsg, 'id' | 'timestamp'>) => { const x = { ...m, id: uid(), timestamp: clock() }; set((s) => ({ msgs: [...s.msgs, x] })); return x.id; };
export const setTargets = (m: Macros) => set((s) => ({ targets: [...s.targets.filter((t) => t.from !== s.today), { from: s.today, ...m }].sort((a, b) => (a.from < b.from ? -1 : 1)) }));

/* ---------- Body ---------- */
export const setProfile = (p: Partial<Profile>) => set((s) => ({ profile: { ...s.profile, ...p } }));
export const logWeight = (kg: number, date: string) => set((s) => ({ weights: [...s.weights.filter((w) => w.date !== date), { date, kg }].sort((a, b) => (a.date < b.date ? -1 : 1)) }));
export const removeWeight = (date: string) => set((s) => ({ weights: s.weights.filter((w) => w.date !== date) }));
export const logMeasurements = (date: string, m: BodyEntry['m']) => set((s) => ({ body: logBody(s.body, date, m) }));
export const removeMeasurement = (date: string, id: SiteId) => set((s) => ({ body: removeSite(s.body, date, id) }));

/* ---------- Lifting ---------- */
export const saveRoutine = (r: Routine) => set((s) => ({ routines: r.id ? s.routines.map((x) => (x.id === r.id ? r : x)) : [...s.routines, { ...r, id: uid() }] }));
export const addRoutines = (l: Routine[]) => set((s) => ({ routines: [...s.routines, ...l] }));
export const removeRoutine = (id: string) => set((s) => ({ routines: s.routines.filter((r) => r.id !== id) }));
export const removeWorkout = (id: string) => set((s) => ({ workouts: s.workouts.filter((w) => w.id !== id) }));
export const setActive = (f: (a: ActiveWorkout) => ActiveWorkout) => set((s) => (s.active ? { active: f(s.active) } : {}));
export const startSession = (a: ActiveWorkout) => set({ active: a, sessionOpen: true });

/* ---------- Whole data set ---------- */
export const snapshot = (): AppData => ({ v: 1, items: state.items, targets: state.targets, profile: state.profile, weights: state.weights, body: state.body, routines: state.routines, workouts: state.workouts });
/** Missing parts keep what is already here. */
export function applyData(d: Partial<AppData>) {
  set((s) => ({
    items: arr<FoodItem>(d.items), targets: arr<TargetEntry>(d.targets).length ? d.targets! : s.targets, profile: { ...s.profile, ...(d.profile || {}) },
    weights: arr<WeighIn>(d.weights), body: Array.isArray(d.body) ? d.body : s.body, routines: Array.isArray(d.routines) ? d.routines : s.routines, workouts: Array.isArray(d.workouts) ? d.workouts : s.workouts,
  }));
  return snapshot();
}
export function parseBackup(text: string): Partial<AppData> {
  const t = JSON.parse(text);
  if (!t || !Array.isArray(t.items)) throw new Error('not a backup');
  const by = (k: string) => (a: any, b: any) => (a[k] < b[k] ? -1 : 1);
  return {
    items: t.items.filter((i: any) => i && isDate(i.date)).map((i: any) => { const c = cleanItem(i); return c.id ? c : { ...c, id: uid() }; }),
    weights: arr<any>(t.weights).filter((w) => w && isDate(w.date) && num(w.kg) > 0).map((w) => ({ date: w.date, kg: num(w.kg) })).sort(by('date')),
    targets: arr<any>(t.targets).filter((x) => x && isDate(x.from)).map((x) => ({ from: x.from, protein: num(x.protein), carbs: num(x.carbs), fat: num(x.fat) })).sort(by('from')),
    ...(t.profile && typeof t.profile === 'object' ? { profile: t.profile } : null),
    ...(Array.isArray(t.routines) ? { routines: t.routines.filter((r: any) => r?.id && Array.isArray(r.exercises)) } : null),
    ...(Array.isArray(t.workouts) ? { workouts: t.workouts.filter((w: any) => w?.id && isDate(w.date) && Array.isArray(w.exercises)) } : null),
    ...(Array.isArray(t.body) ? { body: t.body.filter((b: any) => b && isDate(b.date) && b.m && typeof b.m === 'object') } : null),
  };
}
export const backupText = (d = snapshot()) => JSON.stringify({ app: 'MacroChat', exportedAt: new Date().toISOString(), ...d, version: 3 }, null, 2);

/* ---------- Automatic local backup: one snapshot a day, last three kept ---------- */
export interface AutoBackup { date: string; data: AppData }
export const autoBackups = () => arr<AutoBackup>(load('mc_auto_backup', []));
export function takeAutoBackup() {
  const l = autoBackups();
  if (l[0]?.date === state.today || !(state.items.length || state.workouts.length || state.weights.length)) return;
  const next = [{ date: state.today, data: snapshot() }, ...l].slice(0, 3);
  for (let n = next.length; n > 0; n--) if (save('mc_auto_backup', next.slice(0, n))) return;
}
/** Midnight passes while the app is open: move "today" along. */
export function tick() {
  const t = iso();
  if (t !== state.today) { set((s) => ({ today: t, date: s.date === s.today || s.date === addDays(t, -1) ? t : s.date })); takeAutoBackup(); }
}
