import type { Account, Bill, Evidence, Extracted, Kind, RawMessage, State, Statement, Transaction } from './types';
import { parse } from './parsers/parse';
import { categorise } from './categories';
import { hash, merchantKey, newId } from './text';
import { convert } from './fx';

const MIN = 6e4, HOUR = 36e5, DAY = 864e5;
export const emptyState = (): State => ({ transactions: [], accounts: [], categories: [], rules: [], budgets: [], goals: [], bills: [], alerts: [], fx: [], seen: [] });
export const messageKey = (m: RawMessage) => hash([m.source, m.sender.toLowerCase(), m.receivedAt, m.subject ?? '', m.body].join('\u0001'));

export function similar(a: string, b: string): boolean {
  const x = merchantKey(a), y = merchantKey(b);
  if (!x || !y || x === 'unknown' || y === 'unknown') return true;
  if (x.includes(y) || y.includes(x)) return true;
  const A = new Set(x.split(' ')), hit = y.split(' ').filter(w => w.length > 2 && A.has(w)).length;
  return hit > 0;
}
/**
 * Is this the same payment we already have from another channel?
 * One channel reports a payment once, so two alerts from the same channel are two payments,
 * unless they carry the same bank reference.
 */
export function findDuplicate(x: Extracted, source: Evidence['source'], accountId: string | null, list: Transaction[], accounts: Account[]): Transaction | undefined {
  let best: Transaction | undefined, gap = Infinity;
  for (const t of list) {
    if (t.amountMinor !== x.amountMinor || t.currency !== x.currency || t.direction !== x.direction) continue;
    const dt = Math.abs(t.at - x.at), sameRef = !!x.ref && x.ref === t.ref;
    if (sameRef && dt < 10 * DAY) return t;
    if (t.evidence.some(e => e.source === source)) continue;
    if (x.ref && t.ref && !(source === 'email') && !t.evidence.some(e => e.source === 'email')) continue;
    const slack = source === 'manual' || t.evidence.some(e => e.source === 'manual') ? 36 * HOUR
      : !x.hasTime || !t.hasTime ? 36 * HOUR
      : source === 'email' || t.evidence.some(e => e.source === 'email') ? 12 * HOUR : 15 * MIN;
    if (dt > slack || !similar(t.merchant, x.merchant)) continue;
    if (accountId && t.accountId && accountId !== t.accountId) {
      const a = accounts.find(z => z.id === accountId), b = accounts.find(z => z.id === t.accountId);
      if (a?.last4 && b?.last4) continue;
    }
    if (dt < gap) { gap = dt; best = t; }
  }
  return best;
}

function accountFor(s: State, x: { bank: string; last4?: string; accountType?: Account['type']; currency: string }, sample: boolean): Account | null {
  if (!x.bank || (!x.last4 && x.accountType !== 'wallet' && x.accountType !== 'instalment')) return null;
  let a = s.accounts.find(z => z.bank === x.bank && z.last4 === (x.last4 ?? null));
  if (!a) {
    const type = x.accountType ?? 'bank', label = { bank: 'account', credit: 'credit card', debit: 'debit card', wallet: '', cash: 'cash', instalment: '' }[type];
    a = { id: newId(), name: `${x.bank} ${label}`.trim(), bank: x.bank, type, last4: x.last4 ?? null, currency: x.currency, balanceMinor: null, balanceAt: null, limitMinor: null, outstandingMinor: null, minDueMinor: null, statementDay: null, dueAt: null, sample };
    s.accounts.push(a);
  }
  return a;
}

