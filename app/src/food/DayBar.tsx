import { MEALS, kcalOf, n0, num, sum } from '../logic/nutrition';
import type { FoodItem, MealId } from '../logic/types';

export const mealGroups = (items: FoodItem[]) => [...MEALS, { id: '' as MealId, name: 'Other' }].map((m) => { const list = items.filter((i) => (i.meal || '') === m.id); return { ...m, list, t: sum(list) }; });
/** The day as one bar. Width is calories, so meals fill it towards the goal. Height inside a meal is its macro split. */
export function DayBar({ items, target, onMeal }: { items: FoodItem[]; target: number; onMeal?: (m: MealId) => void }) {
  const g = mealGroups(items).filter((m) => m.t.calories > 0), eaten = g.reduce((a, m) => a + m.t.calories, 0), left = Math.max(0, target - eaten), over = eaten > target;
  const share = (v: number) => v / Math.max(eaten, target, 1);
  return <div>
    <div className="daybar" role="img" aria-label={`${g.map((m) => `${m.name} ${n0(m.t.calories)}`).join(', ') || 'Nothing eaten yet'}. ${over ? `${n0(eaten - target)} over` : `${n0(left)} left`} of ${n0(target)} calories`}>
      {g.map((m) => <div key={m.id || 'other'} className="meal" style={{ flex: `${share(m.t.calories)} 1 0` }} onClick={() => onMeal?.(m.id)}>
        {([['protein', 4], ['carbs', 4], ['fat', 9]] as const).map(([k, c]) => kcalOf(m.t) > 0 && num(m.t[k]) > 0 && <i key={k} style={{ flex: `${m.t[k] * c} 1 0`, background: `var(--${k})` }} />)}</div>)}
      {left > 0 && <div className="left" style={{ flex: `${share(left)} 1 0` }} />}
      {over && <span className="goal" style={{ left: `${(target / eaten) * 100}%` }} />}
    </div>
    <div className="daynames" aria-hidden>{g.map((m) => <span key={m.id || 'other'} style={{ flex: `${share(m.t.calories)} 1 0` }}>{share(m.t.calories) > 0.17 ? m.name : share(m.t.calories) > 0.06 ? m.name[0] : ''}</span>)}{left > 0 && <span style={{ flex: `${share(left)} 1 0` }} />}</div>
  </div>;
}
