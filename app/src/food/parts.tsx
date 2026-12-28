import type { FoodItem, Macros, MealId } from '../logic/types';
import { MEALS, n0, num } from '../logic/nutrition';
import { Chip } from '../ui/kit';

export const Dot = ({ m }: { m: 'protein' | 'carbs' | 'fat' }) => <i className="dot" style={{ background: `var(--${m})` }} aria-hidden />;
/** Always letter plus colour, never colour alone. */
export const Pcf = ({ m }: { m: Macros }) => <span className="pcf num">
  {(['protein', 'carbs', 'fat'] as const).map((k) => <span key={k}><Dot m={k} /><span className="sr">{k}</span><span aria-hidden>{k[0].toUpperCase()}</span>{Math.round(num(m[k]))}</span>)}</span>;
export function FoodRow({ f, onClick, note }: { f: FoodItem; onClick?: () => void; note?: string }) {
  const body = <><span className="trunc" style={{ fontWeight: 600 }}>{f.name}</span><b className="num" style={{ textAlign: 'right' }}>{n0(f.calories)}</b>
    <span className="xs dim trunc"><span className="num">{f.grams ? `${f.grams} g` : 'No weight'}</span>{note || f.src ? `, ${note || f.src}` : ''}</span><Pcf m={f} /></>;
  return onClick ? <button type="button" className="food-row" onClick={onClick} aria-label={`${f.name}, ${f.calories} calories. Edit`}>{body}</button> : <div className="food-row">{body}</div>;
}
export const MealPicker = ({ value, onChange }: { value: MealId; onChange: (m: MealId) => void }) => <div className="stack g8"><span className="lab">Meal</span><div className="wrap" role="group" aria-label="Meal">
  {[...MEALS, { id: '' as MealId, name: 'None' }].map((m) => <Chip key={m.id || 'none'} on={value === m.id} onClick={() => onChange(m.id)}>{m.name}</Chip>)}</div></div>;
