import type { State, Transaction } from './types';
import { byCategory, byMerchant, flow, forecast, previous, range, recurring, spent, summary, SUBSCRIPTION_CATS, within, type Options, type Range } from './analytics';
import { format } from './money';
import { merchantKey } from './text';

export interface Answer { text: string; rows?: { label: string; value: string; id?: string }[]; basis: string; understood: boolean }
export const STARTERS = ['How much did I spend this month?', 'Where am I spending the most money?', 'Why are my expenses higher than last month?', 'What subscriptions am I paying for?', 'How much money did I transfer to India?', 'How much can I save this month?', 'Which credit card am I using the most?', 'How much did I spend on food delivery?'];
const MON = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DELIVERY = /talabat|deliveroo|noon food|zomato|swiggy|careem food|eatsure/i;

function when(q: string, now: number): { r: Range; name: string } {
  const p = (k: 'day' | 'week' | 'month' | 'year', s: number, name: string) => ({ r: range(k, now, s), name });
  if (/\btoday\b/.test(q)) return p('day', 0, 'today');
  if (/\byesterday\b/.test(q)) return p('day', -1, 'yesterday');
  if (/\blast week\b/.test(q)) return p('week', -1, 'last week');
  if (/\bthis week\b/.test(q)) return p('week', 0, 'this week');
  if (/\blast year\b/.test(q)) return p('year', -1, 'last year');
  if (/\bthis year\b/.test(q)) return p('year', 0, 'this year');
  const d = q.match(/\b(?:last|past) (\d{1,3}) days\b/);
  if (d) return { r: { kind: 'custom', from: range('day', now, 1 - +d[1]).from, to: range('day', now, 1).from }, name: `in the last ${d[1]} days` };
  const m = MON.findIndex(x => new RegExp(`\\b(in|during|for|of) (${x}|${x.slice(0, 3)})\\b`).test(q));
  if (m >= 0) { const n = new Date(now), s = m - n.getMonth(); return p('month', s > 0 ? s - 12 : s, 'in ' + MON[m][0].toUpperCase() + MON[m].slice(1)); }
  if (/\blast month\b/.test(q) && !/\bthan last month\b/.test(q)) return p('month', -1, 'last month');
  return p('month', 0, 'this month');
}

