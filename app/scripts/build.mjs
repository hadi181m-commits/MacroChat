// node scripts/build.mjs [demo|live]   demo: one self-contained page with sample data. live: the files GitHub Pages serves.
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const kinds = process.argv[2] ? [process.argv[2]] : ['demo', 'live'];
const V = '@fontsource-variable', FONTS = [
  ['Geist Variable', `${V}/geist/files/geist-latin-wght-normal`, '100 900'], ['Figtree Variable', `${V}/figtree/files/figtree-latin-wght-normal`, '300 900'], ['Sora Variable', `${V}/sora/files/sora-latin-wght-normal`, '100 800'],
  ['Nunito Variable', `${V}/nunito/files/nunito-latin-wght-normal`, '200 1000'], ['Newsreader Variable', `${V}/newsreader/files/newsreader-latin-wght-normal`, '200 800'], ['Space Grotesk Variable', `${V}/space-grotesk/files/space-grotesk-latin-wght-normal`, '300 700'],
  ['Archivo Variable', `${V}/archivo/files/archivo-latin-wght-normal`, '100 900'], ['Pixelify Sans Variable', `${V}/pixelify-sans/files/pixelify-sans-latin-wght-normal`, '400 700'],
  ['Oxanium Variable', `${V}/oxanium/files/oxanium-latin-wght-normal`, '200 800'],
  ['Space Mono', '@fontsource/space-mono/files/space-mono-latin-400-normal', '400'], ['Space Mono', '@fontsource/space-mono/files/space-mono-latin-700-normal', '700'],
  ...['400', '500', '600', '700'].map((w) => ['Chakra Petch', `@fontsource/chakra-petch/files/chakra-petch-latin-${w}-normal`, w]),
];
const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kuwait', day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date()).map((x) => [x.type, x.value]));
const version = `${p.day}${p.month}${p.year}${p.hour}${p.minute}`;
for (const kind of kinds) {
  const demo = kind === 'demo', out = `dist/${kind}`; rmSync(out, { recursive: true, force: true }); mkdirSync(`${out}/fonts`, { recursive: true });
  const r = await build({ entryPoints: ['src/main.tsx'], bundle: true, minify: true, write: false, outdir: out, format: 'iife', target: ['es2021', 'safari15'], jsx: 'automatic', legalComments: 'none', define: { __DEMO__: String(demo), __VERSION__: JSON.stringify(demo ? `Preview ${version}` : version), 'process.env.NODE_ENV': '"production"' } });
  const js = r.outputFiles.find((f) => f.path.endsWith('.js')).text.replace(/<\/script/gi, '<\\/script'), css = r.outputFiles.find((f) => f.path.endsWith('.css')).text;
  const faces = FONTS.map(([name, file, w]) => { const src = `node_modules/${file}.woff2`, base = file.split('/').pop() + '.woff2'; if (!demo) cpSync(src, `${out}/fonts/${base}`); return `@font-face{font-family:"${name}";font-weight:${w};font-display:swap;src:url(${demo ? `data:font/woff2;base64,${readFileSync(src).toString('base64')}` : `fonts/${base}`}) format("woff2")}`; }).join('');
  const prepaint = `try{var c=JSON.parse(localStorage.getItem("${demo ? 'demo_' : ''}mc_tokens")),e=document.documentElement;for(var k in c.t)e.style.setProperty(k,c.t[k]);e.dataset.look=c.theme;e.dataset.mode=c.mode;e.style.colorScheme=c.mode}catch(_){}`;
  const head = demo ? '<title>MacroChat redesign preview</title>' : '<title>MacroChat</title><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="apple-touch-icon.png"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="MacroChat"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">';
  const sw = demo ? '' : '<script>if("serviceWorker"in navigator&&location.protocol==="https:")addEventListener("load",function(){navigator.serviceWorker.register("sw.js")})</script>';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,interactive-widget=resizes-content"><meta name="theme-color" content="#0A1424">${head}<style>${faces}${css}</style><script>${prepaint}</script></head><body><div id="root"></div><script>${js}</script>${sw}</body></html>`;
  writeFileSync(`${out}/index.html`, html);
  // The same page without the document wrapper, for hosts that add their own.
  if (demo) writeFileSync(`${out}/preview.html`, `<title>MacroChat redesign preview</title><meta name="claude:viewport-fit-sides" content="cover"><meta name="claude:search" content="Interactive preview of a food macro and gym workout tracker with sample data. Log food by chat, search or history, run a workout with a rest timer, chart weight and tape measurements, and switch between 8 themes and 8 colour palettes in light or dark."><style>${faces}${css}</style><script>${prepaint}</script><div id="root"></div><script>${js}</script>`);
  if (!demo) {
    for (const f of ['icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) cpSync(`../${f}`, `${out}/${f}`);
    writeFileSync(`${out}/sw.js`, readFileSync('public/sw.js', 'utf8').replace('__VERSION__', version)); cpSync('public/manifest.webmanifest', `${out}/manifest.webmanifest`);
  } else rmSync(`${out}/fonts`, { recursive: true });
  console.log(kind, version, `${Math.round(html.length / 1024)} KB page, ${Math.round(js.length / 1024)} KB script, ${Math.round(css.length / 1024)} KB styles`);
}
