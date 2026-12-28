import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Camera, History, ImagePlus, MessageSquareText, Pencil, Plus, RotateCcw, ScanBarcode, Search, WifiOff, X } from 'lucide-react';
import { dayName } from '../logic/dates';
import { scaleFood, searchLibrary } from '../logic/foods';
import { MEALS, n0 } from '../logic/nutrition';
import type { ChatMsg, DbFood, FoodItem, MealId } from '../logic/types';
import { shrink, type Photo } from '../services/ai';
import { services, set, toast, useStore } from '../state/store';
import { Button, Chip, Dialog, IconButton, Sheet, Shimmer, Tag, useGrow } from '../ui/kit';
import { FoodRow, MealPicker } from './parts';
import { logFoods, mealNow, retry, sendFood, undoCorrection } from './logger';
import { AddFood, Portion } from './AddFood';
import { EntrySheet } from './EntrySheet';
import { Scanner } from './Scanner';

const VIA = { history: 'From history, no AI', ai: 'AI', offline: 'Offline estimate', barcode: 'Barcode' };
function Logged({ items, ai }: { items: FoodItem[]; ai?: boolean }) {
  const live = useStore((s) => s.items), [edit, setEdit] = useState<FoodItem | null>(null);
  return <div className="logged list">{items.map((i) => { const now = live.find((x) => x.id === i.id); return now ? <FoodRow key={i.id} f={now} note={now.src || (ai ? 'Estimate' : undefined)} onClick={() => setEdit(now)} /> : <div key={i.id} className="food-row dim"><s className="trunc">{i.name}</s><span className="xs">Removed</span></div>; })}{edit && <EntrySheet item={edit} onClose={() => setEdit(null)} />}</div>;
}
function Reply({ m, onManual }: { m: ChatMsg; onManual: () => void }) {
  if (m.failed) return <div className="msg ai"><div className="notice bad" role="alert"><div className="stack g12"><span>{m.content}</span><div className="wrap"><Button size="small" onClick={() => retry(m.id, mealNow())}><RotateCcw size={16} />Try again</Button><Button size="small" onClick={onManual}><Pencil size={16} />Enter by hand</Button></div></div></div></div>;
  return <div className="msg ai"><p className="pre">{m.content}</p>{!!m.undo?.length && <Corrected m={m} />}{!!m.itemsAdded?.length && <><Logged items={m.itemsAdded} ai={m.via === 'ai' || m.ai} />{m.via && <div style={{ marginTop: 8 }}><Tag on={m.via === 'history'}>{VIA[m.via]}</Tag></div>}</>}</div>;
}
function Corrected({ m }: { m: ChatMsg }) {
  return <div className="logged" style={{ paddingTop: 4, paddingBottom: 4 }}><div className="between"><b className={m.undone ? 'dim' : 'good'}>{m.undone ? 'Correction undone' : 'Log corrected'}</b>{m.undone ? <span style={{ minHeight: 44 }} /> : <Button kind="ghost" size="small" onClick={() => undoCorrection(m)}>Undo</Button>}</div>
    <ul className="list">{m.undo!.map((o) => { const c = m.itemsChanged?.find((x) => x.id === o.id); return <li key={o.id} className="between" style={{ padding: '9px 0' }}><span className="trunc" style={{ fontWeight: 600 }}>{c ? c.name : <s className="dim">{o.name}</s>}</span><span className="num" style={{ whiteSpace: 'nowrap' }}>{c ? <><span className="dim">{n0(o.calories)} to </span><b>{n0(c.calories)}</b></> : <span className="dim">Removed</span>}</span></li>; })}</ul></div>;
}
export function Thread({ onExample }: { onExample?: (t: string) => void }) {
  const msgs = useStore((s) => s.msgs), busy = useStore((s) => s.busy), [manual, setManual] = useState(false), end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs.length, busy]);
  return <div className="msgs" aria-live="polite">
    {!msgs.length && <div className="stack g12"><p className="dim">Say what you ate, with grams if you know them. Name the restaurant or brand and it gets looked up. You can also send a photo, correct an entry (“I only ate half”), or ask about your day.</p>{onExample && <div className="wrap">{['200g chicken breast and 150g rice', 'I only ate half of that'].map((t) => <Chip key={t} onClick={() => onExample(t)}>{t}</Chip>)}</div>}</div>}
    {msgs.slice(-40).map((m) => m.role === 'user' ? <div key={m.id} className="msg user">{m.imageDataUrl && <img src={m.imageDataUrl} alt="What you sent" />}{m.content}</div> : <Reply key={m.id} m={m} onManual={() => setManual(true)} />)}
    {busy && <div className="msg ai stack g8" role="status"><span className="sm dim">Working it out. Looking up a restaurant or brand can take up to a minute.</span><Shimmer h={16} w="62%" /><div className="logged" style={{ padding: 14 }}><div className="stack g8"><Shimmer h={16} w="80%" /><Shimmer h={12} w="45%" /></div></div></div>}
    <div ref={end} />
    {manual && <EntrySheet meal={mealNow()} onClose={() => setManual(false)} />}
  </div>;
}
export function Composer({ onAsked, onChat, autoFocus, draft }: { onAsked?: () => void; onChat?: () => void; autoFocus?: boolean; draft?: string }) {
  const [text, setText] = useState(''), [photo, setPhoto] = useState<Photo | null>(null), [meal, setMeal] = useState<MealId | null>(null), [open, setOpen] = useState<'' | 'more' | 'history' | 'search' | 'scan' | 'meal' | 'manual'>(''), [food, setFood] = useState<DbFood | null>(null), [focus, setFocus] = useState(false);
  const lib = useStore((s) => s.foodlib), today = useStore((s) => s.today), date = useStore((s) => s.date), busy = useStore((s) => s.busy), sync = useStore((s) => s.sync), user = useStore((s) => s.user);
  const area = useGrow(text), cam = useRef<HTMLInputElement>(null), pic = useRef<HTMLInputElement>(null), m = meal ?? mealNow(), offline = sync === 'offline' || (!services.demo && !user);
  useEffect(() => { if (draft) { setText(draft); area.current?.focus(); } }, [draft]);
  const hits = text.trim().length > 1 ? searchLibrary(lib, text.replace(/^\d+\s*g(rams)?\s*(of\s+)?/i, ''), today, 4) : [];
  const send = () => { const r = sendFood(text, photo, m, meal !== null); if (r === 'ignored') return; setText(''); setPhoto(null); if (r === 'asked') { area.current?.blur(); onAsked?.(); } };
  const file = async (f?: File) => { if (!f) return; try { setPhoto(await shrink(f)); area.current?.focus(); } catch (e: any) { toast(e.message, { bad: true }); } };
  const name = MEALS.find((x) => x.id === m)?.name || 'No meal';
  return <>
    {focus && hits.length > 0 && <div className="suggest list" role="group" aria-label="From your history" onMouseDown={(e) => e.preventDefault()}>{hits.map((f) => <div key={f.key} className="row g4"><button type="button" className="tap grow" style={{ minHeight: 48 }} onClick={() => { logFoods([{ ...scaleFood(f, Number(text.match(/^(\d+)\s*g/i)?.[1]) || f.grams), meal: m }], 'No AI used'); setText(''); }}><span className="grow trunc" style={{ fontWeight: 600 }}>{f.name}</span><span className="sm dim num">{Number(text.match(/^(\d+)\s*g/i)?.[1]) || f.grams} g</span><Plus size={18} className="acc" /></button></div>)}</div>}
    <div className="quick" onMouseDown={(e) => e.preventDefault()}>
      <Chip onClick={() => setOpen('history')}><History size={17} />History</Chip><Chip onClick={() => setOpen('scan')}><ScanBarcode size={17} />Scan</Chip><Chip onClick={() => setOpen('search')}><Search size={17} />Search</Chip>{onChat && <Chip onClick={onChat}><MessageSquareText size={17} />Chat</Chip>}
      <Chip onClick={() => setOpen('meal')} aria-label={`Meal: ${name}. Change`}>{name}{date !== today ? `, ${dayName(date, today)}` : ''}</Chip>
      {offline && <span className="chip" style={{ color: 'var(--warning)' }}><WifiOff size={16} />{sync === 'offline' ? 'Offline: simple foods only' : 'No account: simple foods only'}</span>}
    </div>
    <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <IconButton icon={ImagePlus} label="Add a photo" onClick={() => setOpen('more')} />
      {photo && <span style={{ position: 'relative', margin: 2 }}><img src={photo.dataUrl} alt="Attached" style={{ width: 44, height: 44, objectFit: 'cover', borderRadius: 'min(var(--radius-control),12px)' }} /><button type="button" aria-label="Remove photo" onClick={() => setPhoto(null)} style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', background: 'rgb(0 0 0/.35)', color: '#fff', borderRadius: 'inherit' }}><X size={20} /></button></span>}
      <textarea ref={area} rows={1} value={text} autoFocus={autoFocus} onChange={(e) => setText(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} aria-label="What did you eat?" placeholder={photo ? 'Add a note, or just send' : 'What did you eat?'} enterKeyHint="send" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
      <button type="submit" className="icon primary" aria-label="Log it" disabled={busy || (!text.trim() && !photo)}><ArrowUp size={21} strokeWidth={2.6} /></button>
    </form>
    <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { file(e.target.files?.[0]); e.target.value = ''; }} /><input ref={pic} type="file" accept="image/*" hidden onChange={(e) => { file(e.target.files?.[0]); e.target.value = ''; }} />
    {open === 'more' && <Dialog title="Add a photo" onClose={() => setOpen('')}><p className="dim sm">A meal, or the nutrition label on the pack. Labels give the most exact numbers.</p><Button onClick={() => { setOpen(''); cam.current?.click(); }}><Camera size={19} />Take a photo</Button><Button onClick={() => { setOpen(''); pic.current?.click(); }}><ImagePlus size={19} />Choose a picture</Button></Dialog>}
    {open === 'meal' && <Dialog title="Log to which meal?" onClose={() => setOpen('')}><MealPicker value={m} onChange={(v) => { setMeal(v); setOpen(''); }} /><p className="sm dim">Until you pick one, this follows the time of day.</p></Dialog>}
    {open === 'history' && <AddFood start="history" meal={m} onClose={() => setOpen('')} />}{open === 'search' && <AddFood typing meal={m} onClose={() => setOpen('')} />}
    {open === 'scan' && <Scanner onClose={() => setOpen('')} onManual={() => setOpen('manual')} onFood={(f) => { setOpen(''); setFood(f); }} />}{open === 'manual' && <EntrySheet meal={m} onClose={() => setOpen('')} />}
    {food && <Portion pick={{ kind: 'db', f: food }} meal={m} onClose={() => setFood(null)} onDone={() => setFood(null)} />}
  </>;
}
const Left = () => { const n = useStore((s) => s.msgs.length); return n ? <IconButton icon={RotateCcw} label="Start a new chat" onClick={() => { const old = [...getMsgs()]; set({ msgs: [] }); toast('Chat cleared. Your food log is untouched.', { action: { label: 'Undo', run: () => set({ msgs: old }) } }); }} /> : null; };
let getMsgs: () => ChatMsg[] = () => [];
/** Chat docked above the navigation on phones and tablets, and as a full side panel on wide screens. */
export function ChatDock({ wide }: { wide: boolean }) {
  const [open, setOpen] = useState(false), [draft, setDraft] = useState(''), msgs = useStore((s) => s.msgs); getMsgs = () => msgs;
  if (wide) return <aside className="panel" aria-label="Chat"><header className="between"><h2 className="h2">Chat</h2><Left /></header><div className="scroll"><Thread onExample={setDraft} /></div><footer><Composer draft={draft} /></footer></aside>;
  return <><Composer onAsked={() => setOpen(true)} onChat={() => setOpen(true)} />
    {open && <Sheet tall title="Chat" head={<Left />} onClose={() => setOpen(false)} foot={<div className="stack g8" style={{ width: '100%', minWidth: 0 }}><Composer draft={draft} /></div>}><Thread onExample={setDraft} /></Sheet>}</>;
}
