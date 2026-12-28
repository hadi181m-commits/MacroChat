import { addDays, daysBetween } from './dates';
import { slope } from './body';
import { byDay, goalOf, kcalOf, metabolism, targetOn } from './nutrition';
import { e1rm, groupOf, volume } from './lifting';
import type { AppData } from './types';

const rd = (v: number | null, d = 0) => (v == null || Number.isNaN(v) ? null : Math.round(v * 10 ** d) / 10 ** d);

/** Four weeks of food, weight and training, turned into one verdict. No AI involved. */
export function coachFacts(d: Omit<AppData, 'v'>, today: string) {
  const routineGroup: Record<string, string> = {};
  for (const r of d.routines) for (const e of r.exercises) if (e.group) routineGroup[e.name.trim().toLowerCase()] = e.group;
  const days = byDay(d.items), from = addDays(today, -28), yday = addDays(today, -1), from14 = addDays(today, -14);
  const logged = Object.keys(days).filter((x) => x >= from14 && x <= yday && days[x].calories > 200).sort();
  const avg = (k: 'calories' | 'protein') => (logged.length ? logged.reduce((a, x) => a + days[x][k], 0) / logged.length : null);
  const intake = avg('calories'), protein = avg('protein');
  const w = d.weights.filter((x) => x.date >= from && x.date <= today), kg = d.weights.length ? d.weights[d.weights.length - 1].kg : null;
  const span = w.length >= 2 ? daysBetween(w[0].date, w[w.length - 1].date) : 0, perDay = w.length >= 3 && span >= 7 ? slope(w) : null;
  const met = metabolism(d.profile, kg, today), goal = goalOf(d.profile);
  const adaptive = perDay != null && logged.length >= 7 && span >= 10 && intake != null ? intake - perDay * 7700 : null;
  let burn: number | null = null, burnSource: 'adaptive' | 'formula' | null = null;
  if (adaptive != null && (!met || (adaptive > met.tdee * 0.7 && adaptive < met.tdee * 1.3))) { burn = adaptive; burnSource = 'adaptive'; }
  else if (met) { burn = met.tdee; burnSource = 'formula'; }
  const balance = intake != null && burn != null ? intake - burn : null;
  const edge = burn ? Math.max(100, burn * 0.04) : 0;
  const status = balance == null ? null : balance > edge ? 'surplus' : balance < -edge ? 'deficit' : 'maintenance';
  let fit: 'on' | 'high' | 'low' | null = null;
  if (balance != null && burn != null) { const off = balance - burn * goal.adj; fit = Math.abs(off) <= Math.max(150, burn * 0.07) ? 'on' : off > 0 ? 'high' : 'low'; }
  const wk = d.workouts.filter((x) => x.date >= from && x.date <= today);
  const thisW = wk.filter((x) => x.date >= addDays(today, -6)), lastW = wk.filter((x) => x.date >= addDays(today, -13) && x.date < addDays(today, -6));
  const vol = (l: typeof wk) => l.reduce((a, x) => a + volume(x), 0);
  const groups: Record<string, number> = {};
  for (const x of thisW) for (const e of x.exercises) { const g = groupOf(e.name, e.group || routineGroup[e.name.trim().toLowerCase()]); groups[g] = (groups[g] || 0) + e.sets.length; }
  const lifts: Record<string, { name: string; now: number; was: number }> = {};
  for (const x of wk) for (const e of x.exercises) {
    const b = Math.max(0, ...e.sets.map((s) => e1rm(s.kg, s.reps))); if (!b) continue;
    const l = (lifts[e.name] ||= { name: e.name, now: 0, was: 0 });
    if (x.date >= addDays(today, -13)) l.now = Math.max(l.now, b); else l.was = Math.max(l.was, b);
  }
  return {
    enough: logged.length >= 3 && burn != null, loggedDays: logged.length, weighIns: w.length, goal: goal.label,
    age: met?.age ?? null, sex: d.profile.sex, heightCm: d.profile.heightCm, kg, activity: d.profile.activity,
    intake: rd(intake), protein: rd(protein), proteinPerKg: protein && kg ? rd(protein / kg, 2) : null, proteinGoal: goal.protein,
    targetKcal: kcalOf(targetOn(d.targets, yday)), burn: rd(burn), burnSource, balance: rd(balance), status, fit,
    suggestedKcal: burn != null ? Math.round((burn * (1 + goal.adj)) / 10) * 10 : null,
    kgPerWeek: perDay == null ? null : rd(perDay * 7, 2), sessionsPerWeek: rd(wk.length / 4, 1), sessionsThisWeek: thisW.length,
    volThisWeek: Math.round(vol(thisW)), volLastWeek: Math.round(vol(lastW)),
    groups: ['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core'].map((g) => ({ group: g, sets: groups[g] || 0 })),
    lifts: Object.values(lifts).filter((l) => l.now && l.was).map((l) => ({ name: l.name, was: Math.round(l.was), now: Math.round(l.now), pct: rd(((l.now - l.was) / l.was) * 100, 1)! })).sort((a, b) => b.pct - a.pct).slice(0, 4),
  };
}
export type CoachFacts = ReturnType<typeof coachFacts>;
export const factsText = (t: CoachFacts) => [
  `Goal: ${t.goal}. Age ${t.age ?? '?'}, ${t.sex || '?'}, ${t.heightCm || '?'} cm, ${t.kg ?? '?'} kg, activity ${t.activity || '?'}.`,
  `Verdict computed by the app: ${t.status} of ${t.balance} kcal/day (avg intake ${t.intake} vs estimated burn ${t.burn}, ${t.burnSource === 'adaptive' ? 'from weight trend plus intake' : 'from a formula'}). Fit with goal: ${t.fit === 'on' ? 'on track' : t.fit === 'high' ? 'eating more than the goal calls for' : 'eating less than the goal calls for'}. Suggested intake for the goal: ${t.suggestedKcal} kcal; current target ${t.targetKcal}.`,
  `Weight trend: ${t.kgPerWeek == null ? 'not enough weigh-ins' : t.kgPerWeek + ' kg/week'} (${t.weighIns} weigh-ins in 28 days).`,
  `Protein: ${t.protein} g/day = ${t.proteinPerKg} g/kg (goal about ${t.proteinGoal} g/kg). Logged ${t.loggedDays} of the last 14 days.`,
  `Training: ${t.sessionsPerWeek} sessions/week on average; ${t.sessionsThisWeek} in the last 7 days. Volume last 7 days ${t.volThisWeek} kg vs ${t.volLastWeek} kg the week before.`,
  `Sets per muscle group in the last 7 days: ${t.groups.map((g) => `${g.group} ${g.sets}`).join(', ')}.`,
  t.lifts.length ? `Estimated 1RM change, last 14 days vs the 14 before: ${t.lifts.map((l) => `${l.name} ${l.was}->${l.now} kg (${l.pct}%)`).join('; ')}.` : '',
].filter(Boolean).join('\n');
