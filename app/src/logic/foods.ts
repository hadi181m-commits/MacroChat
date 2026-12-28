import { COMMON, OFFLINE } from './foods.data';
import { num, r1 } from './nutrition';
import type { DbFood, FoodDraft, FoodItem, LibFood } from './types';

export const keyOf = (s: string) => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}%.]+/gu, ' ').replace(/\s+/g, ' ').trim();

/* ---------- Personal history: foods logged before, reused with no AI ---------- */
export function buildLibrary(saved: LibFood[], items: FoodItem[]): LibFood[] {
  const out = new Map<string, LibFood>();
  for (const f of Array.isArray(saved) ? saved : []) if (f?.key && f.grams > 0) out.set(f.key, { ...f });
  const seen = new Map<string, { n: number; latest: FoodItem }>();
  for (const i of items) {
    if (!i?.name || !(i.grams > 0) || !i.date) continue;
    const k = keyOf(i.name); if (!k) continue;
    const s = seen.get(k) || { n: 0, latest: i };
    s.n++; if (i.date >= s.latest.date) s.latest = i;
    seen.set(k, s);
  }
  for (const [k, { n, latest: l }] of seen) {
    const old = out.get(k);
    if (old && old.last > l.date) { out.set(k, { ...old, count: Math.max(old.count || 0, n) }); continue; }
    out.set(k, {
      key: k, name: l.name, grams: l.grams, calories: l.calories, protein: l.protein, carbs: l.carbs, fat: l.fat,
      meal: l.meal || '', src: l.src || '', last: l.date, count: Math.max(old?.count || 0, n),
    });
  }
  return [...out.values()].sort((a, b) => (b.last > a.last ? 1 : b.last < a.last ? -1 : (b.count || 0) - (a.count || 0))).slice(0, 500);
}
const score = (f: LibFood, today: string) => (f.count || 1) * Math.exp(-Math.max(0, (Date.parse(today) - Date.parse(f.last)) / 864e5 || 0) / 60);
export function searchLibrary(lib: LibFood[], q: string, today: string, max = 60) {
  const w = keyOf(q).split(' ').filter(Boolean);
  return (w.length ? lib.filter((f) => w.every((x) => f.key.includes(x))) : [...lib]).sort((a, b) => score(b, today) - score(a, today)).slice(0, max);
}
export function scaleFood(f: { name: string; grams: number; calories: number; protein: number; carbs: number; fat: number; meal?: any; src?: string }, grams: number): FoodDraft {
  const g = Math.max(1, Math.round(num(grams) || f.grams)), k = g / (f.grams || 1);
  return { name: f.name, grams: g, calories: Math.round(f.calories * k), protein: r1(f.protein * k), carbs: r1(f.carbs * k), fat: r1(f.fat * k), meal: f.meal || '', ...(f.src ? { src: f.src } : null) };
}
/** "200g chicken breast", "chicken breast 200g" or just the name, when it is a food already known. */
export function matchLibrary(text: string, lib: LibFood[]): { food: LibFood; grams: number } | null {
  const t = text.trim();
  if (!t || t.length > 80 || /[,;+]|\band\b|\bwith\b/i.test(t)) return null;
  const find = (s: string) => lib.find((f) => f.key === keyOf(s));
  let m = t.match(/^(\d+(?:\.\d+)?)\s*(?:g|gr|grams?)\s+(?:of\s+)?(.+)$/i);
  if (m) { const f = find(m[2]); return f ? { food: f, grams: Number(m[1]) } : null; }
  m = t.match(/^(.+?)\s+(\d+(?:\.\d+)?)\s*(?:g|gr|grams?)$/i);
  if (m) { const f = find(m[1]); return f ? { food: f, grams: Number(m[2]) } : null; }
  const f = find(t); // an exact name wins, even with a number in it, like "Greek yogurt 0%"
  return f ? { food: f, grams: f.grams } : null;
}

/* ---------- Built-in library ---------- */
export const commonFoods: DbFood[] = COMMON.map(([name, kcal, p, c, f, g, label, extra], i) => ({
  id: `common-${i}`, name, brand: '', per100: { kcal, p, c, f }, serving: g ? { g, label } : null, source: 'common', words: `${name} ${extra}`.toLowerCase(),
}));
export function searchCommon(q: string, max = 12) {
  const w = keyOf(q).split(' ').filter(Boolean);
  if (!w.length) return [];
  return commonFoods.filter((f) => w.every((x) => f.words!.includes(x)))
    .sort((a, b) => Number(b.words!.startsWith(w[0])) - Number(a.words!.startsWith(w[0]))).slice(0, max);
}
export const portion = (f: DbFood, grams: number) => {
  const g = Math.max(0, num(grams)), k = g / 100;
  return { grams: Math.round(g), calories: Math.round(f.per100.kcal * k), protein: r1(f.per100.p * k), carbs: r1(f.per100.c * k), fat: r1(f.per100.f * k) };
};
export const dbName = (f: DbFood) => (f.brand && !f.name.toLowerCase().includes(f.brand.toLowerCase()) ? `${f.brand} ${f.name}` : f.name).slice(0, 120);

/* ---------- Offline parser: only logs foods it really knows ---------- */
export function parseOffline(text: string): { items: FoodDraft[]; unknown: string[] } {
  const items: FoodDraft[] = [], unknown: string[] = [];
  const parts = text.split(/,|\band\b|\bwith\b|\bplus\b|\+/i).map((s) => s.trim()).filter(Boolean);
  for (const p of parts) {
    const g = p.match(/(\d+(?:\.\d+)?)\s*(?:g|grams?|ml)\b/i), n = p.match(/^(\d+(?:\.\d+)?)\s*[a-z]/i);
    let grams = 0;
    if (g) grams = parseFloat(g[1]);
    else if (n) {
      const c = parseFloat(n[1]);
      grams = c > 10 ? 0 : /egg/i.test(p) ? c * 50 : /scoop/i.test(p) ? c * 30 : /slice/i.test(p) ? c * 40 : /banana/i.test(p) ? c * 120 : 0;
    }
    const low = p.toLowerCase();
    const f = [...OFFLINE].sort((a, b) => Math.max(...b.keywords.map((k) => k.length)) - Math.max(...a.keywords.map((k) => k.length)))
      .find((x) => x.keywords.some((k) => new RegExp(`\\b${k}\\b`).test(low)));
    if (!f || !(grams > 0)) { unknown.push(p); continue; }
    items.push(scaleFood({ ...f, grams: 100, src: 'Offline estimate' }, grams));
  }
  return { items, unknown };
}
