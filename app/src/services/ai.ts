import { readJson, readRoutinesJson } from '../logic/json';
import { cleanItem, kcalOf, num, r1, sum } from '../logic/nutrition';
import { exerciseList } from '../logic/lifting';
import { dbName, keyOf } from '../logic/foods';
import { uid } from '../logic/dates';
import type { ChatMsg, DbFood, FoodDraft, FoodItem, Routine, TargetEntry } from '../logic/types';
import type { AiRequest, Services } from './types';

/* ---------- Daily budget, mirrored from the ai-proxy function ---------- */
export const AI_BUDGET = 80;
const USE_KEY = 'mc_ai_used';
const utcDay = () => new Date().toISOString().slice(0, 10);
const listeners = new Set<() => void>();
export const onAiUse = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export function aiUsed(): number { try { const v = JSON.parse(localStorage.getItem(USE_KEY) || 'null'); return v?.day === utcDay() ? v.n : 0; } catch { return 0; } }
export function setAiUsed(n: number) { try { localStorage.setItem(USE_KEY, JSON.stringify({ day: utcDay(), n })); } catch { /* private window */ } listeners.forEach((f) => f()); }
const costOf = (r: AiRequest) => (r.model === 'claude-haiku-5-5' ? 1 : 3) + (r.tools?.length ? 5 : 0) + (/"type":"(image|document)"/.test(JSON.stringify(r.messages)) ? 2 : 0);

/** Failure that says what the person can do about it. */
export class AiError extends Error { constructor(m: string, public kind: 'offline' | 'limit' | 'unreadable' | 'busy') { super(m); } }

const MODELS = ['claude-haiku-5-5', 'claude-sonnet-5-5'] as const;
const text = (b: any) => (b?.content || []).filter((x: any) => x.type === 'text').map((x: any) => x.text).join('');

/** Tries the cheap model first, and the stronger one only if the first answer can't be used. */
async function ask<T>(s: Services, req: Omit<AiRequest, 'model'>, read: (t: string) => T | null, unreadable: string): Promise<T> {
  let err = new AiError('The AI is busy right now. Try again in a moment.', 'busy');
  for (const model of MODELS) {
    const full = { ...req, model };
    let r;
    try { r = await s.ai.send(full); } catch (e: any) {
      if (/sign in/i.test(e?.message)) throw new AiError(e.message, 'limit');
      throw new AiError("Can't reach the AI. Check your connection.", 'offline');
    }
    if (r.status !== 429 && r.status !== 401) setAiUsed(Math.min(AI_BUDGET, aiUsed() + costOf(full)));
    if (r.ok) { const out = read(text(r.body)); if (out) return out; err = new AiError(unreadable, 'unreadable'); continue; }
    const m = r.body?.error?.message || '';
    if (r.status === 429 && /limit/i.test(m)) { setAiUsed(AI_BUDGET); throw new AiError('Today’s AI allowance is used up. It resets at 3:00 AM Kuwait time.', 'limit'); }
    if (r.status === 401) throw new AiError('Sign in to use AI.', 'limit');
    if (r.status === 413) throw new AiError('That file is too large. Try fewer pages or paste the text.', 'unreadable');
  }
  throw err;
}

