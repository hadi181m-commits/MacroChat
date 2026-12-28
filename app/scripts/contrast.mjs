// Checks all 8 x 8 x 2 combinations against WCAG AA.
import { build } from 'esbuild';
await build({ entryPoints: ['src/styles/theme.ts'], outfile: 'dist/theme.mjs', format: 'esm', bundle: true, logLevel: 'error' });
const { THEMES, PALETTES, buildColors, contrast } = await import('../dist/theme.mjs?' + Date.now());
const text = ['text-primary', 'text-secondary', 'text-tertiary', 'accent-text', 'danger-text', 'success', 'warning'], fills = ['accent', 'danger', 'protein', 'carbs', 'fat'];
let n = 0, bad = [], low = 99;
for (const t of THEMES) for (const p of PALETTES) for (const m of ['light', 'dark']) {
  const c = buildColors(t, p, m), where = `${t.id}/${p.id}/${m}`, bgs = ['bg-canvas', 'bg-surface', 'bg-elevated', 'bg-sunken'];
  const chk = (a, b, min) => { const r = contrast(c[a], c[b]); n++; if (min > 4) low = Math.min(low, r); if (r < min) bad.push(`${where} ${a} on ${b}: ${r.toFixed(2)}`); };
  for (const b of bgs) { text.forEach((x) => chk(x, b, 4.5)); fills.forEach((x) => { if (b !== 'bg-canvas' || x === 'accent' || x === 'danger') chk(x, b, 3); }); }
  chk('accent-fg', 'accent', 4.5); chk('danger-fg', 'danger', 4.5); chk('accent-text', 'accent-soft', 4.5); chk('danger-text', 'danger-soft', 4.5); chk('text-primary', 'accent-soft', 4.5);
}
console.log(`${n} pairs in ${THEMES.length * PALETTES.length * 2} looks, ${bad.length} below AA, lowest text contrast ${low.toFixed(2)}`); bad.slice(0, 20).forEach((x) => console.log(x)); process.exit(bad.length ? 1 : 0);
