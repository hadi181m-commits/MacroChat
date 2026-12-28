import { useState } from 'react';
import { kcalOf, n0, num, r1 } from '../logic/nutrition';
import type { FoodItem, MealId } from '../logic/types';
import { removeFood, updateFood, toast } from '../state/store';
import { Button, Chip, Field, Segmented, Sheet, TwoTap } from '../ui/kit';
import { logFoods } from './logger';
import { MealPicker } from './parts';

const str = (v: number) => (v ? String(v) : '');
/** Manual entry and editing are the same form. Calories follow the macros unless they are typed in. */
export function EntrySheet({ item, meal = '', name = '', onClose, onSaved }: { item?: FoodItem; meal?: MealId; name?: string; onClose: () => void; onSaved?: () => void }) {
  const [f, setF] = useState({ name: item?.name || name, grams: str(item?.grams || 0), protein: str(item?.protein || 0), carbs: str(item?.carbs || 0), fat: str(item?.fat || 0) });
  const [own, setOwn] = useState(item && Math.abs(item.calories - kcalOf(item)) > 3 ? String(item.calories) : null), [m, setM] = useState<MealId>(item ? item.meal : meal);
  const [per, setPer] = useState<'total' | '100'>('total'), base = item && item.grams > 0 ? item : null;
  const up = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF({ ...f, [k]: e.target.value }); if (k !== 'name' && k !== 'grams') setOwn(null); };
  /** For something already weighed, a new weight scales everything with it. */
  const scale = (g: string) => { const k = base ? num(g) / base.grams : 0; if (!base || !k) return setF({ ...f, grams: g }); setF({ ...f, grams: g, protein: str(r1(base.protein * k)), carbs: str(r1(base.carbs * k)), fat: str(r1(base.fat * k)) }); setOwn(own !== null ? String(Math.round(base.calories * k)) : null); };
  const k = per === '100' ? num(f.grams) / 100 : 1, total = { protein: r1(num(f.protein) * k), carbs: r1(num(f.carbs) * k), fat: r1(num(f.fat) * k) }, kcal = own !== null ? Math.round(num(own) * k) : kcalOf(total);
  const ok = kcal > 0 || total.protein + total.carbs + total.fat > 0;
  const submit = () => {
    if (!ok) return;
    const d = { name: f.name.trim() || 'Quick entry', grams: Math.round(num(f.grams)), calories: kcal, ...total, meal: m };
    if (item) { updateFood({ ...item, ...d, src: item.src }); toast('Changes saved'); } else logFoods([d]);
    onClose(); onSaved?.();
  };
  return <Sheet title={item ? 'Edit entry' : 'Enter by hand'} onClose={onClose} foot={<>{item && <TwoTap text="Delete" label="Delete entry" className="fit" onConfirm={() => { removeFood(item.id); onClose(); }} />}<Button kind="primary" disabled={!ok} onClick={submit}>{item ? 'Save changes' : 'Add to log'}</Button></>}>
    <form className="stack g16" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <Field label="Name (optional)" value={f.name} onChange={up('name')} placeholder="Quick entry" enterKeyHint="next" />
      {!item && <Segmented full label="Numbers are for" value={per} onChange={setPer} options={[{ id: 'total', label: 'What I ate' }, { id: '100', label: 'Per 100 g' }]} />}
      <Field num label={per === '100' ? 'Weight eaten' : 'Weight (optional)'} unit="g" value={f.grams} onChange={(e) => scale(e.target.value)} placeholder="0" />
      {base && <div className="wrap">{[0.5, 1, 1.5, 2].map((x) => <Chip key={x} on={num(f.grams) === Math.round(base.grams * x)} onClick={() => scale(String(Math.round(base.grams * x)))}>{x === 1 ? 'Original' : `${x}×`}</Chip>)}</div>}
      <div className="macros" style={{ gap: 10 }}><Field num label="Protein" unit="g" value={f.protein} onChange={up('protein')} placeholder="0" /><Field num label="Carbs" unit="g" value={f.carbs} onChange={up('carbs')} placeholder="0" /><Field num label="Fat" unit="g" value={f.fat} onChange={up('fat')} placeholder="0" /></div>
      <div className="inset between"><div><div className="h3">Calories</div><div className="xs dim">{own !== null ? 'Typed in' : 'Worked out from the macros'}</div></div>
        {own !== null ? <div className="row"><input aria-label="Calories" inputMode="decimal" className="in num" style={{ width: 96, textAlign: 'right', background: 'var(--bg-elevated)' }} value={own} onChange={(e) => setOwn(e.target.value.replace(/[^\d.]/g, ''))} /></div>
          : <button type="button" className="big" style={{ fontSize: 30, minHeight: 44 }} onClick={() => setOwn(str(kcalOf(f)))} aria-label={`${kcal} calories. Type a different number`}>{n0(kcal)}</button>}</div>
      <MealPicker value={m} onChange={setM} /><button type="submit" hidden />
    </form>
  </Sheet>;
}
