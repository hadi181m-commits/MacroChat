import { get, setActive } from '../state/store';
let ctx: AudioContext | null = null;
/** Must run inside a tap once, or phones keep the sound blocked. */
export function wakeAudio() { try { const A = window.AudioContext || (window as any).webkitAudioContext; ctx ||= new A(); if (ctx.state === 'suspended') ctx.resume(); } catch { /* no sound */ } }
export function chime() {
  try { navigator.vibrate?.([180, 80, 180]); } catch { /* no vibration */ }
  if (!ctx) return;
  const t = ctx.currentTime + 0.02;
  [0, 0.22, 0.44].forEach((d, i) => { const o = ctx!.createOscillator(), g = ctx!.createGain(); o.frequency.value = i === 2 ? 1175 : 880; g.gain.setValueAtTime(1e-4, t + d); g.gain.exponentialRampToValueAtTime(0.6, t + d + 0.02); g.gain.exponentialRampToValueAtTime(1e-4, t + d + 0.18); o.connect(g); g.connect(ctx!.destination); o.start(t + d); o.stop(t + d + 0.2); });
}
export const startRest = () => { const r = get().rest; if (r > 0) setActive((a) => ({ ...a, restEnd: Date.now() + r * 1000, restTotal: r })); };
export const skipRest = () => setActive((a) => ({ ...a, restEnd: null }));
export const bumpRest = (s: number) => setActive((a) => { if (!a.restEnd) return a; const left = Math.max(0, a.restEnd - Date.now()) / 1000 + s; return left <= 0 ? { ...a, restEnd: null } : { ...a, restEnd: Date.now() + left * 1000, restTotal: Math.max(a.restTotal || 0, left) }; });
