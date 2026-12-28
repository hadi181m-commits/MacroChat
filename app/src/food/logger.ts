import { fmt } from '../logic/dates';
import { matchLibrary, parseOffline, scaleFood } from '../logic/foods';
import { targetOn } from '../logic/nutrition';
import type { ChatMsg, FoodDraft, FoodItem, MealId } from '../logic/types';
import { AiError, askFood, type Photo } from '../services/ai';
import { addFoods, get, pushMsg, services, set, toast } from '../state/store';

export const mealNow = (): MealId => { const h = new Date().getHours() + new Date().getMinutes() / 60; return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 18.5 ? 'snacks' : 'dinner'; };
/** Adds foods to the day on screen, with a toast that can undo it. */
export function logFoods(drafts: FoodDraft[], tag?: string) {
  const added = addFoods(drafts), ids = new Set(added.map((a) => a.id)), { date, today } = get();
  toast(`${added.length === 1 ? added[0].name : `${added.length} foods`} added${date === today ? '' : ` to ${fmt(date, { day: 'numeric', month: 'short' })}`}`, { tag, action: { label: 'Undo', run: () => set((s) => ({ items: s.items.filter((i) => !ids.has(i.id)) })) } });
  return added;
}
/** Sharp copies of photos sent in this sitting, so "Try again" sends the good one. */
const photos = new Map<string, Photo>();
/** Known food: logs straight away, no AI. Otherwise asks the AI. `picked` is a meal the person chose, `meal` includes the guess from the clock. */
export function sendFood(text: string, photo: Photo | null, meal: MealId, picked = false): 'instant' | 'asked' | 'ignored' {
  const t = text.trim(), s = get();
  if ((!t && !photo) || s.busy) return 'ignored';
  const known = photo ? null : matchLibrary(t, s.foodlib);
  if (known) {
    pushMsg({ role: 'user', content: t });
    const added = logFoods([{ ...scaleFood(known.food, known.grams), meal: meal || known.food.meal }], 'No AI used');
    pushMsg({ role: 'assistant', content: 'Logged from your food history.', itemsAdded: added, via: 'history' });
    return 'instant';
  }
  const before = s.msgs, id = pushMsg({ role: 'user', content: t || 'Photo', imageDataUrl: photo?.dataUrl || null });
  if (photo) photos.set(id, photo);
  ask(t, photo, meal, picked, before); return 'asked';
}
export function retry(id: string, meal: MealId) {
  const s = get(), i = s.msgs.findIndex((m) => m.id === id), u = s.msgs[i - 1];
  if (!u || s.busy) return;
  const photo = photos.get(u.id) || (u.imageDataUrl ? { dataUrl: u.imageDataUrl, base64: u.imageDataUrl.split(',')[1], mimeType: 'image/jpeg' } : null);
  set({ msgs: s.msgs.filter((m) => m.id !== id) }); ask(photo && u.content === 'Photo' ? '' : u.content, photo, meal, false, s.msgs.slice(0, i - 1));
}
async function ask(text: string, photo: Photo | null, meal: MealId, picked: boolean, msgs: ChatMsg[]) {
  set({ busy: true });
  const s = get(), date = s.date, add = (l: FoodDraft[]) => (l.length ? addFoods(l.map((i) => ({ ...i, meal: (picked && meal) || i.meal || meal })), date) : []);
  try {
    if (!services.demo && !s.user) throw new AiError('The AI chat needs an account.', 'offline');
    if (!navigator.onLine) throw new AiError('You are offline.', 'offline');
    const r = await askFood(services, { text, photo, today: s.items.filter((i) => i.date === date), recent: s.foodlib, target: targetOn(s.targets, date), msgs });
    const gone = new Set(r.remove), to = new Map(r.change.map((c) => [c.id, c.to])), undo = get().items.filter((i) => i.date === date && (gone.has(i.id) || to.has(i.id)));
    const fix = (i: FoodItem): FoodItem => { const c = to.get(i.id); return c ? { ...i, ...c, meal: c.meal || i.meal, src: c.src || i.src } : i; };
    const itemsChanged = undo.filter((i) => !gone.has(i.id)).map(fix);
    if (undo.length) set((x) => ({ items: x.items.filter((i) => !(gone.has(i.id) && i.date === date)).map((i) => (i.date === date ? fix(i) : i)) }));
    pushMsg({ role: 'assistant', content: r.reply, itemsAdded: add(r.add), itemsChanged, undo: undo.length ? undo : null, via: 'ai', ai: true });
  } catch (e) {
    const err = e instanceof AiError ? e : new AiError('Something went wrong.', 'busy');
    // Standard values stand in only when there is no way to ask the AI, never to cover for a failed answer.
    const p = err.kind === 'offline' && !photo ? parseOffline(text) : { items: [], unknown: [] };
    if (p.items.length) pushMsg({ role: 'assistant', via: 'offline', content: `${err.message} I used standard values for the foods I know.${p.unknown.length ? ` Not logged: ${p.unknown.join(', ')}.` : ''}`, itemsAdded: add(p.items) });
    else pushMsg({ role: 'assistant', content: `${err.message} Nothing was logged.`, failed: err.kind });
  } finally { set({ busy: false }); }
}
/** Puts back what a correction changed or removed. */
export function undoCorrection(m: ChatMsg) {
  const old = new Map((m.undo || []).map((i) => [i.id, i]));
  set((s) => { const have = new Set(s.items.map((i) => i.id)); return { items: [...(m.undo || []).filter((i) => !have.has(i.id)), ...s.items.map((i) => old.get(i.id) || i)], msgs: s.msgs.map((x) => (x.id === m.id ? { ...x, undone: true } : x)) }; });
}
