import { addDays, age, daysInMonth, iso, monthOf, weekOf } from './dates';
import type { FoodItem, Macros, MealId, Profile, TargetEntry } from './types';

export const MEALS: { id: MealId; name: string }[] = [
  { id: 'breakfast', name: 'Breakfast' }, { id: 'lunch', name: 'Lunch' },
  { id: 'dinner', name: 'Dinner' }, { id: 'snacks', name: 'Snacks' },
];
const mealIds = MEALS.map((m) => m.id);
export const ACTIVITIES = [
  { id: 'sedentary', label: 'Sedentary', note: 'Desk job, little exercise', f: 1.2 },
  { id: 'light', label: 'Light', note: '1–3 workouts a week', f: 1.375 },
  { id: 'moderate', label: 'Moderate', note: '3–5 workouts a week', f: 1.55 },
  { id: 'high', label: 'High', note: '6–7 workouts a week', f: 1.725 },
  { id: 'athlete', label: 'Very high', note: 'Hard training and an active job', f: 1.9 },
];
export const GOALS = [
  { id: 'cut', label: 'Fat loss', adj: -0.2, protein: 2.2 },
  { id: 'recomp', label: 'Recomposition', adj: -0.05, protein: 2.2 },
  { id: 'maintain', label: 'Maintain', adj: 0, protein: 1.8 },
  { id: 'lean_bulk', label: 'Lean bulk', adj: 0.1, protein: 2 },
];
export const goalOf = (p: Profile) => GOALS.find((g) => g.id === p.goal) || GOALS[2];

export const num = (v: unknown) => Number(v) || 0;
export const r1 = (v: number) => Math.round(v * 10) / 10;
export const kcalOf = (m: { protein: unknown; carbs: unknown; fat: unknown }) =>
  Math.round(4 * num(m.protein) + 4 * num(m.carbs) + 9 * num(m.fat));
/** "1,240" everywhere, whatever the phone's language. */
export const n0 = (v: number) => Math.round(v).toLocaleString('en-US');

export function cleanItem(t: Partial<FoodItem> & { id?: unknown }): FoodItem {
  return {
    id: String(t.id || ''), name: String(t.name || 'Food item').slice(0, 120),
    grams: Math.round(num(t.grams)), calories: Math.round(num(t.calories)),
    protein: r1(num(t.protein)), carbs: r1(num(t.carbs)), fat: r1(num(t.fat)),
    date: t.date || iso(), timestamp: t.timestamp || '',
    meal: mealIds.includes(t.meal as MealId) ? (t.meal as MealId) : '',
    ...(t.src ? { src: String(t.src).slice(0, 40) } : null),
  };
}

export const DEFAULT_TARGET: TargetEntry = { from: '2000-01-01', protein: 165, carbs: 220, fat: 73 };
/** Targets are dated, so old days keep the goals they had. */
export function targetOn(list: TargetEntry[], date: string): TargetEntry {
  let r: TargetEntry | null = null;
  for (const t of list) if (t.from <= date) r = t;
  return r || list[0] || DEFAULT_TARGET;
}
export interface Totals extends Macros { calories: number; n: number }
export const ZERO: Totals = { calories: 0, protein: 0, carbs: 0, fat: 0, n: 0 };
export const sum = (items: { calories: number; protein: number; carbs: number; fat: number }[]): Totals =>
  items.reduce<Totals>((a, i) => ({
    calories: a.calories + num(i.calories), protein: a.protein + num(i.protein),
    carbs: a.carbs + num(i.carbs), fat: a.fat + num(i.fat), n: a.n + 1,
  }), ZERO);
export function byDay(items: FoodItem[]) {
  const e: Record<string, Totals> = {};
  for (const i of items) {
    const d = e[i.date] || (e[i.date] = { ...ZERO });
    d.calories += num(i.calories); d.protein += num(i.protein); d.carbs += num(i.carbs); d.fat += num(i.fat); d.n++;
  }
  return e;
}
export function periodDays(kind: 'week' | 'month', anchor: string, first = 0) {
  if (kind === 'week') { const s = weekOf(anchor, first); return Array.from({ length: 7 }, (_, i) => addDays(s, i)); }
  const s = monthOf(anchor); return Array.from({ length: daysInMonth(s) }, (_, i) => addDays(s, i));
}
/** Averages over finished days that have entries. Today is left out until it is over. */
export function periodStats(days: Record<string, Totals>, range: string[], targets: TargetEntry[], today: string) {
  const past = range.filter((d) => d < today), logged = past.filter((d) => days[d]?.n > 0);
  const avg = (k: 'calories' | 'protein' | 'carbs' | 'fat') => (logged.length ? logged.reduce((a, d) => a + days[d][k], 0) / logged.length : 0);
  const tavg = (f: (t: TargetEntry) => number) => (logged.length ? logged.reduce((a, d) => a + f(targetOn(targets, d)), 0) / logged.length : 0);
  return {
    elapsed: past.length, logged: logged.length,
    calories: avg('calories'), protein: avg('protein'), carbs: avg('carbs'), fat: avg('fat'),
    target: { calories: tavg(kcalOf), protein: tavg((t) => t.protein), carbs: tavg((t) => t.carbs), fat: tavg((t) => t.fat) },
    onTarget: logged.filter((d) => { const t = kcalOf(targetOn(targets, d)); return Math.abs(days[d].calories - t) <= t * 0.1; }).length,
  };
}

export function metabolism(p: Profile, kg: number | null, today = iso()) {
  const a = age(p.birthDate, today), h = num(p.heightCm);
  if (!kg || a === null || h <= 0 || (p.sex !== 'male' && p.sex !== 'female')) return null;
  const bmr = 10 * kg + 6.25 * h - 5 * a + (p.sex === 'female' ? -161 : 5);
  const act = ACTIVITIES.find((x) => x.id === p.activity) || ACTIVITIES[2];
  return { age: a, bmr: Math.round(bmr), tdee: Math.round(bmr * act.f) };
}
export function suggestTargets(p: Profile, kg: number | null, today = iso()) {
  const m = metabolism(p, kg, today);
  if (!m || !kg) return null;
  const g = goalOf(p), protein = Math.round(kg * g.protein), fat = Math.round(kg * 0.8);
  const carbs = Math.max(0, Math.round((m.tdee * (1 + g.adj) - protein * 4 - fat * 9) / 4));
  return { protein, carbs, fat, goal: g.label };
}
export const bmi = (kg: number | null, cm: unknown) => (kg && num(cm) > 0 ? kg / (num(cm) / 100) ** 2 : null);
