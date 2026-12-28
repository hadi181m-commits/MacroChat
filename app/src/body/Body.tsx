import { useState } from 'react';
import { ChevronRight, Ruler } from 'lucide-react';
import { ago, isDate, long, short } from '../logic/dates';
import { ratios, series, SITES, siteName, siteStats, smooth, validCm } from '../logic/body';
import { ACTIVITIES, bmi, GOALS, metabolism, n0, num, r1 } from '../logic/nutrition';
import type { SiteId } from '../logic/types';
import { logMeasurements, logWeight, removeMeasurement, removeWeight, setProfile, toast, useStore } from '../state/store';
import { TrendChart } from '../ui/charts';
import { Button, Empty, Field, Segmented, Sheet, TwoTap } from '../ui/kit';

const Delta = ({ v, unit = 'cm' }: { v: number | null; unit?: string }) => (v == null ? null : <span className="sm dim num" style={{ whiteSpace: 'nowrap' }}>{v === 0 ? 'No change' : `${v > 0 ? '+' : '−'}${Math.abs(v)} ${unit}`}</span>);

function Weight() {
  const weights = useStore((s) => s.weights), today = useStore((s) => s.today), [kg, setKg] = useState(''), [date, setDate] = useState(today), [n, setN] = useState(5), last = weights[weights.length - 1], old = weights.find((w) => w.date === date), list = [...weights].reverse(), v = num(kg), ok = v > 20 && v < 400 && isDate(date) && date <= today;
  const save = () => { if (!ok) return; logWeight(r1(v), date); toast(old ? `Replaced ${old.kg} kg with ${r1(v)} kg` : `${r1(v)} kg logged`); setKg(''); setDate(today); };
  const sm = smooth(weights), now = sm[sm.length - 1], back = sm.filter((w) => now && ago(w.date, now.date) && w.date <= new Date(+new Date(now.date) - 27 * 864e5).toISOString().slice(0, 10)).pop();
  return <section className="card stack g16" aria-label="Weight">
    <div className="between" style={{ alignItems: 'flex-end' }}><div><h2 className="h2">Weight</h2>{last && <div className="big" style={{ fontSize: 42, marginTop: 8 }}>{last.kg}<small className="sm dim" style={{ letterSpacing: 0 }}> kg</small></div>}</div>{back && <div style={{ textAlign: 'right' }}><Delta v={r1(now.avg - back.avg)} unit="kg" /><div className="xs dim">average, 4 weeks</div></div>}</div>
    <TrendChart label="Body weight" unit="kg" trendLabel="7-day average" points={sm.slice(-60).map((w) => ({ date: w.date, v: w.kg, avg: w.avg }))} />
    <form className="stack g8" onSubmit={(e) => { e.preventDefault(); save(); }}><div className="row" style={{ alignItems: 'flex-end' }}><Field num className="grow" label="Weight" unit="kg" value={kg} placeholder={String(old?.kg || last?.kg || 80)} onChange={(e) => setKg(e.target.value)} /><Field className="grow" label="Date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <Button type="submit" kind="primary" disabled={!ok}>{old ? `Replace ${date === today ? 'today’s' : 'that day’s'} ${old.kg} kg` : 'Log weight'}</Button></form>
    {list.length > 0 && <div><ul className="list">{list.slice(0, n).map((w, i) => <li key={w.date} className="row" style={{ minHeight: 52 }}><span className="grow sm">{long(w.date)}</span>{list[i + 1] && <Delta v={r1(w.kg - list[i + 1].kg)} unit="kg" />}<b className="num" style={{ minWidth: 66, textAlign: 'right' }}>{w.kg} kg</b><TwoTap label={`Delete weigh-in from ${short(w.date)}`} onConfirm={() => { removeWeight(w.date); toast('Weigh-in deleted', { action: { label: 'Undo', run: () => logWeight(w.kg, w.date) } }); }} /></li>)}</ul>
      {list.length > 5 && <Button size="small" block onClick={() => setN(n > 5 ? 5 : list.length)}>{n > 5 ? 'Show less' : `Show all ${list.length}`}</Button>}</div>}
  </section>;
}
function LogSheet({ focus, onClose }: { focus?: SiteId; onClose: () => void }) {
  const today = useStore((s) => s.today), body = useStore((s) => s.body), [date, setDate] = useState(today), [v, setV] = useState<Partial<Record<SiteId, string>>>({}), good = SITES.filter((s) => validCm(v[s.id])), bad = SITES.filter((s) => v[s.id] && !validCm(v[s.id]));
  const save = () => { if (!good.length || bad.length) return; logMeasurements(date, Object.fromEntries(good.map((s) => [s.id, r1(num(v[s.id]))]))); toast(`${good.length} ${good.length === 1 ? 'measurement' : 'measurements'} logged`); onClose(); };
  return <Sheet tall title="Log measurements" onClose={onClose} foot={<Button kind="primary" disabled={!good.length || !!bad.length} onClick={save}>{good.length ? `Save ${good.length}` : 'Save'}</Button>}>
    <form className="stack g16" onSubmit={(e) => { e.preventDefault(); save(); }}><Field label="Date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value || today)} /><p className="sm dim">Fill in only what you measured. The faded number is your last one.</p>
      <ul className="list">{SITES.map((s) => { const p = siteStats(body, s.id)?.last.v; return <li key={s.id}><label className="between" style={{ minHeight: 66 }}><span><b style={{ fontWeight: 600 }}>{s.name}</b><span className="xs dim" style={{ display: 'block' }}>{s.hint}</span></span><span className="suffix" style={{ width: 128, flex: 'none' }}><input className="in num" inputMode="decimal" autoFocus={s.id === focus} value={v[s.id] || ''} placeholder={p ? String(p) : ''} onChange={(e) => setV({ ...v, [s.id]: e.target.value.replace(',', '.').replace(/[^\d.]/g, '') })} /><em>cm</em></span></label></li>; })}</ul>
      {bad.length > 0 && <div className="notice bad" role="alert"><span>{bad.map((b) => b.name).join(', ')}: use centimetres, between 5 and 300.</span></div>}<button type="submit" hidden /></form></Sheet>;
}
function SiteSheet({ id, onLog, onClose }: { id: SiteId; onLog: () => void; onClose: () => void }) {
  const body = useStore((s) => s.body), st = siteStats(body, id), pts = series(body, id), list = [...pts].reverse(), name = siteName(id);
  return <Sheet tall title={name} onClose={onClose} foot={<Button kind="primary" onClick={onLog}>Log measurements</Button>}>
    {st ? <><div className="between" style={{ alignItems: 'flex-end' }}><div className="big" style={{ fontSize: 46 }}>{st.last.v}<small className="sm dim" style={{ letterSpacing: 0 }}> cm</small></div>{st.total != null && <div style={{ textAlign: 'right' }}><Delta v={st.total} /><div className="xs dim">since {short(st.first.date)}</div></div>}</div>
      <TrendChart label={name} unit="cm" points={pts} />
      <ul className="list">{list.map((p, i) => <li key={p.date} className="row" style={{ minHeight: 54 }}><span className="grow sm">{long(p.date)}</span>{list[i + 1] && <Delta v={r1(p.v - list[i + 1].v)} />}<b className="num" style={{ minWidth: 68, textAlign: 'right' }}>{p.v} cm</b><TwoTap label={`Delete ${name.toLowerCase()} from ${short(p.date)}`} onConfirm={() => { removeMeasurement(p.date, id); toast('Measurement deleted', { action: { label: 'Undo', run: () => logMeasurements(p.date, { [id]: p.v }) } }); }} /></li>)}</ul></> : <Empty title="Nothing logged yet" text={SITES.find((s) => s.id === id)!.hint} />}</Sheet>;
}
function Measurements() {
  const body = useStore((s) => s.body), profile = useStore((s) => s.profile), today = useStore((s) => s.today), [log, setLog] = useState<SiteId | true | null>(null), [site, setSite] = useState<SiteId | null>(null), r = ratios(body, profile), any = SITES.some((s) => siteStats(body, s.id));
  return <section className="card stack g16" aria-label="Measurements"><div className="between"><h2 className="h2">Measurements</h2><Button size="small" kind="primary" onClick={() => setLog(true)}><Ruler size={17} />Log</Button></div>
    {!any && <p className="sm dim">Measure with a tape every couple of weeks. The waist is the best single sign of fat loss, because it keeps moving when the scale stalls.</p>}
    <ul className="list">{SITES.map((s) => { const st = siteStats(body, s.id); return <li key={s.id}><button type="button" className="tap" onClick={() => (st ? setSite(s.id) : setLog(s.id))}><span className="grow"><b style={{ fontWeight: 600 }}>{s.name}</b><span className="xs dim" style={{ display: 'block' }}>{st ? ago(st.last.date, today) : 'Not measured yet'}</span></span>{st ? <><Delta v={st.delta} /><b className="num" style={{ minWidth: 72, textAlign: 'right', fontSize: 17 }}>{st.last.v} cm</b><ChevronRight size={18} className="dim" /></> : <span className="acc" style={{ fontWeight: 650 }}>Add</span>}</button></li>; })}</ul>
    <dl className="stats" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}><div><dt>Waist to height</dt><dd className="big">{r.whtr ?? '–'}</dd><span className="xs dim">{r.whtr ? (r.whtr < 0.5 ? 'Under 0.5, healthy' : 'Aim for under 0.5') : 'Needs waist and height'}</span></div><div><dt>Waist to hip</dt><dd className="big">{r.whr ?? '–'}</dd><span className="xs dim">{r.whr ? 'Waist ÷ hips' : 'Needs waist and hips'}</span></div><div><dt>Body fat</dt><dd className="big">{r.fat != null ? `${r.fat}%` : '–'}</dd><span className="xs dim">{r.fat != null ? 'Tape estimate, ±3–4%' : profile.sex === 'female' ? 'Needs neck, waist, hips' : 'Needs neck and waist'}</span></div></dl>
    {site && <SiteSheet id={site} onClose={() => setSite(null)} onLog={() => { const s = site; setSite(null); setLog(s); }} />}{log && <LogSheet focus={log === true ? undefined : log} onClose={() => setLog(null)} />}</section>;
}
function Profile() {
  const p = useStore((s) => s.profile), weights = useStore((s) => s.weights), today = useStore((s) => s.today), kg = weights.length ? weights[weights.length - 1].kg : null, m = metabolism(p, kg, today), b = bmi(kg, p.heightCm);
  const miss = [!p.sex && 'sex', !p.birthDate && 'birth date', !num(p.heightCm) && 'height', !kg && 'one weigh-in'].filter(Boolean).join(', ');
  return <section className="card stack g16" aria-label="Profile"><h2 className="h2">Profile</h2>
    <dl className="stats" style={{ gridTemplateColumns: 'repeat(3,1fr)' }}><div><dt>BMI</dt><dd className="big">{b ? b.toFixed(1) : '–'}</dd></div><div><dt>Resting burn</dt><dd className="big">{m ? n0(m.bmr) : '–'}</dd>{m && <span className="xs dim">kcal a day</span>}</div><div><dt>Maintenance</dt><dd className="big">{m ? n0(m.tdee) : '–'}</dd>{m && <span className="xs dim">kcal a day</span>}</div></dl>
    <p className="xs dim">{miss ? `Still needed: ${miss}.` : 'Estimates from the Mifflin-St Jeor formula and your latest weight. BMI doesn’t tell muscle from fat.'}</p>
    <div className="stack g8"><span className="lab">Sex, for the formula</span><Segmented full label="Sex" value={p.sex} onChange={(sex) => setProfile({ sex })} options={[{ id: 'male', label: 'Male' }, { id: 'female', label: 'Female' }]} /></div>
    <div className="row" style={{ alignItems: 'flex-end' }}><Field className="grow" label={m ? `Birth date (${m.age})` : 'Birth date'} type="date" max={today} value={p.birthDate} onChange={(e) => setProfile({ birthDate: e.target.value })} /><Field className="grow" num label="Height" unit="cm" value={p.heightCm} placeholder="175" onChange={(e) => setProfile({ heightCm: e.target.value })} /></div>
    <label className="field"><span>Activity level</span><select className="in" value={p.activity} onChange={(e) => setProfile({ activity: e.target.value })}>{ACTIVITIES.map((a) => <option key={a.id} value={a.id}>{a.label}: {a.note.toLowerCase()}</option>)}</select></label>
    <label className="field"><span>Goal</span><select className="in" value={p.goal} onChange={(e) => setProfile({ goal: e.target.value })}>{GOALS.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</select></label></section>;
}
export const Body = () => <div className="page wide"><h1 className="h1">Body</h1><div className="cols"><div className="stack g16"><Weight /><Profile /></div><Measurements /></div></div>;
