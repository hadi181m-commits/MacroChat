const pad = (n: number) => String(n).padStart(2, '0');
export const iso = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
export const daysBetween = (a: string, b: string) => Math.round((+parse(b) - +parse(a)) / 864e5);
export const weekOf = (s: string, first = 0) => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() - first + 7) % 7)); return iso(d); };
export const monthOf = (s: string) => s.slice(0, 8) + '01';
export const addMonths = (s: string, n: number) => { const [y, m] = s.split('-').map(Number); return iso(new Date(y, m - 1 + n, 1)); };
export const daysInMonth = (s: string) => { const [y, m] = s.split('-').map(Number); return new Date(y, m, 0).getDate(); };
export const fmt = (s: string, o: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  parse(s).toLocaleDateString('en-GB', o);
export const short = (s: string) => fmt(s, { day: 'numeric', month: 'short' });
/** The year only shows when it is not this one. */
export const long = (s: string) => fmt(s, { weekday: 'short', day: 'numeric', month: 'short', ...(s.slice(0, 4) === iso().slice(0, 4) ? null : { year: 'numeric' as const }) });
export const clock = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export const dayName = (s: string, today: string) =>
  s === today ? 'Today' : s === addDays(today, -1) ? 'Yesterday' : s === addDays(today, 1) ? 'Tomorrow' : fmt(s);
export const ago = (s: string, today: string) => {
  const n = daysBetween(s, today);
  return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 14 ? `${n} days ago` : n < 60 ? `${Math.round(n / 7)} weeks ago` : short(s);
};
export const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
export function age(birth: string, on = iso()) {
  if (!isDate(birth)) return null;
  const b = parse(birth), n = parse(on);
  let a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a >= 0 && a < 120 ? a : null;
}
export const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
