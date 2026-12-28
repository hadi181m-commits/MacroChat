import { readJson, readRoutinesJson } from '../logic/json';
import { cleanItem, kcalOf, num, sum } from '../logic/nutrition';
import { exerciseList } from '../logic/lifting';
import { uid } from '../logic/dates';
import type { ChatMsg, FoodDraft, FoodItem, LibFood, Routine, TargetEntry } from '../logic/types';
import type { AiRequest, MealFood, MealResult, Services } from './types';

/* ---------- Daily allowance. meal-ai stops at 120 points and ai-proxy at 80, on one shared counter ---------- */
export const AI_BUDGET = 120, PROXY_BUDGET = 80;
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
    if (r.status === 429 && /limit/i.test(m)) { setAiUsed(Math.max(PROXY_BUDGET, aiUsed())); throw new AiError('Today’s allowance for this is used up. It resets at 3:00 AM Kuwait time.', 'limit'); }
    if (r.status === 401) throw new AiError('Sign in to use AI.', 'limit');
    if (r.status === 413) throw new AiError('That file is too large. Try fewer pages or paste the text.', 'unreadable');
  }
  throw err;
}

/* ---------- Food chat ---------- */
/** dataUrl is the small copy kept in the chat, base64 the sharp one the AI reads. */
export interface Photo { dataUrl: string; base64: string; mimeType: string }
const plain = (i: MealFood) => ({ name: i.name, grams: i.grams, calories: i.calories, protein: i.protein, carbs: i.carbs, fat: i.fat, meal: i.meal || '' });
const when = (id: string) => Number(id.match(/\d{13}/)?.[0] || 0);
/** Only claims a source when something was really looked up or read off a label. */
const sourceOf = (r: MealResult, looked: boolean) => {
  const w = r.basis === 'label' ? 'Label' : looked ? { official: 'Official', database: 'Web', estimate: '' }[r.basis] : '';
  return w ? [w, r.source].filter(Boolean).join(' · ').slice(0, 40) : '';
};
export type Correction = { id: string; to: FoodDraft };
export async function askFood(s: Services, a: { text: string; photo: Photo | null; today: FoodItem[]; recent: LibFood[]; target: TargetEntry; msgs: ChatMsg[] }): Promise<{ reply: string; add: FoodDraft[]; change: Correction[]; remove: string[] }> {
  const t = sum(a.today), g = a.target, since = Date.now() - 12 * 36e5;
  let r;
  try {
    r = await s.ai.meal({
      text: a.text, image: a.photo ? { type: a.photo.mimeType, data: a.photo.base64 } : null,
      history: a.msgs.filter((m) => !m.failed && when(m.id) > since).slice(-10).map((m) => ({ role: m.role, content: (m.content || '') + (m.imageDataUrl ? ' [photo attached]' : '') })),
      log: a.today.map((i) => ({ id: i.id, ...plain(i) })), recent: a.recent.slice(0, 60).map(plain),
      totals: `${Math.round(t.calories)} kcal, ${Math.round(t.protein)} g protein, ${Math.round(t.carbs)} g carbs, ${Math.round(t.fat)} g fat`,
      targets: `${kcalOf(g)} kcal, ${g.protein} g protein, ${g.carbs} g carbs, ${g.fat} g fat`,
      now: new Date().toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    });
  } catch (e: any) { throw /sign in/i.test(e?.message) ? new AiError('Sign in to use the AI chat.', 'limit') : new AiError('The AI could not be reached.', 'busy'); }
  if (r.status !== 429 && r.status !== 401) setAiUsed(Math.min(AI_BUDGET, aiUsed() + 1));
  if (r.status === 429) { setAiUsed(AI_BUDGET); throw new AiError('Today’s AI allowance is used up. It resets at 3:00 AM Kuwait time.', 'limit'); }
  if (!r.ok || !r.body.reply) throw new AiError(`${(r.body.error || 'The AI could not finish that').replace(/\.$/, '')}.`, 'busy');
  const looked = !!r.body.usage?.searches, draft = (x: MealResult): FoodDraft => { const { id: _i, date: _d, timestamp: _t, ...c } = cleanItem({ ...x, meal: x.meal as any, src: sourceOf(x, looked) || undefined }); return c; };
  return { reply: r.body.reply, add: (r.body.add || []).map(draft), change: (r.body.change || []).map((c) => ({ id: c.id, to: draft(c) })), remove: r.body.remove || [] };
}

/* ---------- Routines from text, PDF or screenshots ---------- */
const b64 = (f: Blob) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = () => no(new Error('Could not read that file.')); r.readAsDataURL(f); });
export async function shrink(f: Blob, max = 1568): Promise<Photo> {
  const url = URL.createObjectURL(f);
  try {
    const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not open that image.')); i.src = url; });
    const at = (m: number, q: number) => { const k = Math.min(1, m / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); };
    return { dataUrl: at(800, 0.8), base64: at(max, 0.86).split(',')[1], mimeType: 'image/jpeg' };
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
