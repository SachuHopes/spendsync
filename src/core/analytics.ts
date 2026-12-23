import type { Account, Bill, Budget, State, Transaction } from './types';
import { merchantKey } from './text';

export type RangeKind = 'day' | 'week' | 'month' | 'year' | 'custom';
export interface Range { kind: RangeKind; from: number; to: number }
const D = (y: number, m: number, d: number) => new Date(y, m, d).getTime();
export const DAY = 864e5;
export const startOfDay = (t: number) => { const d = new Date(t); return D(d.getFullYear(), d.getMonth(), d.getDate()); };
/** Weeks start on Monday, as in the UAE and India. `to` is exclusive. */
export function range(kind: RangeKind, at: number, shift = 0): Range {
  const d = new Date(at), y = d.getFullYear(), m = d.getMonth(), n = d.getDate(), w = (d.getDay() + 6) % 7;
  if (kind === 'day') return { kind, from: D(y, m, n + shift), to: D(y, m, n + shift + 1) };
  if (kind === 'week') return { kind, from: D(y, m, n - w + shift * 7), to: D(y, m, n - w + shift * 7 + 7) };
  if (kind === 'year') return { kind, from: D(y + shift, 0, 1), to: D(y + shift + 1, 0, 1) };
  return { kind: 'month', from: D(y, m + shift, 1), to: D(y, m + shift + 1, 1) };
}
export function previous(r: Range): Range {
  if (r.kind === 'custom') return { kind: 'custom', from: r.from - (r.to - r.from), to: r.from };
  return range(r.kind, r.from, -1);
}
export const within = (r: Range) => (t: { at: number }) => t.at >= r.from && t.at < r.to;

export interface Options { atmIsSpending: boolean }
const OPT: Options = { atmIsSpending: true };
/**
 * How each entry counts. Card repayments and moves between own accounts never count as spending.
 * An outgoing transfer counts only once it has a real category, such as family or international transfer.
 */
export function flow(t: Transaction, o = OPT): 'income' | 'expense' | 'refund' | 'transfer' | 'liability' {
  switch (t.kind) {
    case 'income': case 'salary': return 'income';
    case 'refund': return 'refund';
    case 'expense': case 'instalment': return 'expense';
    case 'atm': return o.atmIsSpending ? 'expense' : 'transfer';
    case 'card_payment': return 'liability';
    case 'transfer': return !t.linkedId && t.direction === 'out' && t.category !== 'other' ? 'expense' : 'transfer';
  }
}
export interface Summary { income: number; expense: number; net: number; transfers: number; repaid: number; count: number; unconverted: number }
export function summary(list: Transaction[], o = OPT): Summary {
  const s: Summary = { income: 0, expense: 0, net: 0, transfers: 0, repaid: 0, count: list.length, unconverted: 0 };
  for (const t of list) {
    if (t.baseMinor == null) { s.unconverted++; continue; }
    const f = flow(t, o);
    if (f === 'income') s.income += t.baseMinor; else if (f === 'expense') s.expense += t.baseMinor; else if (f === 'refund') s.expense -= t.baseMinor;
    else if (f === 'transfer') { if (t.direction === 'out') s.transfers += t.baseMinor; } else if (t.direction === 'out' || !t.linkedId) s.repaid += t.baseMinor;
  }
  s.net = s.income - s.expense; return s;
}
/** Signed spending: refunds are negative. */
export const spent = (t: Transaction, o = OPT) => { const f = flow(t, o); return t.baseMinor == null ? 0 : f === 'expense' ? t.baseMinor : f === 'refund' ? -t.baseMinor : 0; };
export function by(list: Transaction[], key: (t: Transaction) => string | null, o = OPT) {
  const m = new Map<string, { key: string; total: number; count: number }>();
  for (const t of list) {
    const v = spent(t, o), k = key(t); if (!v || k == null) continue;
    const e = m.get(k) ?? { key: k, total: 0, count: 0 }; e.total += v; e.count++; m.set(k, e);
  }
  return [...m.values()].filter(x => x.total > 0).sort((a, b) => b.total - a.total);
}
export const byCategory = (l: Transaction[], o = OPT) => by(l, t => t.category, o);
export const byMerchant = (l: Transaction[], o = OPT) => by(l, t => t.merchant, o);

export interface Point { from: number; to: number; label: string; income: number; expense: number }
/** Bars for the chosen range: hours are not useful, so a day shows its week. */
export function series(all: Transaction[], r: Range, o = OPT): Point[] {
  const out: Point[] = [], d = new Date(r.from), y = d.getFullYear(), m = d.getMonth();
  const add = (from: number, to: number, label: string) => { const s = summary(all.filter(within({ kind: 'custom', from, to })), o); out.push({ from, to, label, income: s.income, expense: Math.max(0, s.expense) }); };
  if (r.kind === 'year') for (let i = 0; i < 12; i++) add(D(y, i, 1), D(y, i + 1, 1), 'JFMAMJJASOND'[i]);
  else {
    const q = r.kind === 'day' ? range('week', r.from) : r, days = Math.round((q.to - q.from) / DAY), s0 = new Date(q.from), step = days <= 31 ? 1 : Math.ceil(days / 12);
    for (let i = 0; i < days; i += step) {
      const a = D(s0.getFullYear(), s0.getMonth(), s0.getDate() + i), b = Math.min(q.to, D(s0.getFullYear(), s0.getMonth(), s0.getDate() + i + step));
      add(a, b, days <= 7 ? 'SMTWTFS'[new Date(a).getDay()] : String(new Date(a).getDate()));
    }
  }
  void m; return out;
}
export const months = (all: Transaction[], now: number, n: number, o = OPT): Point[] => [...Array(n)].map((_, i) => {
  const r = range('month', now, i - n + 1), s = summary(all.filter(within(r)), o);
  return { from: r.from, to: r.to, label: new Date(r.from).toLocaleDateString('en-GB', { month: 'short' }), income: s.income, expense: s.expense };
});

