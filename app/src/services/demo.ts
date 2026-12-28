import { addDays, iso, parse } from '../logic/dates';
import { commonFoods, dbName, parseOffline, portion, searchCommon } from '../logic/foods';
import { cleanItem } from '../logic/nutrition';
import type { AppData, DbFood, FoodDraft, FoodItem, MealId, Routine, Workout } from '../logic/types';
import type { AiResponse, MealAnswer, Services } from './types';

/* Sample data for one invented person, always ending today. */
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const food = (name: string, grams: number, calories: number, protein: number, carbs: number, fat: number, src?: string): FoodDraft => ({ name, grams, calories, protein, carbs, fat, meal: '', ...(src ? { src } : null) });
const DAY: Record<Exclude<MealId, ''>, FoodDraft[][]> = {
  breakfast: [
    [food('Scrambled eggs', 180, 268, 18, 2.9, 19.8), food('Sourdough toast', 80, 218, 8.6, 41.5, 1.9)],
    [food('Overnight oats with banana', 340, 452, 18.4, 71, 11.2), food('Whey protein', 32, 121, 25, 2.6, 1.2, 'Label')],
    [food('Labneh with olive oil', 120, 246, 9.6, 6, 20.6), food('Arabic bread', 90, 247, 8.2, 50, 1.1)],
  ],
  lunch: [
    [food('Grilled chicken breast', 220, 363, 68.2, 0, 7.9), food('Basmati rice, cooked', 230, 299, 6.2, 64.9, 0.7), food('Fattoush', 160, 134, 2.7, 13.4, 8)],
    [food('Beef kofta', 180, 414, 34.2, 7.2, 27), food('Hummus', 90, 150, 7.1, 12.9, 8.6), food('Arabic bread', 90, 247, 8.2, 50, 1.1)],
    [food('Tuna pasta salad', 380, 517, 41, 62, 11.4)],
  ],
  dinner: [
    [food('Baked salmon', 190, 391, 42, 0, 23.4), food('Roast potatoes', 240, 288, 5.5, 50.4, 7.7), food('Green salad', 120, 42, 1.8, 6, 1.4)],
    [food('Sirloin steak', 210, 433, 60.9, 0, 18.9), food('Sweet potato, baked', 220, 198, 4.4, 45.5, 0.4)],
    [food('Chicken shawarma plate', 390, 612, 47, 52, 23.6)],
  ],
  snacks: [
    [food('Medjool dates', 48, 133, 0.9, 36, 0.1), food('Greek yogurt 0%', 170, 97, 17.3, 6.1, 0.7)],
    [food('Almonds', 30, 174, 6.4, 6.5, 15), food('Apple', 180, 94, 0.5, 24.8, 0.4)],
    [food('Protein bar', 60, 212, 20, 21, 7.1, 'Open Food Facts')],
  ],
};
const TIMES = { breakfast: '07:40', lunch: '13:10', dinner: '20:15', snacks: '16:45' };
const R = (id: string, name: string, ex: [string, number, string, number][]) => ({ id, name, ex });
const PLAN = [
  R('r1', 'Push A', [['Bench press', 4, '6-8', 80], ['Incline dumbbell press', 3, '8-10', 28], ['Dumbbell shoulder press', 3, '8-10', 24], ['Lateral raise', 3, '12-15', 10], ['Triceps pushdown', 3, '10-12', 27.5]]),
  R('r2', 'Pull A', [['Deadlift', 3, '5', 130], ['Lat pulldown', 4, '8-10', 65], ['Seated cable row', 3, '10-12', 60], ['Face pull', 3, '15', 20], ['Hammer curl', 3, '10-12', 14]]),
  R('r3', 'Legs', [['Squat', 4, '6-8', 105], ['Romanian deadlift', 3, '8-10', 85], ['Leg press', 3, '10-12', 180], ['Leg curl', 3, '12', 45], ['Calf raise', 4, '15', 60]]),
];
export function demoData(): AppData {
  seed = 7;
  const today = iso(), items: FoodItem[] = [], add = (date: string, meal: Exclude<MealId, ''>, i: number) =>
    DAY[meal][i].forEach((f, k) => { const g = 0.88 + rnd() * 0.24; items.push(cleanItem({ ...f, id: `d-${date}-${meal}-${k}`, date, meal, timestamp: TIMES[meal], grams: f.grams * g, calories: f.calories * g, protein: f.protein * g, carbs: f.carbs * g, fat: f.fat * g })); });
  for (let d = 62; d >= 1; d--) {
    if (rnd() < 0.07) continue;
    const date = addDays(today, -d);
    (Object.keys(DAY) as Exclude<MealId, ''>[]).forEach((m) => { if (m === 'snacks' && rnd() < 0.2) return; add(date, m, Math.floor(rnd() * 3)); });
  }
  add(today, 'breakfast', 1); add(today, 'lunch', 0); add(today, 'snacks', 0);
  const weights = []; for (let d = 84; d >= 0; d -= 2 + Math.floor(rnd() * 2)) weights.push({ date: addDays(today, -d), kg: Math.round((84.2 - (84 - d) * 0.031 + (rnd() - 0.5) * 1.1) * 10) / 10 });
  const body = [84, 63, 42, 28, 14, 5].map((d, i) => ({ date: addDays(today, -d), m: { neck: 39 - i * 0.1, shoulders: 121 + i * 0.3, chest: 104 + i * 0.2, waist: 91.5 - i * 0.7, hips: 101 - i * 0.3, arm: 37 + i * 0.2, ...(i % 2 ? { thigh: 60 + i * 0.1, calf: 39 } : null) } }))
    .map((b) => ({ ...b, m: Object.fromEntries(Object.entries(b.m).map(([k, v]) => [k, Math.round(v * 10) / 10])) }));
  const routines: Routine[] = PLAN.map((r) => ({ id: r.id, name: r.name, exercises: r.ex.map(([name, sets, reps], i) => ({ id: `${r.id}-${i}`, name, sets, reps })) }));
  const workouts: Workout[] = []; let n = 0;
  for (let d = 40; d >= 2; d--) {
    const date = addDays(today, -d); if (![0, 2, 4].includes(parse(date).getDay())) continue;
    const r = PLAN[n % 3], week = Math.floor(n / 3), start = +parse(date) + 18.2 * 36e5; n++;
    workouts.push({ id: `w${n}`, date, start, end: start + (52 + Math.floor(rnd() * 16)) * 6e4, name: r.name, routineId: r.id, exercises: r.ex.map(([name, sets, reps, kg], i) => ({ id: `w${n}-${i}`, name, sets: Array.from({ length: sets }, (_, k) => ({ kg: kg + week * (kg > 50 ? 2.5 : 1), reps: Math.max(4, parseInt(reps) + 1 - (k > 1 ? 1 : 0) + (rnd() > 0.6 ? 1 : 0)) })) })) });
  }
  return { v: 1, items, targets: [{ from: '2000-01-01', protein: 175, carbs: 235, fat: 70 }], profile: { sex: 'male', birthDate: '1993-04-12', heightCm: '180', activity: 'moderate', goal: 'recomp', weekStart: 0 }, weights, body, routines, workouts };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const say = (o: unknown): AiResponse => ({ ok: true, status: 200, body: { content: [{ type: 'text', text: typeof o === 'string' ? o : JSON.stringify(o) }] } });
const PRODUCTS: DbFood[] = [
  ['5012345678900', 'Peanut butter, smooth', 'Oakfield', 604, 25, 14, 49, 15, '1 tbsp (15 g)'], ['5012345678917', 'Protein bar, cocoa', 'Tempo', 354, 33, 35, 12, 60, '1 bar (60 g)'],
  ['5012345678924', 'Skyr, vanilla', 'Nordhav', 66, 10.4, 5.2, 0.2, 170, '1 pot (170 g)'], ['5012345678931', 'Granola, honey and nut', 'Oakfield', 452, 9.8, 62, 17, 45, '1 serving (45 g)'],
].map(([code, name, brand, kcal, p, c, f, g, label]) => ({ id: `off-${code}`, barcode: String(code), name: String(name), brand: String(brand), per100: { kcal: +kcal, p: +p, c: +c, f: +f }, serving: { g: +g, label: String(label) }, source: 'off' as const }));

export function demoServices(): Services {
  return {
    demo: true,
    auth: {
      onChange(cb) { const t = setTimeout(() => cb({ id: 'demo', name: 'Sami Haddad', email: 'sami@example.com' }), 0); return () => clearTimeout(t); },
      async signInWithGoogle() {}, async signInWithEmail() {}, async signOut() {}, async deleteAccount() { await wait(900); return true; },
    },
    sync: { async pull() { return null; }, async stamp() { return null; }, async push() { await wait(700); return new Date().toISOString(); } },
    ai: {
      async meal(req) {
        await wait(1500);
        const ok = (body: Partial<MealAnswer>) => ({ ok: true, status: 200, body: { add: [], change: [], remove: [], usage: { searches: 0 }, ...body } }), t = req.text, last = req.log[0];
        if (/\bunreadable\b/i.test(t)) return { ok: false, status: 502, body: { error: 'The AI could not finish that' } };
        const named = req.log.find((i) => i.name.toLowerCase().split(' ').some((w) => w.length > 3 && t.toLowerCase().includes(w)));
        if (/\b(half|left some)\b/i.test(t) && last) { const x = named || last, h = (v: number) => Math.round(v * 5) / 10; return ok({ reply: `Halved ${x.name.toLowerCase()} in your log.`, change: [{ ...x, grams: Math.round(x.grams / 2), calories: Math.round(x.calories / 2), protein: h(x.protein), carbs: h(x.carbs), fat: h(x.fat), basis: 'estimate', source: '' }] }); }
        if (/\b(remove|delete|take out)\b/i.test(t) && (named || last)) return ok({ reply: `Took ${(named || last).name.toLowerCase()} out of your log.`, remove: [(named || last).id] });
        if (/burger|steakhouse|restaurant|cafe/i.test(t)) return ok({ reply: 'Logged a made-up burger, to show how a looked-up dish appears. In the real app this comes from the restaurant’s own figures.', usage: { searches: 2 }, add: [{ name: 'Example Grill classic burger', grams: 245, calories: 612, protein: 34, carbs: 45, fat: 33, meal: '', basis: 'official', source: 'example.com' }] });
        const known = parseOffline(t).items, f = known.length ? [] : searchCommon(t.replace(/\d+\s*(g|grams?)?/gi, '').trim(), 1).map((x) => ({ name: dbName(x), ...portion(x, Number(t.match(/\d+/)?.[0]) || x.serving?.g || 150) }));
        const add = [...known, ...f].map((i) => ({ name: i.name, grams: i.grams, calories: i.calories, protein: i.protein, carbs: i.carbs, fat: i.fat, meal: '', basis: 'estimate' as const, source: '' }));
        return ok(add.length ? { reply: `Logged ${add.map((i) => `${i.grams} g ${i.name.toLowerCase()}`).join(' and ')}, using standard values.`, add } : { reply: 'This preview uses a stand-in for the AI that only knows common foods. Try “200g chicken breast and 150g rice”, then “I only ate half of the rice”.' });
      },
      async send(req) {
        await wait(req.max_tokens > 3000 ? 2200 : 1500);
        if (/turn workout plans/.test(req.system)) return say({ routines: [
          { name: 'Upper A', exercises: [['Bench press', 4, '6-8'], ['Barbell row', 4, '8-10'], ['Overhead press', 3, '8-10'], ['Lat pulldown', 3, '10-12'], ['Hammer curl', 3, '12']].map(([name, sets, reps]) => ({ name, sets, reps })) },
          { name: 'Lower A', exercises: [['Squat', 4, '6-8'], ['Romanian deadlift', 3, '8-10'], ['Leg extension', 3, '12-15'], ['Calf raise', 4, '15']].map(([name, sets, reps]) => ({ name, sets, reps })) }], note: 'Sample answer: this preview does not read your plan.' });
        if (/strength and nutrition coach/.test(req.system)) return say({ headline: 'The deficit is working and your lifts are holding', summary: 'You are eating a little under what you burn and your weight is drifting down slowly, which suits recomposition. Protein is close to the goal most days, and your main lifts still went up over the last two weeks.', wins: ['Squat and bench press both moved up', 'Waist is down 3.5 cm since the first measurement'], watch: ['Protein dips on days without a snack'], actions: ['Add a high-protein snack on rest days', 'Keep calories where they are for two more weeks', 'Measure your waist again next weekend'] });
        if (/reviewing someone's macro tracking/.test(req.system)) return say('Most logged days landed within ten percent of your calorie target, and protein stayed steady on training days.\n\nThe clearest pattern is dinner: on the days that went over, dinner carried most of the difference.\n\nFor the next stretch, decide on dinner portions before you cook, and keep the afternoon yogurt since it closes most of the protein gap.');
        return say('');
      },
    },
    foods: {
      async byBarcode(code) { await wait(600); const f = PRODUCTS.find((p) => p.barcode === code.replace(/\D/g, '')); return f ? { status: 'ok', food: f } : { status: 'notfound' }; },
      async search(q) { await wait(800); const w = q.toLowerCase().split(/\s+/); return PRODUCTS.filter((p) => w.every((x) => `${p.brand} ${p.name}`.toLowerCase().includes(x))); },
    },
  };
}
export const demoBarcode = PRODUCTS[1].barcode!;
export const builtInCount = commonFoods.length;
