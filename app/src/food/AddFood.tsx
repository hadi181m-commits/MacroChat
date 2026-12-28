import { useEffect, useMemo, useState } from 'react';
import { PencilLine, Plus, ScanBarcode, Search } from 'lucide-react';
import { ago } from '../logic/dates';
import { dbName, portion, scaleFood, searchCommon, searchLibrary } from '../logic/foods';
import { n0, num } from '../logic/nutrition';
import type { DbFood, LibFood, MealId } from '../logic/types';
import { services, useStore } from '../state/store';
import { Button, Chip, Field, IconButton, Segmented, Sheet, Shimmer, Tag } from '../ui/kit';
import { MealPicker, Pcf } from './parts';
import { logFoods } from './logger';
import { EntrySheet } from './EntrySheet';
import { Scanner } from './Scanner';

type Pick = { kind: 'lib'; f: LibFood } | { kind: 'db'; f: DbFood };
/** How much of it? Used for history, built-in and Open Food Facts alike. */
export function Portion({ pick, meal, onClose, onDone }: { pick: Pick; meal: MealId; onClose: () => void; onDone: () => void }) {
  const sv = pick.kind === 'db' ? pick.f.serving : { g: pick.f.grams, label: 'Last time' }, [g, setG] = useState(String(Math.round(sv?.g || 100))), [m, setM] = useState<MealId>(meal), n = num(g);
  const name = pick.kind === 'db' ? dbName(pick.f) : pick.f.name, v = pick.kind === 'db' ? portion(pick.f, n) : scaleFood(pick.f, n || 1);
  const add = () => { if (!(n > 0)) return; const src = pick.kind === 'db' ? (pick.f.source === 'off' ? 'Open Food Facts' : 'Built-in library') : pick.f.src; logFoods([{ name, grams: v.grams, calories: v.calories, protein: v.protein, carbs: v.carbs, fat: v.fat, meal: m, ...(src ? { src } : null) }], pick.kind === 'lib' ? 'No AI used' : undefined); onDone(); };
  return <Sheet title={name} onClose={onClose} foot={<Button kind="primary" disabled={!(n > 0)} onClick={add}>Add to log</Button>}>
    {pick.kind === 'db' && pick.f.suspect && <div className="notice"><span>These numbers don’t add up in the database. Check them against the label.</span></div>}
    <form onSubmit={(e) => { e.preventDefault(); add(); }}><Field num label="Weight" unit="g" value={g} onChange={(e) => setG(e.target.value)} /></form>
    <div className="wrap">{sv && <Chip on={n === Math.round(sv.g)} onClick={() => setG(String(Math.round(sv.g)))}>{sv.label}</Chip>}{[50, 100, 150, 200].map((x) => <Chip key={x} on={n === x} onClick={() => setG(String(x))}>{x} g</Chip>)}</div>
    <div className="inset between"><span className="big" style={{ fontSize: 32 }}>{n0(v.calories)}<small className="sm dim" style={{ fontFamily: 'var(--font-sans)', letterSpacing: 0, fontWeight: 500 }}> kcal</small></span><Pcf m={v} /></div>
    <MealPicker value={m} onChange={setM} />
  </Sheet>;
}
const Result = ({ name, brand, sub, kcal, tag, on, onOpen, onQuick }: { name: string; brand?: string; sub: string; kcal: number; tag: string; on?: boolean; onOpen: () => void; onQuick?: () => void }) => <li className="row" style={{ gap: 4 }}>
  <button type="button" className="tap grow" onClick={onOpen}><span className="grow"><span className="trunc" style={{ fontWeight: 600, display: 'block' }}>{name}</span><span className="xs dim trunc" style={{ display: 'block' }}>{brand ? `${brand}, ` : ''}<span className="num">{sub}</span></span></span><Tag on={on}>{tag}</Tag><b className="num">{n0(kcal)}</b></button>
  {onQuick && <IconButton icon={Plus} kind="fill" label={`Log ${name} now`} onClick={onQuick} />}</li>;