/** Both legs of a move between the user's own accounts, a repaid card, or a refund and its purchase. */
export function link(s: State, t: Transaction) {
  const other = (f: (z: Transaction) => boolean) => s.transactions.filter(z => z.id !== t.id && !z.linkedId && z.currency === t.currency && f(z)).sort((a, b) => Math.abs(a.at - t.at) - Math.abs(b.at - t.at))[0];
  if (t.linkedId) return;
  if (t.kind === 'refund') {
    const p = s.transactions.filter(z => z.direction === 'out' && z.currency === t.currency && ['expense', 'instalment'].includes(z.kind) && z.amountMinor >= t.amountMinor && z.at <= t.at + DAY && t.at - z.at < 120 * DAY && merchantKey(t.merchant) !== 'unknown' && similar(z.merchant, t.merchant)
      && !s.transactions.some(r => r.kind === 'refund' && r.linkedId === z.id && r.id !== t.id && r.amountMinor + t.amountMinor > z.amountMinor))
      .sort((a, b) => Number(b.amountMinor === t.amountMinor) - Number(a.amountMinor === t.amountMinor) || b.at - a.at)[0];
    if (p) { t.linkedId = p.id; t.category = p.category; if (t.review === 'refund') t.review = null; }
    return;
  }
  const own = (z: Transaction) => !!z.accountId && !!t.accountId && z.accountId !== t.accountId;
  const movable = (z: Transaction) => ['transfer', 'income', 'card_payment'].includes(z.kind);
  if (!movable(t)) return;
  const p = other(z => z.direction !== t.direction && movable(z) && z.amountMinor === t.amountMinor && Math.abs(z.at - t.at) < 3 * DAY && own(z) && (z.kind !== 'income' || t.kind !== 'income'));
  if (!p) return;
  const card = [t, p].some(z => z.kind === 'card_payment' || s.accounts.find(a => a.id === z.accountId)?.type === 'credit' && z.direction === 'in');
  for (const [a, b] of [[t, p], [p, t]] as const) { a.linkedId = b.id; a.kind = card ? 'card_payment' : 'transfer'; a.category = 'other'; a.review = null; }
}

function applyStatement(s: State, d: Statement, sample: boolean, at: number): Bill | null {
  const card = d.bank !== 'Tabby' && d.bank !== 'Tamara';
  const a = accountFor(s, { bank: d.bank, last4: d.last4, accountType: card ? 'credit' : 'instalment', currency: d.currency }, sample);
  if (a && (!a.balanceAt || at >= a.balanceAt || a.type !== 'bank')) {
    if (a.type === 'bank') a.type = 'credit';
    a.outstandingMinor = d.outstandingMinor; a.minDueMinor = d.minDueMinor ?? null; a.dueAt = d.dueAt ?? null; a.statementDay = new Date(at).getDate();
  }
  if (!d.dueAt) return null;
  const name = a?.name ?? d.bank, same = s.bills.find(b => b.name === name && Math.abs(b.dueAt - d.dueAt!) < 3 * DAY);
  if (same) { same.amountMinor = d.outstandingMinor; return same; }
  const b: Bill = { id: newId(), name, amountMinor: d.outstandingMinor, currency: d.currency, dueAt: d.dueAt, every: 'once', category: card ? 'card' : 'shopping', paid: false, sample };
  s.bills.push(b); return b;
}

export interface IngestReport { added: number; merged: number; statements: number; ignored: number; review: number; skipped: number }
export const REVIEW_BELOW = 0.7;

/** What an optional AI step may suggest. It can never supply an amount, and is checked against the message. */
export interface Hint { merchant?: string; kind?: Kind }
const KINDS: Kind[] = ['expense', 'income', 'salary', 'refund', 'transfer', 'card_payment', 'atm', 'instalment'];
export function applyHint(x: Extracted, m: RawMessage, h?: Hint): Extracted {
  if (!h) return x;
  const merchant = typeof h.merchant === 'string' && h.merchant.length > 1 && h.merchant.length <= 48 && m.body.toLowerCase().includes(h.merchant.toLowerCase()) ? h.merchant : undefined;
  const kind = h.kind && KINDS.includes(h.kind) && (['income', 'salary', 'refund'].includes(h.kind) ? 'in' : 'out') === x.direction ? h.kind : undefined;
  return { ...x, merchant: merchant ?? x.merchant, kind: kind ?? x.kind, confidence: merchant || kind ? Math.max(x.confidence, 0.72) : x.confidence };
}

