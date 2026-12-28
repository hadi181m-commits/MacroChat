import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { addDays, addMonths, fmt, monthOf, short, weekOf } from '../logic/dates';
import { coachFacts, factsText } from '../logic/coach';
import { byDay, kcalOf, n0, periodDays, periodStats, targetOn } from '../logic/nutrition';
import { askCoach, askSummary, type Insight } from '../services/ai';
import { load, save, services, set, useStore } from '../state/store';
import { DayBars } from '../ui/charts';
import { Button, Empty, IconButton, Segmented, Sheet, Shimmer } from '../ui/kit';
import { Dot } from './parts';

function Coach() {
  const s = { items: useStore((x) => x.items), targets: useStore((x) => x.targets), profile: useStore((x) => x.profile), weights: useStore((x) => x.weights), body: useStore((x) => x.body), routines: useStore((x) => x.routines), workouts: useStore((x) => x.workouts) }, today = useStore((x) => x.today);
  const f = useMemo(() => coachFacts(s, today), [s.items, s.targets, s.profile, s.weights, s.routines, s.workouts, today]);
  const [saved, setSaved] = useState<(Insight & { at?: string }) | null>(() => { const v = load<any>('mc3_insight', null), x = v?.data || v?.insight || v; return x?.headline && x.summary ? { ...x, at: x.at || v.at || v.date } : null; }), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [open, setOpen] = useState(false);
  const run = async () => { setBusy(true); setErr(''); setOpen(true); try { const r = { ...(await askCoach(services, factsText(f))), at: today }; save('mc3_insight', r); setSaved(r); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } };
  if (!f.enough) return <section className="card"><Empty title="Coach" text={f.burn == null ? 'Fill in your profile and log one weight, and the coach can work out whether you are in a surplus or a deficit.' : `Log ${Math.max(1, 3 - f.loggedDays)} more full ${3 - f.loggedDays === 1 ? 'day' : 'days'} and the coach can tell you whether you are in a surplus or a deficit.`}>{f.burn == null && <Button size="small" onClick={() => set({ view: 'body' })}>Fill in profile</Button>}</Empty></section>;
  const word = { surplus: 'Eating above what you burn', deficit: 'Eating below what you burn', maintenance: 'Eating about what you burn' }[f.status!], max = Math.max(f.intake!, f.burn!) * 1.04;
  return <section className="card stack g16" aria-label="Coach">
    <div><h2 className="h2">{word}</h2><p className="dim sm" style={{ marginTop: 4 }}>{f.fit === 'on' ? `Right for ${f.goal.toLowerCase()}.` : `${f.fit === 'high' ? 'More' : 'Less'} than ${f.goal.toLowerCase()} calls for. About ${n0(f.suggestedKcal!)} kcal a day would suit it.`}</p></div>
    <div className="stack g12">{([['You eat', f.intake!, 'var(--accent)'], ['You burn', f.burn!, 'var(--text-secondary)']] as const).map(([l, v, c]) => <div key={l} className="row sm"><span style={{ width: 66 }} className="dim">{l}</span><div className="grow"><div style={{ width: `${(v / max) * 100}%`, height: 14, background: c, borderRadius: 'min(var(--radius-bar),5px)' }} /></div><b className="num" style={{ width: 50, textAlign: 'right', fontSize: 16 }}>{n0(v)}</b></div>)}
      <p className="xs dim">Two-week average, against a burn {f.burnSource === 'adaptive' ? 'worked out from your own weight trend' : 'estimated from your profile'}.</p></div>
    <dl className="stats"><div><dt>Weight</dt><dd className="big">{f.kgPerWeek == null ? 'n/a' : `${f.kgPerWeek > 0 ? '+' : ''}${f.kgPerWeek}`} {f.kgPerWeek != null && <small>kg/week</small>}</dd></div><div><dt>Protein</dt><dd className="big">{f.proteinPerKg ?? 'n/a'} <small>g/kg</small></dd></div><div><dt>Workouts</dt><dd className="big">{f.sessionsThisWeek} <small>this week</small></dd></div></dl>
    {saved ? <button type="button" className="inset" onClick={() => setOpen(true)}><b>{saved.headline}</b><span className="sm acc" style={{ display: 'block', marginTop: 4, fontWeight: 600 }}>Read the coach’s notes</span></button> : <Button onClick={run} disabled={busy}><Sparkles size={18} />Ask the coach</Button>}
    {open && <Sheet title="Coach" onClose={() => setOpen(false)} foot={<Button onClick={run} disabled={busy}><Sparkles size={18} />{busy ? 'Reading your last four weeks' : saved ? 'Ask again' : 'Try again'}</Button>}>
      {busy ? <div className="stack g12" role="status"><Shimmer h={26} w="85%" /><Shimmer /><Shimmer /><Shimmer w="60%" /></div> : err ? <div className="notice bad" role="alert"><span>{err}</span></div> : saved && <>
        <h3 className="h1" style={{ fontSize: 'calc(25px*var(--type-scale))' }}>{saved.headline}</h3><p style={{ fontSize: 17, lineHeight: 1.55 }}>{saved.summary}</p>
        {([['Going well', saved.wins], ['Keep an eye on', saved.watch], ['This week', saved.actions]] as const).map(([h, l]) => !!l?.length && <div key={h} className="stack g8"><h4 className="h3">{h}</h4><ul className="stack g8" style={{ paddingLeft: 18, listStyle: 'disc' }}>{l.map((x) => <li key={x} style={{ lineHeight: 1.5 }}>{x}</li>)}</ul></div>)}
        {saved.at && <p className="xs dim">Written {/^\d{4}-/.test(saved.at) ? short(saved.at.slice(0, 10)) : 'earlier'} from your last four weeks.</p>}</>}</Sheet>}
  </section>;
}
export function Trends() {
  const items = useStore((s) => s.items), targets = useStore((s) => s.targets), today = useStore((s) => s.today), first = useStore((s) => s.profile.weekStart ?? 0), weights = useStore((s) => s.weights);
  const [kind, setKind] = useState<'week' | 'month'>('week'), [at, setAt] = useState(today), [pick, setPick] = useState<string | null>(null), [sum, setSum] = useState<{ key: string; text?: string; err?: string; busy?: boolean } | null>(null);
  const days = useMemo(() => byDay(items), [items]), range = periodDays(kind, at, first), st = periodStats(days, range, targets, today), key = `${kind}${range[0]}`, mine = sum?.key === key ? sum : null;
  const move = (n: number) => { setAt(kind === 'week' ? addDays(at, 7 * n) : addMonths(at, n)); setPick(null); };
  const title = kind === 'month' ? fmt(range[0], { month: 'long', year: 'numeric' }) : range[0] === weekOf(today, first) ? 'This week' : `${short(range[0])} to ${short(range[6])}`, atEnd = kind === 'week' ? range[6] >= today : monthOf(at) >= monthOf(today);
  const ask = async () => {
    setSum({ key, busy: true });
    const facts = [`Period: ${title}. Finished days logged: ${st.logged} of ${st.elapsed}. Average ${Math.round(st.calories)} kcal against a ${Math.round(st.target.calories)} target; within 10% on ${st.onTarget} days.`, ...range.filter((d) => d <= today).map((d) => { const x = days[d], t = targetOn(targets, d); return `${fmt(d)}${d === today ? ' (still in progress)' : ''}: ${x ? `${Math.round(x.calories)} kcal, ${Math.round(x.protein)}P ${Math.round(x.carbs)}C ${Math.round(x.fat)}F` : 'not logged'} (target ${kcalOf(t)} kcal, ${t.protein}P ${t.carbs}C ${t.fat}F)`; }), ...weights.filter((w) => range.includes(w.date)).map((w) => `Weigh-in ${short(w.date)}: ${w.kg} kg`)].join('\n');
    try { setSum({ key, text: await askSummary(services, kind, facts) }); } catch (e: any) { setSum({ key, err: e.message }); }
  };
  return <div className="page wide"><div className="between"><h1 className="h1">Trends</h1><Segmented label="Period" value={kind} onChange={(k) => { setKind(k); setPick(null); }} options={[{ id: 'week', label: 'Week' }, { id: 'month', label: 'Month' }]} /></div>
    <div className="cols"><section className="card stack g16" aria-label="Calories by day">
      <div className="between"><h2 className="h2">{title}</h2><div className="row g4"><IconButton icon={ChevronLeft} label={`Previous ${kind}`} onClick={() => move(-1)} /><IconButton icon={ChevronRight} label={`Next ${kind}`} disabled={atEnd} onClick={() => move(1)} /></div></div>
      <DayBars label="Calories by day against your goal" unit="kcal" today={today} picked={pick} onPick={setPick} days={range.map((d) => ({ date: d, v: days[d]?.calories || 0, target: d <= today ? kcalOf(targetOn(targets, d)) : undefined }))} />
      {pick && <Button size="small" onClick={() => set({ date: pick, view: 'today' })}>Open {fmt(pick)}</Button>}
      {st.logged > 0 ? <>
        <dl className="stats"><div><dt>Daily average</dt><dd className="big">{n0(st.calories)}</dd></div><div><dt>Average goal</dt><dd className="big">{n0(st.target.calories)}</dd></div><div><dt>On target</dt><dd className="big">{st.onTarget} <small>of {st.logged} {st.logged === 1 ? 'day' : 'days'}</small></dd></div></dl>
        <div className="stack g12">{(['protein', 'carbs', 'fat'] as const).map((k) => { const p = Math.round((st[k] / (st.target[k] || 1)) * 100); return <div key={k} className="macro"><div className="between sm" style={{ marginBottom: 5 }}><span className="row g8" style={{ textTransform: 'capitalize' }}><Dot m={k} />{k}</span><span className="num"><b>{Math.round(st[k])}</b><span className="dim"> of {Math.round(st.target[k])} g, {p}%</span></span></div><div className="track"><i style={{ width: `${Math.min(100, p)}%`, background: `var(--${k})` }} /></div></div>; })}</div>
        <p className="xs dim">Averages use the {st.logged} finished {st.logged === 1 ? 'day' : 'days'} you logged. On target means within 10% of that day’s goal.</p>
        {mine?.busy ? <div className="stack g8" role="status"><Shimmer /><Shimmer /><Shimmer w="60%" /></div> : mine?.text ? <p className="pre inset" style={{ lineHeight: 1.55 }}>{mine.text}</p> : <>{mine?.err && <div className="notice bad" role="alert"><span>{mine.err}</span></div>}<Button onClick={ask}><Sparkles size={18} />Summarise this {kind}</Button></>}
      </> : <p className="sm dim">No finished days logged in this {kind}.</p>}
    </section><Coach /></div></div>;
}
