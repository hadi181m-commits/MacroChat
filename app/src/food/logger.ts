import { fmt } from '../logic/dates';
import { matchLibrary, parseOffline, scaleFood } from '../logic/foods';
import { targetOn } from '../logic/nutrition';
import type { FoodDraft, MealId } from '../logic/types';
import { AiError, askFood, type Photo } from '../services/ai';
import { addFoods, get, pushMsg, services, set, toast } from '../state/store';

export const mealNow = (): MealId => { const h = new Date().getHours() + new Date().getMinutes() / 60; return h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 18.5 ? 'snacks' : 'dinner'; };
/** Adds foods to the day on screen, with a toast that can undo it. */
export function logFoods(drafts: FoodDraft[], tag?: string) {
  const added = addFoods(drafts), ids = new Set(added.map((a) => a.id)), { date, today } = get();
  toast(`${added.length === 1 ? added[0].name : `${added.length} foods`} added${date === today ? '' : ` to ${fmt(date, { day: 'numeric', month: 'short' })}`}`, { tag, action: { label: 'Undo', run: () => set((s) => ({ items: s.items.filter((i) => !ids.has(i.id)) })) } });
  return added;
}
/** Known food: logs straight away, no AI. Otherwise asks the AI. Returns whether the chat should open. */
export function sendFood(text: string, photo: Photo | null, meal: MealId): 'instant' | 'asked' | 'ignored' {
  const t = text.trim(), s = get();
  if ((!t && !photo) || s.busy) return 'ignored';
  const known = photo ? null : matchLibrary(t, s.foodlib);
  if (known) {
    pushMsg({ role: 'user', content: t });
    const added = logFoods([{ ...scaleFood(known.food, known.grams), meal: meal || known.food.meal }], 'No AI used');
    pushMsg({ role: 'assistant', content: 'Logged from your food history.', itemsAdded: added, via: 'history' });
    return 'instant';
  }
  const before = s.msgs; // what the AI may read as earlier conversation
  pushMsg({ role: 'user', content: t || 'Photo', imageDataUrl: photo?.dataUrl || null });
  ask(t, photo, meal, before); return 'asked';
}
export function retry(id: string, meal: MealId) {
  const s = get(), i = s.msgs.findIndex((m) => m.id === id), u = s.msgs[i - 1];
  if (!u || s.busy) return;
  const photo = u.imageDataUrl ? { dataUrl: u.imageDataUrl, base64: u.imageDataUrl.split(',')[1], mimeType: 'image/jpeg' } : null;
  set({ msgs: s.msgs.filter((m) => m.id !== id) }); ask(photo && u.content === 'Photo' ? '' : u.content, photo, meal, s.msgs.slice(0, i - 1));
}
async function ask(text: string, photo: Photo | null, meal: MealId, msgs: ReturnType<typeof get>['msgs']) {
  set({ busy: true });
  const s = get(), date = s.date;
  const add = (l: FoodDraft[]) => addFoods(l.map((i) => ({ ...i, meal: i.meal || meal })), date);
  try {
    if (!services.demo && !s.user) throw new AiError('AI needs an account.', 'offline');
    if (!navigator.onLine) throw new AiError('You are offline.', 'offline');
    const r = await askFood(services, { text, photo, today: s.items.filter((i) => i.date === date), target: targetOn(s.targets, date), msgs, allIds: new Set(s.items.map((i) => i.id)) });
    pushMsg({ role: 'assistant', content: r.reply || 'Added to your log.', itemsAdded: add(r.items), via: 'ai' });
  } catch (e) {
    const err = e instanceof AiError ? e : new AiError('Something went wrong, so nothing was logged.', 'busy');
    // The simple parser only steps in when the AI can't be reached at all, never to paper over a bad answer.
    const p = err.kind !== 'unreadable' && !photo ? parseOffline(text) : { items: [], unknown: [] };
    if (p.items.length) pushMsg({ role: 'assistant', via: 'offline', content: `${err.message} I used standard values for the foods I know.${p.unknown.length ? ` Not logged: ${p.unknown.join(', ')}.` : ''}`, itemsAdded: add(p.items) });
    else pushMsg({ role: 'assistant', content: err.message + (/nothing was logged/.test(err.message) ? '' : ' Nothing was logged.'), failed: err.kind });
  } finally { set({ busy: false }); }
}
