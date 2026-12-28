import { useRef, useState } from 'react';
import { FileText, ImagePlus, Sparkles, X } from 'lucide-react';
import type { Routine } from '../logic/types';
import { askRoutines } from '../services/ai';
import { addRoutines, services, toast } from '../state/store';
import { Button, Field, IconButton, Sheet, Shimmer, TwoTap } from '../ui/kit';
import { ExerciseList } from './RoutineEditor';

export function AiBuilder({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState(''), [files, setFiles] = useState<File[]>([]), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [out, setOut] = useState<{ routines: Routine[]; note: string } | null>(null), pdf = useRef<HTMLInputElement>(null), pic = useRef<HTMLInputElement>(null);
  const take = (l: FileList | null) => { const ok: File[] = []; for (const f of Array.from(l || [])) { if (f.type === 'application/pdf' && f.size > 3.5 * 1048576) setErr('That PDF is over 3.5 MB. Try fewer pages, or paste the text.'); else ok.push(f); } setFiles((x) => [...x, ...ok].slice(0, 3)); };
  const run = async () => { setErr(''); setBusy(true); try { const r = await askRoutines(services, text, files); if (r.routines.length) setOut(r); else setErr(r.note || 'No workout found in that. Try adding more detail.'); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } };
  const up = (id: string, p: Partial<Routine>) => setOut((o) => o && { ...o, routines: o.routines.map((r) => (r.id === id ? { ...r, ...p } : r)) });
  if (out) { const good = out.routines.filter((r) => r.exercises.length); return <Sheet tall title="Check before saving" onClose={onClose} foot={<><Button className="fit" onClick={() => setOut(null)}>Back</Button><Button kind="primary" disabled={!good.length} onClick={() => { addRoutines(good.map((r) => ({ ...r, name: r.name.trim() || 'Workout' }))); toast(`${good.length} ${good.length === 1 ? 'routine' : 'routines'} saved`); onClose(); }}>Save {good.length} {good.length === 1 ? 'routine' : 'routines'}</Button></>}>
    {out.note && <div className="notice"><span>{out.note}</span></div>}
    {out.routines.map((r) => <section key={r.id} className="stack g12"><div className="row" style={{ alignItems: 'flex-end' }}><Field className="grow" label="Routine name" value={r.name} onChange={(e) => up(r.id, { name: e.target.value })} /><TwoTap label={`Leave out ${r.name}`} confirm="Leave out?" onConfirm={() => setOut({ ...out, routines: out.routines.filter((x) => x.id !== r.id) })} /></div><ExerciseList list={r.exercises} onChange={(exercises) => up(r.id, { exercises })} /></section>)}</Sheet>; }
  return <Sheet tall title="Build with AI" onClose={onClose} foot={<Button kind="primary" disabled={busy || (!text.trim() && !files.length)} onClick={run}><Sparkles size={18} />{busy ? 'Reading your plan' : 'Build routines'}</Button>}>
    {busy ? <div className="stack g16" role="status"><p className="dim">This can take up to half a minute for a long plan.</p>{[0, 1].map((i) => <div key={i} className="inset stack g12"><Shimmer h={22} w="45%" /><Shimmer /><Shimmer w="80%" /><Shimmer w="70%" /></div>)}</div> : <>
      <label className="field"><span>Paste your plan</span><textarea className="in" value={text} onChange={(e) => setText(e.target.value)} placeholder={'Push day\nBench press 4 × 6-8\nLateral raise 3 × 12-15'} /></label>
      <div className="row"><Button size="small" className="grow" disabled={files.length >= 3} onClick={() => pdf.current?.click()}><FileText size={18} />Add a PDF</Button><Button size="small" className="grow" disabled={files.length >= 3} onClick={() => pic.current?.click()}><ImagePlus size={18} />Screenshot</Button></div>
      {files.length > 0 && <ul className="list">{files.map((f, i) => <li key={i} className="row"><span className="grow trunc">{f.name}</span><IconButton icon={X} label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, k) => k !== i))} /></li>)}</ul>}
      {err && <div className="notice bad" role="alert"><span>{err}</span></div>}<p className="xs dim">Up to 3 files. You can change everything before it is saved.</p></>}
    <input ref={pdf} hidden type="file" accept="application/pdf" onChange={(e) => { take(e.target.files); e.target.value = ''; }} /><input ref={pic} hidden multiple type="file" accept="image/*" onChange={(e) => { take(e.target.files); e.target.value = ''; }} />
  </Sheet>;
}
