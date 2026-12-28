/* Theme = shape. Palette = colour. Mode = light or dark. They never know about each other:
   a theme only names structure tokens, a palette only holds seed colours, and buildTokens() joins them. */
type RGB = [number, number, number];
export type Mode = 'light' | 'dark';
export interface Palette { id: string; name: string; dark: { bg: string; surface: string; accent: string; accent2: string }; light: { bg: string; accent: string; accent2: string; ink: string } }
export interface Theme {
  id: string; name: string; note: string;
  radius: { card: number; control: number; chip: number; pill: number; sheet: number; bar: number };
  border: { width: number; color: 'none' | 'line' | 'ink' };
  shadow: { card: string; float: string; control: string; pressed: string };
  /** Surface see-through amount, and how much it blurs what is behind it. */
  glass?: { alpha: number; blur: number };
  /** How much accent is mixed into surfaces. */
  tint?: number;
  /** Text and lines pushed to full strength. */
  contrast?: boolean;
  font: { sans: string; display: string; num: string; weight: number; tracking: string; scale?: number };
  canvas: string;
}
const F = {
  geist: "'Geist Variable'", fig: "'Figtree Variable'", sora: "'Sora Variable'", nun: "'Nunito Variable'", news: "'Newsreader Variable'",
  grot: "'Space Grotesk Variable'", arch: "'Archivo Variable'", pix: "'Pixelify Sans Variable'", mono: "'Space Mono'", chakra: "'Chakra Petch'", oxa: "'Oxanium Variable'",
};
const accent = (a: number, v = '--accent') => `color-mix(in srgb, var(${v}) ${a}%, transparent)`;
export const THEMES: Theme[] = [
  { id: 'glass', name: 'Glass', note: 'Frosted, colour behind', radius: { card: 24, control: 16, chip: 12, pill: 99, sheet: 32, bar: 8 }, border: { width: 1, color: 'line' }, glass: { alpha: 62, blur: 26 },
    shadow: { card: 'inset 0 1px 0 rgb(255 255 255/.16), 0 18px 40px -26px rgb(var(--shadow)/.55)', float: 'inset 0 1px 0 rgb(255 255 255/.2), 0 14px 36px -14px rgb(var(--shadow)/.55)', control: 'inset 0 1px 0 rgb(255 255 255/.28)', pressed: 'none' },
    font: { sans: F.geist, display: F.geist, num: F.geist, weight: 600, tracking: '-0.03em' },
    canvas: `radial-gradient(70vmax 50vmax at 12% -6%, ${accent(34)}, transparent 70%), radial-gradient(60vmax 50vmax at 105% 34%, ${accent(28, '--accent-2')}, transparent 70%), radial-gradient(70vmax 50vmax at 0% 105%, ${accent(20, '--accent-2')}, transparent 70%)` },
  { id: 'tonal', name: 'Tonal', note: 'Soft fills, no lines', radius: { card: 28, control: 20, chip: 14, pill: 99, sheet: 36, bar: 14 }, border: { width: 0, color: 'none' }, tint: 7,
    shadow: { card: 'none', float: '0 10px 28px -14px rgb(var(--shadow)/.5)', control: 'none', pressed: 'none' },
    font: { sans: F.fig, display: F.fig, num: F.fig, weight: 700, tracking: '-0.02em' }, canvas: `linear-gradient(${accent(8)}, transparent 40vh)` },
  { id: 'retro', name: 'Retro', note: 'Pixels and stepped shadows', radius: { card: 0, control: 0, chip: 0, pill: 0, sheet: 0, bar: 0 }, border: { width: 2, color: 'ink' },
    shadow: { card: '3px 3px 0 var(--accent), 6px 6px 0 var(--text-primary)', float: '3px 3px 0 var(--text-primary)', control: '2px 2px 0 var(--text-primary), 4px 4px 0 var(--accent-2)', pressed: '0 0 0 var(--text-primary)' },
    font: { sans: F.grot, display: F.pix, num: F.mono, weight: 600, tracking: '0', scale: 1.06 },
    canvas: `conic-gradient(${accent(9)} 25%, transparent 0 50%, ${accent(9)} 0 75%, transparent 0) 0 0/16px 16px` },
  { id: 'console', name: 'Console', note: 'Deep panels, soft glow', radius: { card: 18, control: 12, chip: 9, pill: 99, sheet: 24, bar: 4 }, border: { width: 1, color: 'line' },
    shadow: { card: 'inset 0 1px 0 rgb(255 255 255/.06), 0 20px 40px -28px rgb(var(--shadow)/.9)', float: '0 16px 40px -14px rgb(var(--shadow)/.8)', control: `0 8px 24px -8px ${accent(80)}`, pressed: 'none' },
    font: { sans: F.sora, display: F.sora, num: F.sora, weight: 600, tracking: '-0.035em', scale: 0.94 }, canvas: `radial-gradient(90vmax 46vmax at 50% -18%, ${accent(26)}, transparent 72%)` },
  { id: 'edge', name: 'Edge', note: 'Angular and sporty', radius: { card: 5, control: 4, chip: 3, pill: 4, sheet: 10, bar: 2 }, border: { width: 1, color: 'line' },
    shadow: { card: 'inset 3px 0 0 var(--accent)', float: '0 12px 30px -14px rgb(var(--shadow)/.7)', control: 'inset 0 -3px 0 rgb(0 0 0/.2)', pressed: 'inset 0 0 0 rgb(0 0 0/0)' },
    font: { sans: F.chakra, display: F.chakra, num: F.oxa, weight: 700, tracking: '-0.01em' }, canvas: `repeating-linear-gradient(118deg, ${accent(6)} 0 1px, transparent 1px 18px)` },
  { id: 'playful', name: 'Playful', note: 'Chunky buttons', radius: { card: 26, control: 18, chip: 14, pill: 99, sheet: 34, bar: 12 }, border: { width: 2, color: 'line' },
    shadow: { card: '0 4px 0 var(--line-strong)', float: '0 5px 0 var(--line-strong)', control: '0 4px 0 color-mix(in srgb, var(--accent) 62%, black)', pressed: '0 1px 0 color-mix(in srgb, var(--accent) 62%, black)' },
    font: { sans: F.nun, display: F.nun, num: F.nun, weight: 900, tracking: '-0.02em' }, canvas: `radial-gradient(circle, ${accent(13)} 3px, transparent 3.5px) 0 0/34px 34px` },
  { id: 'paper', name: 'Paper', note: 'Quiet, hairlines only', radius: { card: 0, control: 6, chip: 4, pill: 99, sheet: 14, bar: 1 }, border: { width: 0, color: 'none' }, glass: { alpha: 0, blur: 0 },
    shadow: { card: 'inset 0 1px 0 var(--line-strong)', float: '0 6px 24px -12px rgb(var(--shadow)/.4)', control: 'none', pressed: 'none' },
    font: { sans: F.fig, display: F.news, num: F.news, weight: 500, tracking: '-0.02em', scale: 1.08 }, canvas: 'none' },
  { id: 'block', name: 'Block', note: 'Heavy type, full contrast', radius: { card: 0, control: 0, chip: 0, pill: 0, sheet: 0, bar: 0 }, border: { width: 3, color: 'ink' }, contrast: true,
    shadow: { card: 'none', float: 'none', control: 'none', pressed: 'none' },
    font: { sans: F.arch, display: F.arch, num: F.arch, weight: 850, tracking: '-0.04em' }, canvas: 'none' },
];
export const PALETTES: Palette[] = [
  { id: 'ocean', name: 'Ocean', dark: { bg: '#0A1424', surface: '#13233F', accent: '#6CB6FF', accent2: '#7FE3F5' }, light: { bg: '#E8F0FB', accent: '#0B62DA', accent2: '#3CC6EA', ink: '#0B1B33' } },
  { id: 'sunset', name: 'Sunset', dark: { bg: '#1F1119', surface: '#34202B', accent: '#FF8F66', accent2: '#FFC857' }, light: { bg: '#FDEDE3', accent: '#CF3F14', accent2: '#FFA55C', ink: '#2B1410' } },
  { id: 'forest', name: 'Forest', dark: { bg: '#0C1812', surface: '#192C22', accent: '#6FDB9B', accent2: '#CFE86A' }, light: { bg: '#E7F1E3', accent: '#1B753F', accent2: '#8CC35A', ink: '#0E1B14' } },
  { id: 'lavender', name: 'Lavender', dark: { bg: '#17122E', surface: '#28214D', accent: '#B9A0FF', accent2: '#FF9FD0' }, light: { bg: '#F0EAFE', accent: '#6540D1', accent2: '#FF8FC4', ink: '#1A1533' } },
  { id: 'rose', name: 'Rose', dark: { bg: '#220E17', surface: '#3A1D2A', accent: '#FF7FA3', accent2: '#FFB9CE' }, light: { bg: '#FDEAEF', accent: '#C42659', accent2: '#FF8FB0', ink: '#2B0F19' } },
  { id: 'mint', name: 'Mint', dark: { bg: '#0A1A1C', surface: '#153034', accent: '#45E0D2', accent2: '#B2F5DF' }, light: { bg: '#E2F4F1', accent: '#08776F', accent2: '#4CCFC0', ink: '#0B1D1F' } },
  { id: 'amber', name: 'Amber', dark: { bg: '#1A1407', surface: '#2E230E', accent: '#FFC24A', accent2: '#FF9A3D' }, light: { bg: '#FDF2D6', accent: '#925400', accent2: '#F5B72E', ink: '#1C1608' } },
  { id: 'graphite', name: 'Graphite', dark: { bg: '#0E0F11', surface: '#1D1F22', accent: '#F4F5F6', accent2: '#9C9CA3' }, light: { bg: '#EDEEF0', accent: '#17181A', accent2: '#85858C', ink: '#0B0B0C' } },
];
/* Blue, yellow and magenta stay apart for every common kind of colour blindness. Same families in every palette. */
const MACRO = { dark: { protein: '#74A9FF', carbs: '#F2C14E', fat: '#E58AC4' }, light: { protein: '#2F6FE0', carbs: '#DB7600', fat: '#B83A8C' } };
const STATE = { dark: { danger: '#FF7A8A', success: '#5FD6A4', warning: '#F5B453' }, light: { danger: '#C7304F', success: '#0C7A57', warning: '#9A5B00' } };

