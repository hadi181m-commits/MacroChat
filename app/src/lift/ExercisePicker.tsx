import { useState } from 'react';
import { Search } from 'lucide-react';
import { EXERCISES, exerciseList } from '../logic/lifting';
import { useStore } from '../state/store';
import { Button, Chip, Sheet, Tick } from '../ui/kit';

export function ExercisePicker({ onDone, onClose }: { onDone: (names: string[]) => void; onClose: () => void }) {
  const [q, setQ] = useState(''), [g, setG] = useState('All'), [on, setOn] = useState<string[]>([]), workouts = useStore((s) => s.workouts), low = q.trim().toLowerCase();
  const own = [...new Set(workouts.flatMap((w) => w.exercises.map((e) => e.name)))].filter((n) => !exerciseList.some((e) => e.name.toLowerCase() === n.toLowerCase())).map((name) => ({ name, group: 'Yours' }));
  const all = [...own, ...exerciseList], list = all.filter((e) => (g === 'All' || e.group === g) && e.name.toLowerCase().includes(low)), fresh = low && !all.some((e) => e.name.toLowerCase() === low) ? q.trim() : '';
  const flip = (n: string) => setOn((l) => (l.includes(n) ? l.filter((x) => x !== n) : [...l, n]));
  const Row = ({ name, note }: { name: string; note: string }) => <li><button type="button" className="tap" aria-pressed={on.includes(name)} onClick={() => { flip(name); if (name === fresh) setQ(''); }}><span className="grow"><span style={{ display: 'block', fontWeight: 600 }}>{name}</span><span className="xs dim">{note}</span></span><Tick /></button></li>;
  return <Sheet tall search title="Add exercises" onClose={onClose} foot={<Button kind="primary" disabled={!on.length} onClick={() => onDone(on)}>{on.length ? `Add ${on.length} ${on.length === 1 ? 'exercise' : 'exercises'}` : 'Pick at least one'}</Button>}>
    <div style={{ position: 'sticky', top: -4, zIndex: 2, background: 'var(--bg-elevated)', margin: '-4px -20px 0', padding: '4px 20px 8px' }}><div className="search"><Search size={19} /><input className="in" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search, or type your own" aria-label="Search exercises" /></div></div>
    <div className="chips kb-hide" style={{ flex: 'none' }}>{['All', ...(own.length ? ['Yours'] : []), ...Object.keys(EXERCISES)].map((x) => <Chip key={x} on={g === x} onClick={() => setG(x)}>{x}</Chip>)}</div>
    <ul className="list">{fresh && <Row name={fresh} note="Add as your own exercise" />}{on.filter((n) => !all.some((e) => e.name === n)).map((n) => <Row key={n} name={n} note="Your own exercise" />)}{list.map((e) => <Row key={e.name} name={e.name} note={e.group} />)}</ul>
  </Sheet>;
}
