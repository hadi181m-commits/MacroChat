import { useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, Minus, Plus, Trash2, X, type LucideIcon } from 'lucide-react';
import { useBack } from './overlay';
import { dismiss, useStore } from '../state/store';

type Btn = ButtonHTMLAttributes<HTMLButtonElement>;
export const Button = ({ kind = '', size = '', block, className = '', ...p }: Btn & { kind?: '' | 'primary' | 'danger' | 'soft-danger' | 'ghost'; size?: '' | 'small'; block?: boolean }) =>
  <button type="button" {...p} className={`btn ${kind} ${size} ${block ? 'block' : ''} ${className}`} />;
export const IconButton = ({ icon: I, label, kind = '', size = 20, className = '', ...p }: Btn & { icon: LucideIcon; label: string; kind?: '' | 'fill' | 'primary'; size?: number }) =>
  <button type="button" aria-label={label} title={label} {...p} className={`icon ${kind} ${className}`}><I size={size} strokeWidth={2.2} /></button>;

/** Destructive action that needs a second tap within three seconds. */
export function TwoTap({ label, confirm = 'Confirm?', onConfirm, icon: I = Trash2, text, className = '' }: { label: string; confirm?: string; onConfirm: () => void; icon?: LucideIcon; text?: string; className?: string }) {
  const [armed, arm] = useState(false);
  useEffect(() => { if (!armed) return; const t = setTimeout(() => arm(false), 3000); return () => clearTimeout(t); }, [armed]);
  const go = () => { if (armed) { arm(false); onConfirm(); } else arm(true); };
  return text
    ? <button type="button" className={`btn small ${armed ? 'armed' : ''} ${className}`} onClick={go} aria-label={armed ? `Confirm: ${label}` : label}><I size={17} />{armed ? confirm : text}</button>
    : <button type="button" className={`icon twotap ${armed ? 'armed' : ''} ${className}`} onClick={go} aria-label={armed ? `Confirm: ${label}` : label}><I size={18} />{armed && confirm}</button>;
}

export interface Option<T> { id: T; label: string; icon?: LucideIcon }
export function Segmented<T extends string | number>({ label, options, value, onChange, full, className = '', hideText }: { label: string; options: Option<T>[]; value: T; onChange: (v: T) => void; full?: boolean; className?: string; hideText?: boolean }) {
  const at = Math.max(0, options.findIndex((o) => o.id === value));
  const key = (e: React.KeyboardEvent) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); const n = (at + d + options.length) % options.length; onChange(options[n].id); (e.currentTarget.querySelectorAll('button')[n] as HTMLElement)?.focus(); } };
  return <div className={`seg ${full ? 'full' : ''} ${className}`} role="radiogroup" aria-label={label} onKeyDown={key}>
    <span className="thumb" style={{ width: `calc((100% - 6px) / ${options.length})`, transform: `translateX(${at * 100}%)` }} />
    {options.map((o) => <button key={o.id} type="button" role="radio" aria-checked={o.id === value} aria-label={o.label} tabIndex={o.id === value ? 0 : -1} onClick={() => onChange(o.id)}>{o.icon && <o.icon size={18} strokeWidth={2.3} />}{!hideText && o.label}</button>)}
  </div>;
}
export const Chip = ({ on, className = '', ...p }: Btn & { on?: boolean }) => <button type="button" aria-pressed={on} {...p} className={`chip ${className}`} />;
export const Switch = ({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) => <button type="button" role="switch" aria-checked={on} aria-label={label} className="switch" onClick={() => onChange(!on)} />;

export function Field({ label, unit, num, className = '', ...p }: InputHTMLAttributes<HTMLInputElement> & { label: string; unit?: string; num?: boolean }) {
  return <label className={`field ${className}`}><span>{label}</span><div className={unit ? 'suffix' : ''}>
    <input autoComplete="off" {...(num ? { type: 'text', inputMode: 'decimal' as const, pattern: '[0-9]*[.,]?[0-9]*', onFocus: (e) => e.currentTarget.select() } : null)} {...p}
      onChange={(e) => { if (num) e.target.value = e.target.value.replace(',', '.').replace(/[^\d.]/g, ''); p.onChange?.(e); }} className={`in ${num ? 'num' : ''}`} />{unit && <em>{unit}</em>}</div></label>;
}
export function Stepper({ label, value, onChange, min = 1, max = 99, unit = '' }: { label: string; value: number; onChange: (n: number) => void; min?: number; max?: number; unit?: string }) {
  return <div className="stepper" role="group" aria-label={label}>
    <IconButton icon={Minus} label={`Fewer ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)} size={18} /><span className="num h3">{value}{unit}</span><IconButton icon={Plus} label={`More ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)} size={18} /></div>;
}
export const Tick = () => <span className="tick"><Check size={16} strokeWidth={3.4} /></span>;
export const Shimmer = ({ h = 16, w = '100%' }: { h?: number; w?: number | string }) => <div className="shimmer" style={{ height: h, width: w }} aria-hidden />;
export const Tag = ({ on, children }: { on?: boolean; children: ReactNode }) => <span className={`tag ${on ? 'on' : ''}`}>{children}</span>;
export const Empty = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => <div className="empty"><h3 className="h3">{title}</h3><p className="sm dim" style={{ maxWidth: '44ch' }}>{text}</p>{children && <div className="wrap">{children}</div>}</div>;