const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const hex = (c: RGB) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a: RGB, b: RGB, k: number) => a.map((v, i) => Math.round(v + (b[i] - v) * k)) as RGB;
const lum = (c: RGB) => { const f = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
export const contrast = (a: string, b: string) => { const x = lum(rgb(a)), y = lum(rgb(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const ratio = (a: RGB, b: RGB) => contrast(hex(a), hex(b));
/** Moves a colour toward black or white only as far as it must to be readable on all the given backgrounds. */
const readable = (c: RGB, to: RGB, on: RGB[], min: number) => { let x = c; for (let k = 0; k <= 1.001; k += 0.02) { x = mix(c, to, k); if (on.every((b) => ratio(x, b) >= min)) break; } return x; };
const W: RGB = [255, 255, 255], K: RGB = [0, 0, 0];

export function buildColors(t: Theme, p: Palette, mode: Mode) {
  const dark = mode === 'dark', d = p.dark, l = p.light, seed = dark ? d : l, acc = rgb(seed.accent), acc2 = rgb(seed.accent2);
  let canvas = rgb(seed.bg), surface = dark ? rgb(d.surface) : W;
  if (t.contrast) { canvas = dark ? K : W; surface = canvas; }
  if (t.id === 'paper') { canvas = dark ? canvas : mix(W, canvas, 0.45); surface = canvas; }
  if (t.tint) surface = mix(surface, acc, t.tint / 100);
  const to = dark ? W : rgb(l.ink), ink0 = t.contrast ? (dark ? W : K) : dark ? mix(W, canvas, 0.05) : rgb(l.ink);
  const elevated = dark ? mix(surface, W, t.contrast ? 0 : 0.045) : t.id === 'paper' ? mix(canvas, W, 0.7) : surface;
  const sunken = dark ? mix(surface, W, t.contrast ? 0.13 : 0.075) : mix(surface, mix(rgb(l.ink), acc, 0.35), t.contrast ? 0.09 : 0.065);
  // Glass lets the colour fields through, so text has to pass on those as well.
  const washed = t.glass?.alpha ? [mix(mix(canvas, acc, 0.34), surface, t.glass.alpha / 100), mix(mix(canvas, acc2, 0.28), surface, t.glass.alpha / 100)] : [];
  const on = [canvas, surface, elevated, sunken, ...washed, ...(t.id === 'glass' ? [mix(canvas, acc, 0.34), mix(canvas, acc2, 0.28)] : [])];
  const text = (c: RGB, min = 4.6) => readable(c, to, on, min);
  const fill = (c: RGB) => readable(c, to, on, 3.1);
  // Macro bars only ever sit on cards, sheets and tracks.
  const bar = (c: RGB) => readable(c, to, [surface, elevated, sunken], 3.05);
  const ink = readable(ink0, dark ? W : K, on, 7.2);
  const accent = fill(acc), accFg = ratio(accent, K) > ratio(accent, W) ? (ratio(accent, rgb(d.bg)) >= 4.6 ? rgb(d.bg) : K) : W;
  const soft = mix(surface, accent, dark ? 0.2 : 0.13), m = MACRO[mode], s = STATE[mode];
  const danger = fill(rgb(s.danger));
  const c = {
    'bg-canvas': canvas, 'bg-surface': surface, 'bg-elevated': elevated, 'bg-sunken': sunken,
    line: mix(surface, ink, dark ? 0.15 : 0.12), 'line-strong': mix(surface, ink, dark ? 0.32 : 0.28),
    'text-primary': ink, 'text-secondary': text(mix(ink, surface, t.contrast ? 0.12 : 0.3)), 'text-tertiary': text(mix(ink, surface, t.contrast ? 0.25 : 0.42)),
    accent, 'accent-fg': accFg, 'accent-text': readable(accent, to, [...on, soft], 4.6), 'accent-soft': soft, 'accent-2': acc2,
    danger, 'danger-fg': ratio(danger, W) >= 4.5 ? W : K, 'danger-text': readable(danger, to, [...on, mix(surface, danger, 0.16)], 4.6), 'danger-soft': mix(surface, danger, 0.16),
    success: text(rgb(s.success)), warning: text(rgb(s.warning)),
    cal: accent, protein: bar(rgb(m.protein)), carbs: bar(rgb(m.carbs)), fat: bar(rgb(m.fat)),
  };
  return Object.fromEntries(Object.entries(c).map(([k, v]) => [k, hex(v)])) as Record<keyof typeof c, string>;
}
export function buildTokens(t: Theme, p: Palette, mode: Mode): Record<string, string> {
  const c = buildColors(t, p, mode), o: Record<string, string> = {};
  for (const [k, v] of Object.entries(c)) o[`--${k}`] = v;
  const r = t.radius;
  Object.assign(o, {
    '--radius-card': `${r.card}px`, '--radius-control': `${r.control}px`, '--radius-chip': `${r.chip}px`, '--radius-pill': `${r.pill}px`, '--radius-sheet': `${r.sheet}px`, '--radius-bar': `${r.bar}px`,
    '--border-width': `${t.border.width}px`, '--border-color': t.border.color === 'ink' ? 'var(--text-primary)' : t.border.color === 'line' ? 'var(--line)' : 'transparent',
    '--shadow-card': t.shadow.card, '--shadow-float': t.shadow.float, '--shadow-control': t.shadow.control, '--shadow-pressed': t.shadow.pressed, '--shadow': mode === 'dark' ? '0 0 0' : rgb(p.light.ink).join(' '),
    '--surface-alpha': `${t.glass ? t.glass.alpha : 100}%`, '--surface-blur': t.glass?.blur ? `blur(${t.glass.blur}px) saturate(1.7)` : 'none',
    '--font-sans': `${t.font.sans}, system-ui, sans-serif`, '--font-display': `${t.font.display}, system-ui, sans-serif`, '--font-mono': `${t.font.num}, ui-monospace, monospace`,
    '--display-weight': String(t.font.weight), '--display-tracking': t.font.tracking, '--type-scale': String(t.font.scale || 1), '--canvas-image': t.canvas,
  });
  return o;
}

/* ---------- Applying it ---------- */
export type ModePref = Mode | 'auto';
export interface Look { theme: string; palette: string; mode: ModePref }
const oldPalette: Record<string, string> = { soyum: 'ocean', matcha: 'forest', glacier: 'ocean', plum: 'lavender', teal: 'mint', sky: 'lavender', mono: 'graphite', season: 'sunset' };
export const themeOf = (id?: string | null) => THEMES.find((t) => t.id === (id === 'neon' ? 'block' : id)) || THEMES[0];
export const paletteOf = (id?: string | null) => PALETTES.find((t) => t.id === (oldPalette[id || ''] || id)) || PALETTES[0];
export const resolveMode = (m: ModePref): Mode => (m === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : m);
export function applyLook(l: Look) {
  const mode = resolveMode(l.mode), t = themeOf(l.theme), tokens = buildTokens(t, paletteOf(l.palette), mode), el = document.documentElement;
  for (const [k, v] of Object.entries(tokens)) el.style.setProperty(k, v);
  el.style.colorScheme = mode; el.dataset.look = t.id; el.dataset.mode = mode;
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', tokens['--bg-canvas']);
  return tokens;
}
export const styleFor = (l: Look) => buildTokens(themeOf(l.theme), paletteOf(l.palette), resolveMode(l.mode)) as React.CSSProperties;
