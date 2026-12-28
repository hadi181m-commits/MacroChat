import { useId, useRef, useState } from 'react';
import { daysBetween, fmt, long, short } from '../logic/dates';
import { n0, r1 } from '../logic/nutrition';

const nice = (lo: number, hi: number, n = 3) => {
  const raw = (hi - lo || 1) / n, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= raw)!;
  const a = Math.floor(lo / s) * s, out: number[] = []; for (let v = a; v < hi + s * 0.999; v += s) out.push(Math.round(v * 100) / 100); return out;
};
const W = 360;
/** Dots are single readings, the line is the trend. Drag or use the arrow keys to read values. */
export function TrendChart({ points, unit, label, trendLabel }: { points: { date: string; v: number; avg?: number }[]; unit: string; label: string; trendLabel?: string }) {
  const [at, setAt] = useState<number | null>(null), box = useRef<SVGSVGElement>(null);
  if (points.length < 2) return <p className="sm dim" style={{ padding: '10px 0' }}>{points.length ? 'One entry so far. Log another and the trend appears here.' : 'Nothing logged yet.'}</p>;
  const H = 176, L = 34, R = 10, T = 10, B = 24, span = Math.max(1, daysBetween(points[0].date, points[points.length - 1].date));
  const all = points.flatMap((p) => [p.v, p.avg ?? p.v]), ticks = nice(Math.min(...all), Math.max(...all)), lo = ticks[0], hi = ticks[ticks.length - 1];
  const x = (d: string) => L + (daysBetween(points[0].date, d) / span) * (W - L - R), y = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const pick = (cx: number) => { const r = box.current!.getBoundingClientRect(), px = ((cx - r.left) / r.width) * W; let b = 0; points.forEach((p, i) => { if (Math.abs(x(p.date) - px) < Math.abs(x(points[b].date) - px)) b = i; }); setAt(b); };
  const sel = at != null ? points[Math.min(at, points.length - 1)] : null, last = points[points.length - 1], show = sel || last;
  return <figure>
    <figcaption className="tip"><span className="dim">{sel ? long(sel.date) : 'Latest'}</span> <b className="num" style={{ color: 'var(--text-primary)' }}>{show.v} {unit}</b>{trendLabel && show.avg != null && <> <span className="dim">{trendLabel}</span> <b className="num" style={{ color: 'var(--text-primary)' }}>{r1(show.avg)} {unit}</b></>}</figcaption>
    <svg ref={box} viewBox={`0 0 ${W} ${H}`} className="chart" role="img" tabIndex={0} aria-label={`${label}: ${points.length} entries from ${points[0].v} to ${last.v} ${unit}`}
      onPointerDown={(e) => pick(e.clientX)} onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons) && pick(e.clientX)} onPointerLeave={() => setAt(null)}
      onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); setAt((a) => Math.max(0, Math.min(points.length - 1, (a ?? points.length - 1) + d))); } }} onBlur={() => setAt(null)}>
      {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--line)" /><text x={L - 6} y={y(t) + 4} textAnchor="end">{t}</text></g>)}
      {points[0].avg != null && points.map((p) => <circle key={p.date} cx={x(p.date)} cy={y(p.v)} r="2.6" fill="var(--text-tertiary)" />)}
      <polyline points={points.map((p) => `${x(p.date)},${y(p.avg ?? p.v)}`).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
      {points[0].avg == null && points.map((p) => <circle key={p.date} cx={x(p.date)} cy={y(p.v)} r="3.4" fill="var(--accent)" stroke="var(--bg-surface)" strokeWidth="1.6" />)}
      {sel && <line x1={x(sel.date)} x2={x(sel.date)} y1={T} y2={H - B} stroke="var(--text-secondary)" strokeDasharray="3 3" />}
      <circle cx={x(show.date)} cy={y(sel ? sel.v : show.avg ?? show.v)} r="5" fill="var(--accent)" stroke="var(--bg-surface)" strokeWidth="2.4" />
      <text x={L} y={H - 5}>{short(points[0].date)}</text><text x={W - R} y={H - 5} textAnchor="end">{short(last.date)}</text>
    </svg></figure>;
}
/** One bar per day with that day's own target marked, so a changed goal does not rewrite the past. */
export function DayBars({ days, unit, label, today, onPick, picked }: { days: { date: string; v: number; target?: number }[]; unit: string; label: string; today: string; picked: string | null; onPick: (d: string | null) => void }) {
  const H = 190, L = 38, R = 2, T = 10, B = 24, id = useId(), max = Math.max(1, ...days.map((d) => Math.max(d.v, d.target || 0))), ticks = nice(0, max), hi = ticks[ticks.length - 1];
  const step = (W - L - R) / days.length, bw = Math.min(30, step * 0.68), y = (v: number) => T + (1 - v / hi) * (H - T - B), every = days.length > 10 ? 7 : 1;
  const p = days.find((d) => d.date === picked);
  return <figure><figcaption className="tip">{p ? <><span className="dim">{fmt(p.date)}</span> <b className="num" style={{ color: 'var(--text-primary)' }}>{n0(p.v)} {unit}</b>{p.target ? <span className="dim num"> of {n0(p.target)}</span> : null}</> : 'Tap a bar for its number'}</figcaption>
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="group" aria-label={label}>
      <defs><pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--accent)" /><rect width="2.4" height="6" fill="var(--bg-surface)" /></pattern></defs>
      {ticks.map((t) => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--line)" /><text x={L - 6} y={y(t) + 4} textAnchor="end">{t >= 1000 ? `${r1(t / 1000)}k` : t}</text></g>)}
      {days.map((d, i) => { const cx = L + step * (i + 0.5), cap = d.target ? Math.min(d.v, d.target) : d.v, over = d.v - cap, dim = picked && picked !== d.date ? 0.4 : 1;
        return <g key={d.date} role="button" tabIndex={0} aria-label={`${fmt(d.date)}: ${n0(d.v)} ${unit}${d.target ? ` of ${n0(d.target)}` : ''}`} style={{ cursor: 'pointer' }} onClick={() => onPick(picked === d.date ? null : d.date)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(d.date); } }}>
          <rect x={L + step * i} y={T} width={step} height={H - T} fill="transparent" />
          {d.v > 0 && <rect x={cx - bw / 2} y={y(cap)} width={bw} height={Math.max(1, y(0) - y(cap))} fill="var(--accent)" opacity={d.date === today ? dim * 0.55 : dim} rx={Math.min(3, bw / 4)} />}
          {over > 0 && <rect x={cx - bw / 2} y={y(d.v)} width={bw} height={Math.max(1, y(cap) - y(d.v) - 1.5)} fill={`url(#${id})`} opacity={dim} rx={Math.min(3, bw / 4)} />}
          {d.target ? <line x1={L + step * i + 1} x2={L + step * (i + 1) - 1} y1={y(d.target)} y2={y(d.target)} stroke="var(--text-primary)" strokeWidth="1.6" /> : null}
          {i % every === 0 && <text x={cx} y={H - 5} textAnchor="middle" style={d.date === today ? { fill: 'var(--text-primary)', fontWeight: 700 } : undefined}>{days.length <= 7 ? fmt(d.date, { weekday: 'short' }) : Number(d.date.slice(8))}</text>}
        </g>; })}
    </svg></figure>;
}
