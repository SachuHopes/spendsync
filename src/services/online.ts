import type { FxRate, RawMessage, Transaction } from '../core/types';
import { fxKey, isoDay } from '../core/fx';
import { redactNumbers } from '../core/text';
import type { Hint } from '../core/pipeline';
/** Sends only two currency codes and a date. Rates: frankfurter.dev, from central bank publications. */
export async function fetchRates(list: Transaction[], base: string, have: FxRate[]): Promise<FxRate[]> {
  const known = new Set(have.map(r => r.id)), want = new Map<string, { from: string; at: number }>();
  for (const t of list) if (t.currency !== base && t.at <= Date.now()) { const id = fxKey(t.currency, base, t.at); if (!known.has(id)) want.set(id, { from: t.currency, at: t.at }); }
  const out: FxRate[] = [];
  for (const [id, w] of [...want].slice(0, 120)) {
    try {
      const r = await fetch(`https://api.frankfurter.dev/v2/rate/${w.from}/${base}?date=${isoDay(w.at)}`); if (!r.ok) continue;
      const rate = Number((await r.json())?.rate); if (rate > 0 && Number.isFinite(rate)) out.push({ id, rate });
    } catch { break; }
  }
  return out;
}
export const AI_URL = (process.env.EXPO_PUBLIC_AI_URL ?? '').replace(/\/$/, '');
async function post<T>(path: string, body: unknown): Promise<T> {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 25000);
  try { const r = await fetch(AI_URL + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: c.signal }); if (!r.ok) throw new Error('AI help is not available right now.'); return await r.json() as T; } finally { clearTimeout(t); }
}
/** Called only when the user has agreed. Long numbers are removed first. */
export const aiHint = (m: RawMessage) => post<Hint>('/extract', { text: redactNumbers(m.body).slice(0, 1500) });
/** Sends the question and computed totals, never messages or single entries. */
export const aiAsk = (question: string, facts: unknown) => post<{ text: string }>('/ask', { question: question.slice(0, 400), facts });