export interface Recurring { merchant: string; category: string; every: 'week' | 'month' | 'year'; amountMinor: number; currency: string; baseMinor: number; lastAt: number; nextAt: number; times: number; active: boolean }
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
/** Same merchant, steady gap, steady amount. Needs three payments (two for yearly). */
export function recurring(all: Transaction[], now: number): Recurring[] {
  const g = new Map<string, Transaction[]>();
  for (const t of all) if (t.direction === 'out' && ['expense', 'instalment', 'transfer'].includes(t.kind) && !t.linkedId && t.at <= now) {
    const k = merchantKey(t.merchant); if (k && k !== 'unknown') g.set(k + t.currency, [...(g.get(k + t.currency) ?? []), t]);
  }
  const out: Recurring[] = [];
  for (const l of g.values()) {
    l.sort((a, b) => a.at - b.at); if (l.length < 2) continue;
    const gaps = l.slice(1).map((t, i) => (t.at - l[i].at) / DAY), gap = median(gaps), amt = median(l.map(t => t.amountMinor));
    const every = gap >= 26 && gap <= 33 ? 'month' : gap >= 6 && gap <= 8 ? 'week' : gap >= 355 && gap <= 375 ? 'year' : null;
    if (!every || (every !== 'year' && l.length < 3)) continue;
    const tol = every === 'week' ? 2 : 5, steady = gaps.filter(x => Math.abs(x - gap) <= tol).length / gaps.length;
    const same = l.filter(t => Math.abs(t.amountMinor - amt) <= amt * 0.25).length / l.length, last = l[l.length - 1];
    if (steady < 0.7 || same < 0.7) continue;
    const d = new Date(last.at), nextAt = every === 'week' ? last.at + 7 * DAY : every === 'year' ? D(d.getFullYear() + 1, d.getMonth(), d.getDate()) : D(d.getFullYear(), d.getMonth() + 1, Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate()));
    out.push({ merchant: last.merchant, category: last.category, every, amountMinor: last.amountMinor, currency: last.currency, baseMinor: last.baseMinor ?? 0, lastAt: last.at, nextAt, times: l.length, active: now - last.at < gap * DAY * 1.6 });
  }
  return out.sort((a, b) => b.baseMinor - a.baseMinor);
}
export const SUBSCRIPTION_CATS = ['subscriptions', 'utilities', 'insurance', 'loan', 'rent', 'education'];
export interface Due { id: string; name: string; amountMinor: number; currency: string; dueAt: number; category: string; bill?: Bill; estimated: boolean }
export function upcoming(s: State, now: number, days = 35): Due[] {
  const end = now + days * DAY, today = startOfDay(now);
  const a: Due[] = s.bills.filter(b => !b.paid && b.dueAt >= today - 30 * DAY && b.dueAt <= end).map(b => ({ id: b.id, name: b.name, amountMinor: b.amountMinor, currency: b.currency, dueAt: b.dueAt, category: b.category, bill: b, estimated: false }));
  const r: Due[] = recurring(s.transactions, now).filter(x => x.active && SUBSCRIPTION_CATS.includes(x.category) && x.nextAt >= today && x.nextAt <= end && !a.some(b => merchantKey(b.name) === merchantKey(x.merchant)))
    .map(x => ({ id: 'r:' + x.merchant, name: x.merchant, amountMinor: x.amountMinor, currency: x.currency, dueAt: x.nextAt, category: x.category, estimated: true }));
  return [...a, ...r].sort((x, y) => x.dueAt - y.dueAt);
}

export interface Forecast { spentSoFar: number; expected: number; low: number; high: number; basis: number }
/** Spent so far, plus what the last months spent after this day. Null with under two full months of history. */
export function forecast(all: Transaction[], now: number, o = OPT): Forecast | null {
  const cur = range('month', now), day = new Date(now).getDate(), so = summary(all.filter(t => t.at >= cur.from && t.at <= now), o).expense, rest: number[] = [];
  for (let i = 1; i <= 3; i++) {
    const r = range('month', now, -i), l = all.filter(within(r)); if (l.length < 5) continue;
    const cut = D(new Date(r.from).getFullYear(), new Date(r.from).getMonth(), day + 1);
    rest.push(Math.max(0, summary(l.filter(t => t.at >= cut), o).expense));
  }
  if (rest.length < 2) return null;
  return { spentSoFar: so, expected: so + Math.round(rest.reduce((a, b) => a + b, 0) / rest.length), low: so + Math.min(...rest), high: so + Math.max(...rest), basis: rest.length };
}
export function budgetUse(b: Budget, all: Transaction[], now: number, o = OPT) {
  const r = range('month', now), l = all.filter(within(r)).filter(t => !b.category || t.category === b.category), used = Math.max(0, l.reduce((a, t) => a + spent(t, o), 0));
  return { used, left: b.limitMinor - used, ratio: b.limitMinor ? used / b.limitMinor : 0 };
}
export function cardUse(a: Account): number | null {
  if (a.type !== 'credit' || !a.limitMinor) return null;
  // For a card, balanceMinor holds the available limit from the latest message.
  const used = a.balanceMinor != null ? a.limitMinor - a.balanceMinor : a.outstandingMinor;
  return used == null ? null : Math.max(0, Math.min(1, used / a.limitMinor));
}