/* ---------- Chat logging ---------- */
export interface Photo { dataUrl: string; base64: string; mimeType: string }
export async function askFood(s: Services, a: { text: string; photo: Photo | null; today: FoodItem[]; target: TargetEntry; msgs: ChatMsg[]; allIds: Set<string> }) {
  const t = sum(a.today);
  const system = `You are an expert nutritionist and precision macro calculator assistant.
Today's totals before this message: ${Math.round(t.calories)} kcal (${t.protein.toFixed(1)}g Protein, ${t.carbs.toFixed(1)}g Carbs, ${t.fat.toFixed(1)}g Fat).
Daily goals: ${kcalOf(a.target)} kcal (${a.target.protein}g Protein, ${a.target.carbs}g Carbs, ${a.target.fat}g Fat).

Analyze the user's message and/or attached photo (which may be a Nutrition Facts label, food packaging, or a plate of food).
- If an image of a nutrition facts label is provided, read the values per serving or per 100g. If the user says how many grams they ate, scale the label values to that exact weight. Otherwise use the serving size or 100g shown.
- If an image of a meal is provided, identify the foods, estimate their gram weight (or use the user's stated grams), and calculate their macros.
- Extract each distinct food with its gram weight and macros into 'items', and give a friendly, concise 'reply'.
- The food log below is the only source of truth for what has been eaten. Earlier chat messages may mention foods that were later deleted; never count those. Treat each new message as a fresh report of what was just eaten.
- Use the conversation and the log when the user refers to something earlier ("I had another one", "same as before").
- If the user is only asking a question, return an empty 'items' array and answer in 'reply'. Never repeat items already logged unless the user ate them again.

Today's food log so far:
${a.today.length ? [...a.today].reverse().map((i) => `- ${i.name}, ${i.grams}g, ${i.calories} kcal, ${i.protein}g P, ${i.carbs}g C, ${i.fat}g F`).join('\n') : '(nothing logged yet)'}`;
  const hist: { role: 'user' | 'assistant'; content: string }[] = [];
  for (const m of a.msgs.filter((x) => !x.failed).slice(-6)) {
    let c = m.content || '';
    const kept = (m.itemsAdded || []).filter((i) => a.allIds.has(i.id)), gone = (m.itemsAdded || []).filter((i) => !a.allIds.has(i.id));
    if (kept.length) c += ' [Logged: ' + kept.map((i) => `${i.name} ${i.grams}g ${i.calories}kcal`).join('; ') + ']';
    if (gone.length) c += ' [The user later deleted this from their log, so it does not count as eaten: ' + gone.map((i) => i.name).join('; ') + ']';
    if (m.imageDataUrl) c += ' [photo attached]';
    const last = hist[hist.length - 1];
    if (last?.role === m.role) last.content += '\n' + c; else if (hist.length || m.role === 'user') hist.push({ role: m.role, content: c });
  }
  if (hist[hist.length - 1]?.role === 'user') hist.pop();
  const content: unknown[] = [];
  if (a.photo) content.push({ type: 'image', source: { type: 'base64', media_type: a.photo.mimeType, data: a.photo.base64 } });
  content.push({ type: 'text', text: (a.text || 'Please read the nutrition facts label or identify the food in this photo, calculate the macros in grams, and log it.') + `

Return ONLY valid JSON, no markdown: {"reply": string, "items": [{"name": string, "grams": number, "calories": number, "protein": number, "carbs": number, "fat": number, "meal": "breakfast"|"lunch"|"dinner"|"snacks"|"", "lookup": string}]} . Set meal only when the user clearly says which meal it was for; otherwise use an empty string. Set lookup to a short brand-plus-product search phrase (for example "kinder card" or "snickers bar") for EVERY packaged, branded, store-bought, chain-restaurant, snack, drink, cereal, sauce, bar, protein or supplement item, even when you think you know the numbers, because the app checks them in a food database; use an empty string only for plain generic foods and home cooking. Never mention lookups, databases or verification in your reply text. Keep the reply to one short sentence confirming what was logged; do not ask whether it was a duplicate and do not offer to remove it unless the user asks. For plain foods use standard USDA values and respect cooked versus raw` });
  const out = await ask(s, { max_tokens: 1500, system, messages: [...hist, { role: 'user', content }] },
    (x) => { const j = readJson<any>(x); return j && Array.isArray(j.items) ? j : null; }, 'I could not read the AI answer, so nothing was logged.');
  return verify(s, out, a.text);
}