export function AddFood({ meal, start = 'all', typing, onClose }: { meal: MealId; start?: 'all' | 'history'; typing?: boolean; onClose: () => void }) {
  const lib = useStore((s) => s.foodlib), today = useStore((s) => s.today), [q, setQ] = useState(''), [src, setSrc] = useState<'all' | 'history'>(start);
  const [off, setOff] = useState<{ q: string; list: DbFood[]; state: 'idle' | 'busy' | 'done' | 'error' }>({ q: '', list: [], state: 'idle' });
  const [pick, setPick] = useState<Pick | null>(null), [manual, setManual] = useState<string | null>(null), [scan, setScan] = useState(false);
  const mine = useMemo(() => searchLibrary(lib, q, today, src === 'history' ? 80 : q ? 8 : 20), [lib, q, today, src]), common = useMemo(() => (src === 'all' ? searchCommon(q, 8) : []), [q, src]);
  useEffect(() => {
    const t = q.trim(); if (src !== 'all' || t.length < 3) { setOff({ q: '', list: [], state: 'idle' }); return; }
    let live = true; setOff({ q: t, list: [], state: 'busy' });
    const h = setTimeout(() => services.foods.search(t).then((list) => live && setOff({ q: t, list: list.slice(0, 15), state: 'done' }), () => live && setOff({ q: t, list: [], state: 'error' })), 450);
    return () => { live = false; clearTimeout(h); };
  }, [q, src]);
  const quick = (f: LibFood) => { logFoods([{ ...scaleFood(f, f.grams), meal: meal || f.meal }], 'No AI used'); onClose(); };
  const none = q.trim() && !mine.length && !common.length && (src === 'history' || (off.state === 'done' && !off.list.length));
  return <Sheet tall search title={start === 'history' ? 'Food history' : 'Add food'} onClose={onClose}>
    <div className="stack g12" style={{ position: 'sticky', top: -4, zIndex: 2, background: 'var(--bg-elevated)', margin: '-4px -20px 0', padding: '4px 20px 10px' }}>
      <div className="search"><Search size={19} /><input autoFocus={typing} className="in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search foods" aria-label="Search foods" autoComplete="off" enterKeyHint="search" /></div>
      <div className="row kb-hide"><Button size="small" className="grow" onClick={() => setScan(true)}><ScanBarcode size={18} />Scan</Button><Button size="small" className="grow" onClick={() => setManual(q)}><PencilLine size={17} />By hand</Button></div>
      <div className="kb-hide"><Segmented full label="Search in" value={src} onChange={setSrc} options={[{ id: 'all', label: 'Everything' }, { id: 'history', label: 'My history' }]} /></div>
    </div>
    {!q && <p className="sm dim kb-hide">Foods you log often. Tap one to change the amount, or + to log the same as last time. No AI needed.</p>}
    <ul className="list">
      {mine.map((f) => <Result key={f.key} name={f.name} sub={`${f.grams} g, ${ago(f.last, today)}`} kcal={f.calories} tag="Yours" on onOpen={() => setPick({ kind: 'lib', f })} onQuick={() => quick(f)} />)}
      {common.map((f) => <Result key={f.id} name={f.name} sub="per 100 g" kcal={f.per100.kcal} tag="Built in" onOpen={() => setPick({ kind: 'db', f })} />)}
      {off.list.map((f) => <Result key={f.id} name={f.name} brand={f.brand} sub="per 100 g" kcal={f.per100.kcal} tag="Open Food Facts" onOpen={() => setPick({ kind: 'db', f })} />)}
    </ul>
    {off.state === 'busy' && <div className="stack g12" aria-label="Searching Open Food Facts"><Shimmer h={20} w="70%" /><Shimmer h={20} w="85%" /><Shimmer h={20} w="60%" /></div>}
    {off.state === 'error' && <div className="notice"><span>Open Food Facts can’t be reached right now. Your history and built-in foods still work.</span></div>}
    {none && <div className="stack g12"><p className="dim">{src === 'history' ? 'Not in your history' : 'Nothing found'}: “{q.trim()}”.</p>{src === 'history' && <Button kind="primary" onMouseDown={(e) => e.preventDefault()} onClick={() => setSrc('all')}>Search all foods</Button>}<Button onClick={() => setManual(q)}>Enter it by hand</Button></div>}
    {!lib.length && !q && <p className="dim">Your history is empty. Search above, or tell the chat what you ate.</p>}
    {pick && <Portion pick={pick} meal={meal} onClose={() => setPick(null)} onDone={() => { setPick(null); onClose(); }} />}
    {manual !== null && <EntrySheet name={manual} meal={meal} onClose={() => setManual(null)} onSaved={onClose} />}
    {scan && <Scanner onClose={() => setScan(false)} onFood={(f) => { setScan(false); setPick({ kind: 'db', f }); }} onManual={(n) => { setScan(false); setManual(n); }} />}
  </Sheet>;
}
