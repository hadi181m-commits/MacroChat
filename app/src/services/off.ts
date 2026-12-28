import type { DbFood } from '../logic/types';
import type { FoodDbService } from './types';

const FIELDS = 'code,product_name,brands,nutriments,serving_size,serving_quantity,unique_scans_n';
const cache = new Map<string, any>();
async function get(url: string, ms = 9000) {
  if (cache.has(url)) return cache.get(url);
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { signal: c.signal, headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(`http ${r.status}`);
    const j = await r.json(); cache.set(url, j); return j;
  } finally { clearTimeout(t); }
}
const n = (v: unknown) => { const x = Number(v); return v != null && v !== '' && Number.isFinite(x) ? x : null; };
const r1 = (v: number) => Math.round(v * 10) / 10;
export function toFood(p: any): DbFood | null {
  if (!p) return null;
  const u = p.nutriments || {};
  let kcal = n(u['energy-kcal_100g']); if (kcal === null && n(u.energy_100g) !== null) kcal = n(u.energy_100g)! / 4.184;
  const P = n(u.proteins_100g), C = n(u.carbohydrates_100g), F = n(u.fat_100g);
  if (P === null && C === null && F === null && kcal === null) return null;
  const p1 = P || 0, c = C || 0, f = F || 0, calc = 4 * p1 + 4 * c + 9 * f; kcal ??= calc;
  const g = n(p.serving_quantity);
  return {
    id: `off-${p.code || p.product_name}`, name: String(p.product_name || '').trim() || 'Unnamed product',
    brand: String(Array.isArray(p.brands) ? p.brands[0] || '' : p.brands || '').split(',')[0].trim(), barcode: p.code || '',
    per100: { kcal: Math.round(kcal), p: r1(p1), c: r1(c), f: r1(f) },
    serving: g && g > 0 && g < 2000 ? { g, label: String(p.serving_size || `${g} g`) } : null, source: 'off',
    // Numbers that contradict each other are usually a data-entry mistake.
    suspect: p1 + c + f > 102 || (kcal > 40 && calc > 40 && Math.abs(kcal - calc) > 0.3 * Math.max(kcal, calc)),
    popular: n(p.unique_scans_n) || 0,
  };
}
export const makeFoods = (viaServer?: (q: string) => Promise<any[]>): FoodDbService => ({
  async byBarcode(code) {
    const c = code.replace(/\D/g, ''); if (c.length < 6) return { status: 'invalid' };
    const r = await get(`https://world.openfoodfacts.org/api/v2/product/${c}.json?fields=${FIELDS}`, 12000).catch((e) => { if (/http 404/.test(e.message)) return null; throw e; });
    if (!r || r.status === 0 || !r.product) return { status: 'notfound' };
    const f = toFood({ ...r.product, code: r.product.code || c });
    return f ? { status: 'ok', food: f } : { status: 'nodata', name: r.product.product_name || '' };
  },
  async search(q) {
    const e = encodeURIComponent(q.trim());
    const list = async (p: Promise<any[]>) => { const l = (await p).map(toFood).filter(Boolean) as DbFood[]; if (!l.length) throw new Error('empty'); return l; };
    try {
      return await Promise.any([
        list(get(`https://search.openfoodfacts.org/search?q=${e}&page_size=20&fields=${FIELDS}`).then((d) => d.hits || d.products || [])),
        list(get(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${e}&search_simple=1&action=process&json=1&page_size=20&fields=${FIELDS}`).then((d) => d.products || [])),
      ]);
    } catch (err: any) {
      if (viaServer) { const l = (await viaServer(q)).map(toFood).filter(Boolean) as DbFood[]; return l; }
      if (err?.errors?.every((x: Error) => x.message === 'empty')) return [];
      throw new Error('Open Food Facts could not be reached.');
    }
  },
});
