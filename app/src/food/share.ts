import { fmt } from '../logic/dates';
import { kcalOf, n0, sum } from '../logic/nutrition';
import type { FoodItem, TargetEntry } from '../logic/types';
import { mealGroups } from './DayBar';

const W = 1080, P = 72;
/** Draws the day as a picture, in whatever theme and colours are on screen. */
export async function drawDay(items: FoodItem[], goal: TargetEntry, date: string): Promise<HTMLCanvasElement> {
  const css = getComputedStyle(document.documentElement), v = (k: string) => css.getPropertyValue(`--${k}`).trim();
  const sans = v('font-sans'), disp = v('font-display'), num = v('font-mono'), heavy = v('display-weight') || '700', r = Math.min(36, parseFloat(v('radius-card')) * 1.6 || 0), rb = Math.min(20, parseFloat(v('radius-bar')) * 2 || 0);
  await Promise.all([`${heavy} 60px ${disp}`, `${heavy} 60px ${num}`, `400 30px ${sans}`, `650 30px ${sans}`].map((f) => document.fonts.load(f).catch(() => [])));
  const t = sum(items), kcal = kcalOf(goal), left = Math.round(kcal - t.calories), meals = mealGroups(items).filter((m) => m.list.length), MAX = 4;
  const H = 800 + meals.reduce((a, m) => a + 86 + Math.min(m.list.length, MAX) * 50 + (m.list.length > MAX ? 50 : 0) + 20, 0) + 70;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d')!;
  const box = (a: number, b: number, w: number, h: number, rad: number, fill: string) => { x.fillStyle = fill; x.beginPath(); x.roundRect(a, b, Math.max(0, w), h, Math.min(rad, w / 2, h / 2)); x.fill(); };
  const put = (s: string, a: number, b: number, font: string, color: string, align: CanvasTextAlign = 'left', max = W) => { x.font = font; x.fillStyle = color; x.textAlign = align; let q = s; while (q.length > 2 && x.measureText(q).width > max) q = `${q.slice(0, -2).trimEnd()}…`; x.fillText(q, a, b); };
  const ink = v('text-primary'), dim = v('text-secondary');
  x.fillStyle = v('bg-canvas'); x.fillRect(0, 0, W, H);
  put(fmt(date, { weekday: 'long', day: 'numeric', month: 'long' }), P, 118, `${heavy} 58px ${disp}`, ink, 'left', W - 2 * P);
  box(40, 160, W - 80, 590, r, v('bg-surface'));
  put(n0(t.calories), P, 316, `${heavy} 136px ${num}`, ink);
  put(`calories eaten, goal ${n0(kcal)}`, P, 372, `400 34px ${sans}`, dim);
  put(left >= 0 ? `${n0(left)} left` : `${n0(-left)} over`, W - P, 372, `650 34px ${sans}`, left >= 0 ? ink : v('warning'), 'right');
  // The day bar: meals across, macro split inside each one.
  const bw = W - 2 * P, whole = Math.max(kcal, t.calories, 1); let bx = P;
  box(P, 412, bw, 96, rb, v('bg-sunken'));
  for (const m of meals) {
    const w = (m.t.calories / whole) * bw, tot = kcalOf(m.t) || 1; let y = 412; x.save(); x.beginPath(); x.roundRect(bx, 412, Math.max(2, w - 5), 96, Math.min(rb, w / 2)); x.clip();
    for (const [k, f] of [['protein', 4], ['carbs', 4], ['fat', 9]] as const) { const h = ((m.t[k] * f) / tot) * 96; x.fillStyle = v(k); x.fillRect(bx, y, w, Math.max(0, h - 3)); y += h; }
    x.restore(); bx += w;
  }
  if (t.calories > kcal) box(P + (kcal / whole) * bw - 3, 398, 6, 124, 0, ink);
  (['protein', 'carbs', 'fat'] as const).forEach((k, i) => {
    const cw = (bw - 80) / 3, a = P + i * (cw + 40); box(a, 560, 24, 24, Math.min(rb, 12), v(k)); put(k[0].toUpperCase() + k.slice(1), a + 38, 583, `400 32px ${sans}`, dim);
    put(String(Math.round(t[k])), a, 650, `${heavy} 56px ${num}`, ink); const nw = x.measureText(String(Math.round(t[k]))).width; put(`/ ${goal[k]} g`, a + nw + 14, 650, `400 32px ${sans}`, dim);
    box(a, 680, cw, 18, 9, v('bg-sunken')); box(a, 680, Math.min(1, t[k] / (goal[k] || 1)) * cw, 18, 9, v(k));
  });
  let y = 800;
  for (const m of meals) {
    y += 46; put(m.name, P, y, `${heavy} 42px ${disp}`, ink); put(n0(m.t.calories), W - P, y, `${heavy} 42px ${num}`, ink, 'right'); y += 40;
    for (const f of [...m.list].reverse().slice(0, MAX)) { y += 14; put(f.grams ? `${f.name}, ${f.grams} g` : f.name, P, y + 14, `400 31px ${sans}`, dim, 'left', bw - 150); put(n0(f.calories), W - P, y + 14, `400 31px ${num}`, dim, 'right'); y += 36; }
    if (m.list.length > MAX) { put(`and ${m.list.length - MAX} more`, P, y + 28, `400 31px ${sans}`, dim); y += 50; }
    y += 20;
  }
  put('MacroChat', W - P, H - 34, `650 26px ${sans}`, dim, 'right');
  return c;
}
/** Opens the phone's share sheet where there is one, otherwise saves the picture. */
export async function shareDay(items: FoodItem[], goal: TargetEntry, date: string): Promise<'shared' | 'saved' | 'cancelled'> {
  const c = await drawDay(items, goal, date), b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
  if (!b) throw new Error('no image');
  const name = `macrochat-${date}.png`, file = new File([b], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) try { await navigator.share({ files: [file], title: 'My day' }); return 'shared'; } catch (e: any) { if (e?.name === 'AbortError') return 'cancelled'; }
  const u = URL.createObjectURL(b), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  return 'saved';
}