/* ---------- Overlays ---------- */
let depth = 0;
function useLayer(onClose: () => void) {
  const box = useRef<HTMLDivElement>(null), [z] = useState(() => 100 + ++depth);
  useBack(true, onClose);
  useEffect(() => {
    const from = document.activeElement as HTMLElement | null, el = box.current!;
    if (!el.contains(document.activeElement)) el.focus({ preventScroll: true });
    const tab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const l = [...el.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select,textarea,a[href],[tabindex="0"]')].filter((x) => x.offsetParent && x.tabIndex >= 0);
      if (!l.length) return;
      const a = document.activeElement, first = l[0], last = l[l.length - 1];
      if (e.shiftKey && (a === first || a === el)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
    };
    el.addEventListener('keydown', tab);
    return () => { depth--; el.removeEventListener('keydown', tab); if (!document.activeElement || document.activeElement === document.body || el.contains(document.activeElement)) from?.focus?.({ preventScroll: true }); };
  }, []);
  return { box, z };
}
/** `search`: while the keyboard is up, everything but the search box and its results steps aside. */
export function Sheet({ title, onClose, children, foot, tall, head, search }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode; tall?: boolean; head?: ReactNode; search?: boolean }) {
  const { box, z } = useLayer(onClose), id = useId(), [y, setY] = useState(0), start = useRef<number | null>(null);
  return createPortal(<div className="over" style={{ zIndex: z }}>
    <div className="scrim" onClick={onClose} />
    <div ref={box} className={`sheet ${tall ? 'tall' : ''} ${search ? 'finds' : ''}`} role="dialog" aria-modal aria-labelledby={id} tabIndex={-1} style={y ? { transform: `translateY(${y}px)` } : undefined}>
      <div className="grab" onPointerDown={(e) => { start.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (start.current != null) setY(Math.max(0, e.clientY - start.current)); }}
        onPointerUp={() => { start.current = null; if (y > 90) onClose(); else setY(0); }} onPointerCancel={() => { start.current = null; setY(0); }} />
      <div className="sheet-head"><h2 className="h2 trunc" id={id}>{title}</h2><div className="row g4">{head}<IconButton icon={X} label="Close" onClick={onClose} /></div></div>
      <div className="sheet-body">{children}</div>
      {foot && <div className="sheet-foot">{foot}</div>}
    </div></div>, document.body);
}
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { box, z } = useLayer(onClose), id = useId();
  return createPortal(<div className="over" style={{ zIndex: z, alignItems: 'center' }}><div className="scrim" onClick={onClose} />
    <div ref={box} className="dialog" role="alertdialog" aria-modal aria-labelledby={id} tabIndex={-1}><h2 className="h2" id={id}>{title}</h2>{children}</div></div>, document.body);
}
export function Toasts() {
  const l = useStore((s) => s.toasts);
  return createPortal(<div className="toasts" role="status" aria-live="polite">{l.map((t) => <div key={t.id} className="toast">{t.tag && <span className="tag">{t.tag}</span>}<span>{t.text}</span>{t.action && <button onClick={() => { t.action!.run(); dismiss(t.id); }}>{t.action.label}</button>}</div>)}</div>, document.body);
}
/** Textarea that grows with what is typed. */
export function useGrow(value: string) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => { const e = ref.current; if (e) { e.style.height = 'auto'; e.style.height = `${Math.min(120, Math.max(44, e.scrollHeight))}px`; } }, [value]);
  return ref;
}
