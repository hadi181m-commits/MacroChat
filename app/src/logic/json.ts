/** Finds the first balanced {...} in an AI answer, even with prose or code fences round it. */
export function extractJson(raw: string): string | null {
  const t = raw.replace(/```(?:json)?/gi, ''), a = t.indexOf('{');
  if (a < 0) return null;
  let depth = 0, str = false, esc = false;
  for (let i = a; i < t.length; i++) {
    const c = t[i];
    if (str) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') str = false; continue; }
    if (c === '"') str = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) return t.slice(a, i + 1);
  }
  return null;
}
export function readJson<T = any>(raw: string): T | null {
  const s = extractJson(raw);
  if (!s) return null;
  try { return JSON.parse(s) as T; } catch { return null; }
}
/** Routine answers can be long and get cut off. Keep every complete exercise that did arrive. */
export function readRoutinesJson(raw: string): { routines: any[]; note?: string } | null {
  const whole = readJson<any>(raw);
  if (whole) return whole;
  const t0 = raw.replace(/```(?:json)?/gi, ''), a = t0.indexOf('{');
  if (a < 0) return null;
  const t = t0.slice(a);
  for (let i = t.length, tries = 0; i > 0 && tries < 60; i--) {
    if (!/[}\]"\d]/.test(t[i - 1])) continue;
    tries++;
    for (const end of ['', ']}', ']}]}', '}]}]}', '"}]}]}']) {
      try {
        const o = JSON.parse(t.slice(0, i) + end);
        if (!Array.isArray(o?.routines)) continue;
        o.routines = o.routines
          .map((r: any) => ({ ...r, exercises: (r.exercises || []).filter((x: any) => x?.name && typeof x.sets === 'number' && x.reps) }))
          .filter((r: any) => r.name && r.exercises.length);
        if (o.routines.length) return { ...o, note: 'The AI answer was cut short, so the last routine may be incomplete. Check it before saving.' };
      } catch { /* keep trimming */ }
    }
  }
  return null;
}