const words = (t: string) => keyOf(t).normalize('NFKD').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
function rank(q: string, foods: DbFood[]) {
  const w = words(q), ok = foods.filter((f) => f.per100.kcal > 0 || f.per100.p + f.per100.c + f.per100.f > 0), good = ok.filter((f) => !f.suspect);
  const score = (f: DbFood) => { const h = new Set(words(`${f.brand} ${f.name}`)); return (w.length ? w.filter((x) => h.has(x)).length / w.length : 0) * 10 + (f.serving ? 1 : 0) + Math.min(2, Math.log10(1 + (f.popular || 0)) / 2); };
  return (good.length ? good : ok).map((f) => [score(f), f] as const).sort((a, b) => b[0] - a[0]).slice(0, 8).map((x) => x[1]);
}
const cheap = async (s: Services, r: Omit<AiRequest, 'model'>) => {
  const req: AiRequest = { ...r, model: 'claude-haiku-5-5' }, res = await s.ai.send(req);
  if (res.ok) setAiUsed(Math.min(AI_BUDGET, aiUsed() + costOf(req)));
  return res;
};
/** Branded foods: check Open Food Facts first, then the web, and say plainly what stayed an estimate. */
async function verify(s: Services, out: { reply: string; items: any[] }, said: string): Promise<{ reply: string; items: FoodDraft[] }> {
  const strip = (l: any[]): FoodDraft[] => l.map(({ lookup: _l, ...x }) => { const { id: _i, date: _d, timestamp: _t, ...c } = cleanItem(x); return c; });
  const look = out.items.map((it, index) => ({ it, index, q: String(it.lookup || '').trim() })).filter((x) => x.q).slice(0, 4);
  if (!look.length) return { reply: out.reply || '', items: strip(out.items) };
  const found = await Promise.all(look.map(async (x) => ({ ...x, cands: await s.foods.search(x.q).then((l) => rank(x.q, l)).catch(() => null as DbFood[] | null) })));
  const withC = found.filter((x) => x.cands?.length), items = out.items.map((x) => ({ ...x })), checked: string[] = [], web: string[] = [];
  let open = look.map((x) => x.index), picks: any[] = [];
  if (withC.length) try {
    const r = await cheap(s, {
      max_tokens: 500,
      system: `You match foods someone ate to database products. For each food you get the user's words, a draft estimate, and candidate products from Open Food Facts (id, name, brand, per 100 g values, and serving size in grams when known).
Choose the candidate that is the same product the person ate: same brand and product line, not just a similar snack. If none is clearly the same product, answer null.
grams is the total weight they ate. If they gave a count (for example 1 card, 2 bars, a can) and the chosen candidate has a serving size, use serving grams times the count. Otherwise use the draft grams if they look reasonable for the product, or a sensible weight from the package size.
Return ONLY compact JSON: {"picks":[{"index":number,"match":string|null,"grams":number}]}`,
      messages: [{ role: 'user', content: `User said: "${said}"\n\n` + withC.map((g) => `Food #${g.index}: "${g.it.name}", draft ${g.it.grams} g. Search: "${g.q}"\n` + g.cands!.map((c) => `  - id=${c.id} | ${c.brand ? c.brand + ' ' : ''}${c.name} | per 100 g: ${c.per100.kcal} kcal, ${c.per100.p} P, ${c.per100.c} C, ${c.per100.f} F${c.serving ? ` | serving ${c.serving.g} g (${c.serving.label})` : ''}`).join('\n')).join('\n\n') }],
    });
    if (r.ok) picks = readJson<any>(text(r.body))?.picks || [];
  } catch { /* fall through to the web */ }
  for (const f of withC) {
    const p = picks.find((x) => num(x.index) === f.index), c = p?.match ? f.cands!.find((x) => x.id === p.match) : null, g = num(p?.grams);
    if (!c || !(g > 0 && g < 3000)) continue;
    const k = g / 100;
    items[f.index] = { ...items[f.index], name: dbName(c), grams: g, calories: c.per100.kcal * k, protein: r1(c.per100.p * k), carbs: r1(c.per100.c * k), fat: r1(c.per100.f * k), src: 'Open Food Facts' };
    checked.push(items[f.index].name); open = open.filter((i) => i !== f.index);
  }
  if (open.length) try {
    const todo = look.filter((x) => open.includes(x.index)).slice(0, 2);
    const r = await cheap(s, {
      max_tokens: 800, tools: [{ type: 'web_search_20250305', name: 'web_search', max_uses: 2 }],
      system: `You find the real nutrition facts of packaged foods on the web using the search tool.
For each food, search for the exact product (brand and name) and read the nutrition label values from the brand's own site, a major retailer or a nutrition database. Prefer per-serving or per-piece values and the pack weight shown there.
Then give the totals for what the person ate (their count times the piece weight). If you cannot find reliable label values for the exact product, set found to false. Never guess.
Return ONLY compact JSON: {"foods":[{"index":number,"found":boolean,"product":string,"grams":number,"calories":number,"protein":number,"carbs":number,"fat":number,"url":string}]}`,
      messages: [{ role: 'user', content: `User said: "${said}"\n\nFoods to look up:\n${todo.map((u) => `#${u.index}: ${u.it.name} (search: ${u.q}; draft ${u.it.grams} g)`).join('\n')}` }],
    });
    if (r.ok && (r.body.content || []).some((x: any) => x.type === 'web_search_tool_result')) for (const f of readJson<any>(text(r.body))?.foods || []) {
      const i = num(f.index); if (!f.found || !open.includes(i) || !(num(f.grams) > 0 && num(f.grams) < 3000)) continue;
      let host = 'web'; try { host = new URL(f.url).hostname.replace(/^www\./, ''); } catch { /* keep "web" */ }
      items[i] = { ...items[i], name: String(f.product || items[i].name).replace(/\s*\([^)]*\)\s*$/, ''), grams: f.grams, calories: f.calories, protein: f.protein, carbs: f.carbs, fat: f.fat, src: `Web: ${host}`.slice(0, 40) };
      web.push(items[i].name); open = open.filter((x) => x !== i);
    }
  } catch { /* keep the estimate */ }
  const names = open.map((i) => items[i].name);
  const note = [
    checked.length ? `Checked against Open Food Facts: ${checked.join(', ')}.` : '', web.length ? `Label values found on the web: ${web.join(', ')}.` : '',
    names.length ? `Couldn't verify ${names.join(', ')}, so ${names.length > 1 ? 'those are estimates' : 'that is an estimate'}. A photo of the label gives exact numbers.` : '',
  ].filter(Boolean).join(' ');
  return { reply: [out.reply, note].filter(Boolean).join('\n'), items: strip(items) };
}

/* ---------- Routines from text, PDF or screenshots ---------- */
const b64 = (f: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(new Error('Could not read that file.')); r.readAsDataURL(f); });
export async function shrink(f: Blob, max = 1100): Promise<Photo> {
  const url = URL.createObjectURL(f);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not open that image.')); i.src = url; });
    const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL('image/jpeg', 0.82);
    return { dataUrl, base64: dataUrl.split(',')[1], mimeType: 'image/jpeg' };
  } finally { URL.revokeObjectURL(url); }
}
export async function askRoutines(s: Services, plan: string, files: File[]): Promise<{ routines: Routine[]; note: string }> {
  const content: unknown[] = [];
  for (const f of files) content.push(f.type === 'application/pdf'
    ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: await b64(f) } }
    : { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: (await shrink(f, 1600)).base64 } });
  const clean = plan.replace(/\[cite[^\]]*\]/gi, '').replace(/```/g, '').trim().slice(0, 12000);
  content.push({ type: 'text', text: clean ? `Build routines from this:\n\n${clean}` : 'Build routines from the attached plan.' });
  const j = await ask(s, {
    max_tokens: 3500, messages: [{ role: 'user', content }],
    system: `You turn workout plans into structured gym routines for a workout tracker.
The user gives plan text, a PDF, or photos or screenshots of a plan. Read it all and build one routine per distinct workout day or session (for example Push, Pull, Legs, or Day 1 to Day 4). If it is a single workout, return one routine.
Rules:
- Use short routine names such as "Push day" or "Upper A". Keep the plan's own names when it has them.
- List exercises in the order given. Use the common names; when an exercise matches one of these, use that exact spelling: ${exerciseList.map((e) => e.name).join(', ')}.
- sets is a whole number from 1 to 12. reps is a short string such as "8-10", "12", "30 sec" or "AMRAP". If the plan gives no sets or reps use sets 3 and reps "8-12".
- Ignore weights, percentages, warm-up notes and prose. Never invent exercises that are not in the source.
- Maximum 8 routines and 14 exercises per routine.
- If the input has no workout content at all, return an empty routines array and explain in note.
Return ONLY compact JSON, no markdown: {"routines":[{"name":string,"exercises":[{"name":string,"sets":number,"reps":string}]}],"note":string}`,
  }, readRoutinesJson, 'I could not read the AI answer. Try again, or paste one day at a time.');
  const routines = (j.routines || []).map((r: any) => ({
    id: uid(), name: String(r.name || 'Workout').trim().slice(0, 40),
    exercises: (r.exercises || []).filter((x: any) => String(x?.name || '').trim()).slice(0, 14).map((x: any) => ({ id: uid(), name: String(x.name).trim().slice(0, 60), sets: Math.min(12, Math.max(1, Math.round(num(x.sets)) || 3)), reps: String(x.reps || '8-12').slice(0, 14) })),
  })).filter((r: Routine) => r.exercises.length).slice(0, 8);
  return { routines, note: String(j.note || '') };
}

/* ---------- Coach ---------- */
export interface Insight { headline: string; summary: string; wins: string[]; watch: string[]; actions: string[] }
export async function askCoach(s: Services, facts: string): Promise<Insight> {
  const list = (u: unknown) => (Array.isArray(u) ? u.map(String).filter(Boolean).slice(0, 4) : []);
  return ask(s, {
    max_tokens: 1400, messages: [{ role: 'user', content: facts }],
    system: `You are a sharp, kind strength and nutrition coach reviewing one person's last 4 weeks of food logs, weigh-ins and gym sessions inside a tracker app.
The app has already computed the numbers and the surplus or deficit verdict. Treat them as fact and never contradict or recalculate them. Your job is to explain what they mean together: how nutrition, bodyweight trend and training line up, and what to do next.
Rules: be specific and use the real numbers. Link eating to training. Mention age or sex only where it changes advice. If data is thin, say so in one line and keep advice cautious. No medical claims or diagnoses, no extreme dieting advice, never suggest eating under 1500 kcal for men or 1200 for women. Plain text inside the JSON, no markdown.
Return ONLY compact JSON: {"headline": string under 70 chars, "summary": string of 2 or 3 sentences, "wins": [1 to 3 short strings], "watch": [0 to 3 short strings], "actions": [2 to 3 short, concrete next steps for the coming week]}`,
  }, (x) => { const j = readJson<any>(x); return j?.headline && j.summary ? { headline: String(j.headline), summary: String(j.summary), wins: list(j.wins), watch: list(j.watch), actions: list(j.actions) } : null; }, 'I could not read the AI answer. Try again.');
}
export const askSummary = (s: Services, kind: 'day' | 'week' | 'month', facts: string) => ask(s, {
  max_tokens: 500, messages: [{ role: 'user', content: facts }],
  system: `You are a friendly, practical nutrition coach reviewing someone's macro tracking. Write a short summary of their ${kind}.
Rules: plain text only, no markdown, no bullet symbols, no headings. Two or three short paragraphs separated by a blank line: how the ${kind} went against their targets, what stood out, and one or two specific, doable suggestions. Use the real numbers. Be encouraging but honest, never shaming. Do not give medical advice. If most days were not logged, say the picture is partial. Keep it under 150 words. Days marked still in progress are incomplete, so do not judge them.`,
}, (x) => x.trim() || null, 'I could not read the AI answer. Try again.');
