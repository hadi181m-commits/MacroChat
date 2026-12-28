import { useSyncExternalStore } from 'react';
import { applyLook, paletteOf, themeOf, type Look, type ModePref } from '../styles/theme';
import { raw } from './store';

declare const __DEMO__: boolean;
let look: Look = { theme: themeOf(raw.get('mc_look') || (__DEMO__ ? 'edge' : null)).id, palette: paletteOf(raw.get('mc_scheme')).id, mode: (raw.get('mc_theme') as ModePref) || (__DEMO__ && !raw.get('mc_look') ? 'dark' : 'auto') };
if (!['light', 'dark'].includes(look.mode)) look.mode = 'auto';
const subs = new Set<() => void>();
/** The finished tokens are cached so the next launch paints the right colours before any script runs. */
const paint = () => { const t = applyLook(look); raw.set('mc_tokens', JSON.stringify({ t, theme: look.theme, mode: document.documentElement.dataset.mode })); };
export function setLook(p: Partial<Look>) {
  look = { ...look, ...p };
  raw.set('mc_look', look.theme); raw.set('mc_scheme', look.palette); raw.set('mc_theme', look.mode === 'auto' ? null : look.mode);
  paint(); subs.forEach((f) => f());
}
export const useLook = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => look);
export function startLook() { paint(); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (look.mode === 'auto') { paint(); look = { ...look }; subs.forEach((f) => f()); } }); }
