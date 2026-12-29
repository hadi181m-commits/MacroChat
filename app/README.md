# MacroChat app source

React and TypeScript, bundled into one page by esbuild. No CSS framework.

| Command | What it does |
|---|---|
| `npm install` | once, to fetch the tools |
| `node scripts/build.mjs live` | builds `dist/live`, the files GitHub Pages serves |
| `node scripts/build.mjs demo` | builds `dist/demo`, one self-contained page with sample data and no backend |
| `npm run check` | type check |
| `npm run contrast` | checks all 128 looks against WCAG AA |
| `npm test` | checks parsing, merging, formulas and workout logic |

To release: run `node scripts/build.mjs live`, copy `dist/live/` over the repository root, commit to `main`. GitHub Pages deploys it.
The version before the redesign is tagged `before-redesign`.

## Layout
- `src/logic/` pure functions: nutrition, food matching, lifting, body, coach, sync merge. No React, no network.
- `src/services/` `types.ts` holds the interfaces. `live.ts` is Supabase, `off.ts` is Open Food Facts, `ai.ts` talks to the two AI functions (`meal-ai` for the food chat, `ai-proxy` for the coach, summaries and plan reading), `demo.ts` is the sample version of all of it.
- `src/state/` `store.ts` is the data and its actions, `sync.ts` the cloud copy, `look.ts` the appearance.
- `src/ui/` shared controls, charts, and `overlay.ts` (Back button stack and keyboard height).
- `src/food`, `src/lift`, `src/body`, `src/settings` the screens.
- `src/styles/theme.ts` themes (shape) and palettes (colour). To add one, add an entry; nothing else changes.

Storage keys and the `app_data` row have the same format as the previous version.
