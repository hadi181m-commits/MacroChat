import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { addDays, dayName, fmt, weekOf } from '../logic/dates';
import { byDay, kcalOf, n0, sum, targetOn } from '../logic/nutrition';
import type { FoodItem, MealId } from '../logic/types';
import { set, useStore } from '../state/store';
import { Button, IconButton } from '../ui/kit';
import { DayBar, mealGroups } from './DayBar';
import { Dot, FoodRow, Pcf } from './parts';
import { mealNow } from './logger';
import { AddFood } from './AddFood';
import { EntrySheet } from './EntrySheet';

export function MacroBars({ t, goal }: { t: { protein: number; carbs: number; fat: number }; goal: { protein: number; carbs: number; fat: number } }) {
  return <div className="macros">{([['protein', 'Protein'], ['carbs', 'Carbs'], ['fat', 'Fat']] as const).map(([k, name]) => { const left = Math.round(goal[k] - t[k]);
    return <div key={k} className="macro stack g4"><div className="row xs dim" style={{ gap: 6 }}><Dot m={k} />{name}</div>
      <div className="num"><b style={{ fontSize: 18 }}>{Math.round(t[k])}</b><span className="xs dim" style={{ whiteSpace: 'nowrap' }}> / {goal[k]} g</span></div>
      <div className="track"><i style={{ width: `${Math.min(100, (t[k] / (goal[k] || 1)) * 100)}%`, background: `var(--${k})` }} /></div>
      <div className="xs dim num">{left > 0 ? `${left} g left` : left === 0 ? 'Reached' : `${-left} g over`}</div></div>; })}</div>;
}
function WeekStrip() {
  const { date, today, items, targets, first } = { date: useStore((s) => s.date), today: useStore((s) => s.today), items: useStore((s) => s.items), targets: useStore((s) => s.targets), first: useStore((s) => s.profile.weekStart ?? 0) };
  const start = weekOf(date, first), days = byDay(items), go = (n: number) => { const d = addDays(date, n); set({ date: d > today ? today : d }); };
  return <section aria-label="Choose a day"><div className="between"><h1 className="h1">{dayName(date, today)}</h1><div className="row g4">
    {date !== today && <Button kind="ghost" size="small" onClick={() => set({ date: today })}>Go to today</Button>}
    <IconButton icon={ChevronLeft} label="Previous week" onClick={() => go(-7)} /><IconButton icon={ChevronRight} label="Next week" disabled={addDays(start, 7) > today} onClick={() => go(7)} /></div></div>
    <div className="week" style={{ marginTop: 8 }}>{Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((d) => { const k = Math.min(1, (days[d]?.calories || 0) / (kcalOf(targetOn(targets, d)) || 1));
      return <button key={d} type="button" disabled={d > today} aria-current={d === date ? 'date' : undefined} data-today={d === today || undefined} aria-label={`${fmt(d)}, ${n0(days[d]?.calories || 0)} calories`} onClick={() => set({ date: d })}>{fmt(d, { weekday: 'short' }).slice(0, 2)}<b className="num">{Number(d.slice(8))}</b><span className="lvl"><i style={{ width: `${k * 100}%` }} /></span></button>; })}</div></section>;
}
export function Today() {
  const date = useStore((s) => s.date), all = useStore((s) => s.items), targets = useStore((s) => s.targets), goal = targetOn(targets, date), kcal = kcalOf(goal);
  const items = all.filter((i) => i.date === date), t = sum(items), left = Math.round(kcal - t.calories);
  const [add, setAdd] = useState<MealId | null>(null), [edit, setEdit] = useState<FoodItem | null>(null), [mini, setMini] = useState(false), card = useRef<HTMLDivElement>(null);
  useEffect(() => { const o = new IntersectionObserver(([e]) => setMini(!e.isIntersecting && e.boundingClientRect.top < (e.rootBounds?.top ?? 0) + 40), { root: card.current!.closest('.scroll'), rootMargin: '-50px 0px 0px' }); o.observe(card.current!); return () => o.disconnect(); }, []);
  return <div className="page">
    <div className="mini" data-on={mini || undefined} aria-hidden={!mini}><div><b className={`num ${left < 0 ? 'warn' : ''}`} style={{ fontSize: 17, whiteSpace: 'nowrap' }}>{n0(Math.abs(left))} {left < 0 ? 'over' : 'left'}</b><span className="grow" /><Pcf m={{ protein: Math.max(0, goal.protein - t.protein), carbs: Math.max(0, goal.carbs - t.carbs), fat: Math.max(0, goal.fat - t.fat) }} /></div></div>
    <WeekStrip />
    <section className="card stack g20" ref={card} aria-label="Daily total">
      <div className="between" style={{ alignItems: 'flex-end' }}>
        <div><div className="big" style={{ fontSize: 'clamp(46px,14vw,62px)' }}>{n0(Math.abs(left))}</div><div className={`sm ${left < 0 ? 'warn' : 'dim'}`} style={{ marginTop: 6, fontWeight: 600 }}>{left < 0 ? 'calories over your goal' : 'calories left'}</div></div>
        <div className="sm dim num" style={{ textAlign: 'right' }}><b style={{ color: 'var(--text-primary)', fontSize: 17 }}>{n0(t.calories)}</b> eaten<br />{n0(kcal)} goal</div>
      </div>
      <DayBar items={items} target={kcal} onMeal={(m) => document.getElementById(`meal-${m || 'other'}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })} />
      <MacroBars t={t} goal={goal} />
    </section>
    {mealGroups(items).filter((m) => m.id || m.list.length).map((m) => <section key={m.id || 'other'} id={`meal-${m.id || 'other'}`} className="card" style={{ paddingTop: 10, paddingBottom: m.list.length ? 6 : 10 }} aria-label={m.name}>
      <div className="between"><h2 className="h2">{m.name}</h2><div className="row g8">{m.list.length > 0 && <b className="num" style={{ fontSize: 17 }}>{n0(m.t.calories)}</b>}<IconButton icon={Plus} label={`Add to ${m.name}`} kind="fill" onClick={() => setAdd(m.id)} style={{ marginRight: -6 }} /></div></div>
      {m.list.length > 0 && <><div style={{ marginTop: -4, paddingBottom: 6 }}><Pcf m={m.t} /></div><div className="list">{[...m.list].reverse().map((f) => <FoodRow key={f.id} f={f} onClick={() => setEdit(f)} />)}</div></>}
    </section>)}
    {add !== null && <AddFood meal={add || mealNow()} onClose={() => setAdd(null)} />}
    {edit && <EntrySheet item={edit} onClose={() => setEdit(null)} />}
  </div>;
}
