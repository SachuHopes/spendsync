import type { FxRate } from './types';
import { toMajor, toMinor } from './money';
export const isoDay = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const fxKey = (from: string, to: string, t: number) => `${from}>${to}@${isoDay(t)}`;
/** Uses only a rate stored for that day. No rate means no conversion, never a guess. */
export function convert(minor: number, from: string, to: string, t: number, rates: FxRate[]): { minor: number; rate: number } | null {
  if (from === to) return { minor, rate: 1 };
  const f = rates.find(r => r.id === fxKey(from, to, t));
  if (f) return { minor: toMinor(toMajor(minor, from) * f.rate, to), rate: f.rate };
  const b = rates.find(r => r.id === fxKey(to, from, t));
  return b && b.rate > 0 ? { minor: toMinor(toMajor(minor, from) / b.rate, to), rate: 1 / b.rate } : null;
}