/** Answers only from stored entries. Every figure is computed here; nothing is generated. */
export function ask(question: string, s: State, base: string, now: number, o: Options): Answer {
  const q = question.toLowerCase().replace(/[?!.,]/g, ' ').replace(/\s+/g, ' ').trim(), $ = (n: number) => format(Math.round(n), base);
  const all = s.transactions, { r, name } = when(q, now), l = all.filter(within(r)), cat = (id: string) => s.categories.find(c => c.id === id)?.name ?? 'Other';
  const sm = summary(l, o), basis = (x: Transaction[]) => `From ${x.length} ${x.length === 1 ? 'entry' : 'entries'}${x.some(t => t.baseMinor == null) ? ', leaving out some without an exchange rate' : ''}.`;
  const ok = (text: string, x: Transaction[], rows?: Answer['rows']): Answer => ({ text, rows, basis: basis(x), understood: true });
  if (!all.length) return { text: 'There are no entries yet, so I can’t answer that. Connect a source or add an entry first.', basis: 'No data.', understood: true };

  if (/\b(subscriptions?|recurring|regular payments?)\b/.test(q)) {
    const x = recurring(all, now).filter(z => z.active && (/recurring|regular/.test(q) || SUBSCRIPTION_CATS.includes(z.category) && !['rent', 'loan'].includes(z.category)));
    if (!x.length) return { text: 'I found no subscriptions. I need at least three similar monthly payments to spot one.', basis: basis(all), understood: true };
    const m = x.reduce((a, z) => a + z.baseMinor * (z.every === 'week' ? 52 / 12 : z.every === 'year' ? 1 / 12 : 1), 0);
    return ok(`You have ${x.length} active regular payment${x.length > 1 ? 's' : ''}, about ${$(m)} a month.`, all, x.map(z => ({ label: z.merchant, value: format(z.amountMinor, z.currency) + ' / ' + z.every })));
  }
  if (/\b(transfer\w*|sent|send|remit\w*)\b/.test(q)) {
    const india = /\bindia\b/.test(q), x = l.filter(t => t.direction === 'out' && (india || /abroad|international|overseas/.test(q) ? t.category === 'remit' && (!india || /india|inr|hdfc|icici|sbi|axis|kotak/i.test(t.merchant + ' ' + t.note) || t.currency === 'INR') : t.kind === 'transfer' && !t.linkedId));
    const un = india ? l.filter(t => t.category === 'remit' && !x.includes(t)) : [], tot = x.reduce((a, t) => a + (t.baseMinor ?? 0), 0);
    return ok(`${x.length ? `You sent ${$(tot)}${india ? ' to India' : ''} ${name}.` : `I found no transfers${india ? ' to India' : ''} ${name}.`}${un.length ? ` Another ${$(un.reduce((a, t) => a + (t.baseMinor ?? 0), 0))} went abroad, but the messages don’t say to which country.` : ''}`, x, x.map(t => ({ label: t.merchant, value: format(t.amountMinor, t.currency), id: t.id })));
  }
  if (/\b(which|what) (credit )?card\b/.test(q)) {
    const m = s.accounts.filter(a => a.type === 'credit' || (!/credit/.test(q) && a.type === 'debit')).map(a => { const x = l.filter(t => t.accountId === a.id && flow(t, o) === 'expense'); return { a, n: x.length, v: x.reduce((p, t) => p + (t.baseMinor ?? 0), 0) }; }).filter(x => x.n).sort((a, b) => b.v - a.v);
    if (!m.length) return ok(`I found no card purchases ${name}.`, []);
    return ok(`${m[0].a.name}${m[0].a.last4 ? ' ending ' + m[0].a.last4 : ''} is your most used, with ${$(m[0].v)} over ${m[0].n} purchases ${name}.`, l, m.map(x => ({ label: `${x.a.name} ${x.a.last4 ?? ''}`.trim(), value: $(x.v) })));
  }
  if (/\b(can|could|able to|should) i? ?(i )?save\b|\bhow much .*save\b/.test(q)) {
    const f = forecast(all, now, o);
    if (!f) return { text: `So far this month you have ${$(sm.income)} in and ${$(sm.expense)} out. I need two full months of history to estimate the rest.`, basis: basis(l), understood: true };
    const left = sm.income - f.expected;
    return ok(left > 0 ? `About ${$(left)}, if the rest of the month looks like your recent ones.` : `At your usual pace you would spend ${$(-left)} more than has come in so far this month.`, l, [{ label: 'Income so far', value: $(sm.income) }, { label: 'Spent so far', value: $(f.spentSoFar) }, { label: 'Likely by month end', value: $(f.expected) }]);
  }
  if (/\b(why|compare|higher|lower|more than|less than|increase|difference|changed?)\b/.test(q)) {
    const pr = previous(r), cut = Math.min(pr.to, pr.from + (Math.min(now, r.to) - r.from)), p = all.filter(t => t.at >= pr.from && t.at < cut), a = new Map(byCategory(l, o).map(x => [x.key, x.total])), b = new Map(byCategory(p, o).map(x => [x.key, x.total]));
    if (!p.length) return ok('I have nothing from the period before to compare with.', l);
    const diff = sm.expense - summary(p, o).expense, ch = [...new Set([...a.keys(), ...b.keys()])].map(k => ({ k, d: (a.get(k) ?? 0) - (b.get(k) ?? 0) })).filter(x => x.d).sort((x, y) => diff >= 0 ? y.d - x.d : x.d - y.d);
    const top = ch.slice(0, 4).filter(x => Math.sign(x.d) === Math.sign(diff || 1));
    const ref = r.kind === 'month' ? 'the same days of the month before' : 'the same stretch before';
    return ok(`${diff === 0 ? 'Your spending matches' : `You’ve spent ${$(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than in`} ${ref}.${top[0] ? ` The biggest change is ${cat(top[0].k)}.` : ''}`, [...l, ...p], top.map(x => ({ label: cat(x.k), value: format(x.d, base, { plus: true }) })));
  }
  if (/\b(where|most|top|biggest|largest|breakdown|categor\w+)\b/.test(q)) {
    const c = byCategory(l, o); if (!c.length) return ok(`There is no spending ${name}.`, l);
    const m = byMerchant(l, o)[0];
    return ok(`${cat(c[0].key)} is the largest at ${$(c[0].total)}, ${Math.round(c[0].total / Math.max(1, sm.expense) * 100)}% of your spending ${name}. The single biggest payee is ${m.key}, at ${$(m.total)}.`, l, c.slice(0, 5).map(x => ({ label: cat(x.key), value: $(x.total) })));
  }
  const list = (x: Transaction[], what: string) => { const v = x.reduce((a, t) => a + spent(t, o), 0); return ok(x.length ? `You spent ${$(v)} ${what} ${name}, over ${x.length} ${x.length === 1 ? 'payment' : 'payments'}.` : `I found no spending ${what} ${name}.`, x, byMerchant(x, o).slice(0, 6).map(z => ({ label: z.key, value: $(z.total) }))); };
  if (/\bfood delivery|takeaway|take away\b/.test(q)) return list(l.filter(t => DELIVERY.test(t.merchant)), 'on food delivery');
  const alias: Record<string, string> = { food: 'food', dining: 'food', restaurants: 'food', transportation: 'transport', taxi: 'transport', bills: 'utilities', medical: 'health', loans: 'loan', petrol: 'fuel' };
  const c = s.categories.find(x => x.id !== 'income' && x.id !== 'other' && (' ' + q + ' ').includes(' ' + x.name.toLowerCase() + ' ')) ?? s.categories.find(x => x.id === Object.entries(alias).find(([w]) => new RegExp(`\\b${w}\\b`).test(q))?.[1]);
  if (c) return list(l.filter(t => t.category === c.id && spent(t, o)), 'on ' + c.name.toLowerCase());
  const mer = [...new Set(all.map(t => t.merchant))].find(x => { const k = merchantKey(x); return k.length > 2 && k !== 'unknown' && (' ' + merchantKey(q) + ' ').includes(' ' + k.split(' ')[0] + ' ') && k.split(' ')[0].length > 3; });
  if (mer) return list(l.filter(t => merchantKey(t.merchant).split(' ')[0] === merchantKey(mer).split(' ')[0] && spent(t, o)), 'at ' + mer);
  if (/\b(income|earn\w*|salary|receive\w*|came in)\b/.test(q)) return ok(`${$(sm.income)} came in ${name}.`, l.filter(t => flow(t, o) === 'income'));
  if (/\b(balance|how much (money )?do i have)\b/.test(q)) {
    const a = s.accounts.filter(x => x.type !== 'credit' && x.balanceMinor != null);
    return ok(a.length ? 'These are the last balances your bank messages mentioned. They may have changed since.' : 'None of your messages mention a balance.', [], a.map(x => ({ label: `${x.name} ${x.last4 ?? ''}`.trim(), value: format(x.balanceMinor!, x.currency) })));
  }
  if (/\b(spen[dt]\w*|expenses?|cost|paid|pay)\b/.test(q) && !/\b(on|at) (?!my)[a-z]/.test(q.replace(/\bon (average|track)\b/, ''))) return ok(`You’ve spent ${$(sm.expense)} ${name}, with ${$(sm.income)} coming in.`, l, byCategory(l, o).slice(0, 5).map(x => ({ label: cat(x.key), value: $(x.total) })));
  return { text: 'I can’t answer that from your entries. Try asking about spending, a category or shop, transfers, subscriptions, cards or savings.', basis: '', understood: false };
}