/** Runs messages through parse, account matching, de-duplication, categories and linking. Mutates `s`. Message text is not kept. */
export function ingest(s: State, messages: RawMessage[], base: string, sample = false, hints?: Map<string, Hint>): IngestReport {
  const r: IngestReport = { added: 0, merged: 0, statements: 0, ignored: 0, review: 0, skipped: 0 };
  const seen = new Set(s.seen.map(x => x.id));
  for (const m of [...messages].sort((a, b) => a.receivedAt - b.receivedAt)) {
    const key = messageKey(m);
    if (seen.has(key)) { r.skipped++; continue; }
    // The same SMS or re-posted notification can arrive twice with slightly different times.
    const same = 'b' + hash([m.source, m.sender.toLowerCase(), m.body].join('\u0001')), before = s.seen.find(x => x.id === same);
    seen.add(key); s.seen.push({ id: key, at: m.receivedAt });
    if (before) { const near = Math.abs(before.at - m.receivedAt) < 5 * MIN; before.at = m.receivedAt; if (near && m.source !== 'email') { r.skipped++; continue; } } else s.seen.push({ id: same, at: m.receivedAt });
    const p = parse(m);
    if (p.type === 'ignored') { r.ignored++; continue; }
    if (p.type === 'statement') { applyStatement(s, p.data, sample, m.receivedAt); r.statements++; continue; }
    const x = applyHint(p.data, m, hints?.get(key)), acc = accountFor(s, { ...x, currency: x.balanceCurrency ?? x.currency }, sample), ev: Evidence = { source: m.source, key, at: m.receivedAt };
    if (acc) {
      if (x.accountType === 'credit' && acc.type === 'bank') { acc.type = 'credit'; acc.name = acc.name.replace(/account$/, 'credit card'); }
      if (!acc.balanceAt || m.receivedAt >= acc.balanceAt) {
        if (x.balanceMinor != null) { acc.balanceMinor = x.balanceMinor; acc.balanceAt = m.receivedAt; }
        if (x.limitMinor != null) { acc.balanceMinor = x.limitMinor; acc.balanceAt = m.receivedAt; }
      }
    }
    const dup = findDuplicate(x, m.source, acc?.id ?? null, s.transactions, s.accounts);
    if (dup) {
      dup.evidence.push(ev); dup.accountId ??= acc?.id ?? null; dup.ref ??= x.ref ?? null;
      if (!dup.edited) {
        const better = merchantKey(dup.merchant) === 'unknown' || (m.source === 'email' && dup.category === 'other' && x.merchant !== 'Unknown');
        if (better) { dup.merchant = x.merchant; dup.category = categorise(x.merchant, dup.kind, s.rules).category; }
        if (!dup.hasTime && x.hasTime) { dup.at = x.at; dup.hasTime = true; }
        dup.confidence = Math.min(0.99, Math.max(dup.confidence, x.confidence) + 0.1);
        if (dup.confidence >= REVIEW_BELOW && dup.category !== 'other') dup.review = null;
      }
      r.merged++; continue;
    }
    const g = categorise(x.merchant, x.kind, s.rules), fx = convert(x.amountMinor, x.currency, base, x.at, s.fx);
    const t: Transaction = {
      id: newId(), kind: x.kind, direction: x.direction, amountMinor: x.amountMinor, currency: x.currency, baseMinor: fx?.minor ?? null, rate: fx?.rate ?? null,
      merchant: x.merchant, category: g.category, accountId: acc?.id ?? null, at: x.at, hasTime: x.hasTime, ref: x.ref ?? null, confidence: Math.min(x.confidence, Math.max(g.confidence, 0.5)),
      review: x.confidence < REVIEW_BELOW ? 'details' : x.kind === 'expense' && g.confidence < 0.5 ? 'category' : x.kind === 'refund' ? 'refund' : null,
      linkedId: null, evidence: [ev], note: x.country ? 'To ' + x.country : '', edited: false, sample,
    };
    s.transactions.push(t); link(s, t); r.added++;
    if (t.kind === 'instalment' && acc) for (const b of s.bills) if (!b.paid && b.name === acc.name && b.amountMinor === t.amountMinor && Math.abs(b.dueAt - t.at) < 10 * DAY) { b.paid = true; break; }
    if (t.kind === 'card_payment') for (const b of s.bills) if (!b.paid && b.category === 'card' && b.amountMinor === t.amountMinor && b.currency === t.currency && t.at <= b.dueAt + 10 * DAY) b.paid = true;
  }
  r.review = s.transactions.filter(t => t.review).length;
  return r;
}

/** The user changed a category: remember it for this merchant and apply it to untouched entries. */
export function learn(s: State, t: Transaction, category: string): number {
  t.category = category; t.review = null; t.edited = true;
  const match = merchantKey(t.merchant);
  if (!match || match === 'unknown') return 0;
  const r = s.rules.find(x => x.match === match);
  if (r) r.category = category; else s.rules.push({ id: newId(), match, category, learned: true });
  let n = 0;
  for (const z of s.transactions) if (z.id !== t.id && !z.edited && merchantKey(z.merchant) === match && z.kind === t.kind) { z.category = category; if (z.review === 'category') z.review = null; n++; }
  return n;
}
