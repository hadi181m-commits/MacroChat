import { addDays, daysBetween } from './dates';
import { num, r1 } from './nutrition';
import type { BodyEntry, Profile, SiteId, WeighIn } from './types';

export const SITES: { id: SiteId; name: string; hint: string }[] = [
  { id: 'neck', name: 'Neck', hint: 'Just below the larynx' },
  { id: 'shoulders', name: 'Shoulders', hint: 'Widest point, all the way round' },
  { id: 'chest', name: 'Chest', hint: 'Across the nipples, relaxed' },
  { id: 'waist', name: 'Waist', hint: 'At the navel, relaxed' },
  { id: 'hips', name: 'Hips', hint: 'Widest part of the glutes' },
  { id: 'arm', name: 'Upper arm', hint: 'Halfway down, relaxed' },
  { id: 'forearm', name: 'Forearm', hint: 'Widest point' },
  { id: 'thigh', name: 'Thigh', hint: 'Halfway down' },
  { id: 'calf', name: 'Calf', hint: 'Widest point' },
];
export const siteName = (id: SiteId) => SITES.find((s) => s.id === id)?.name || id;
export const validCm = (v: unknown) => { const n = num(v); return n >= 5 && n <= 300; };
export interface Point { date: string; v: number }
export const series = (body: BodyEntry[], id: SiteId): Point[] =>
  (body || []).filter((b) => b?.m && validCm(b.m[id])).map((b) => ({ date: b.date, v: num(b.m[id]) })).sort((a, b) => (a.date < b.date ? -1 : 1));
export function siteStats(body: BodyEntry[], id: SiteId) {
  const p = series(body, id);
  if (!p.length) return null;
  const last = p[p.length - 1], prev = p[p.length - 2];
  return { points: p, last, first: p[0], delta: prev ? r1(last.v - prev.v) : null, total: p.length > 1 ? r1(last.v - p[0].v) : null };
}
export function logBody(body: BodyEntry[], date: string, m: BodyEntry['m']) {
  const out = (body || []).filter((b) => b.date !== date), old = (body || []).find((b) => b.date === date);
  return [...out, { date, m: { ...(old?.m || {}), ...m } }].sort((a, b) => (a.date < b.date ? -1 : 1));
}
export const removeSite = (body: BodyEntry[], date: string, id: SiteId) =>
  body.map((b) => { if (b.date !== date) return b; const m = { ...b.m }; delete m[id]; return { ...b, m }; }).filter((b) => Object.keys(b.m).length);

function navyFat(sex: string, h: number, neck: number | null, waist: number | null, hips: number | null) {
  if (!h || !neck || !waist) return null;
  let v: number;
  if (sex === 'female') { if (!hips || waist + hips - neck <= 0) return null; v = 495 / (1.29579 - 0.35004 * Math.log10(waist + hips - neck) + 0.221 * Math.log10(h)) - 450; }
  else if (sex === 'male') { if (waist - neck <= 0) return null; v = 495 / (1.0324 - 0.19077 * Math.log10(waist - neck) + 0.15456 * Math.log10(h)) - 450; }
  else return null;
  return v >= 3 && v <= 60 ? r1(v) : null;
}
export function ratios(body: BodyEntry[], p: Profile) {
  const g = (id: SiteId) => siteStats(body, id)?.last.v ?? null, waist = g('waist'), hips = g('hips'), h = num(p.heightCm);
  return {
    whtr: waist && h ? Math.round((waist / h) * 100) / 100 : null,
    whr: waist && hips ? Math.round((waist / hips) * 100) / 100 : null,
    fat: navyFat(p.sex, h, g('neck'), waist, hips),
  };
}
/** Seven-day trailing average, the line that matters more than any single weigh-in. */
export const smooth = (w: WeighIn[]) => w.map((x) => {
  const from = addDays(x.date, -6), n = w.filter((y) => y.date >= from && y.date <= x.date);
  return { ...x, avg: n.reduce((a, y) => a + y.kg, 0) / n.length };
});
/** Least-squares slope in kg per day. */
export function slope(w: WeighIn[]) {
  if (w.length < 2) return null;
  const pts = w.map((x) => [daysBetween(w[0].date, x.date), x.kg]), n = pts.length;
  const mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n;
  const d = pts.reduce((a, p) => a + (p[0] - mx) ** 2, 0);
  return d ? pts.reduce((a, p) => a + (p[0] - mx) * (p[1] - my), 0) / d : null;
}
