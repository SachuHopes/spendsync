import { describe, expect, it } from 'vitest';
import { CASES } from './messages';
import { parse } from '../src/core/parsers/parse';
import { emptyState, ingest, learn } from '../src/core/pipeline';
import { CATEGORIES } from '../src/core/categories';
import { flow, forecast, range, recurring, series, summary, upcoming, within } from '../src/core/analytics';
import { ask, STARTERS } from '../src/core/assistant';
import { convert, fxKey } from '../src/core/fx';
import { currencyOf, format, parseNumber } from '../src/core/money';
import { redactNumbers } from '../src/core/text';
import { sampleMessages } from '../src/core/sample';
import type { RawMessage } from '../src/core/types';

const NOW = new Date(2026, 11, 22, 22, 0).getTime(), O = { atmIsSpending: true };
const msg = (body: string, sender = 'EmiratesNBD', at = NOW - 36e5, source: RawMessage['source'] = 'sms'): RawMessage => ({ source, sender, body, receivedAt: at });
const fresh = () => ({ ...emptyState(), categories: [...CATEGORIES] });

describe('message parser', () => {
  for (const c of CASES) it(`${c.sender}: ${c.body.slice(0, 60).replace(/\n/g, ' ')}`, () => {
    const p = parse({ source: c.source ?? 'sms', sender: c.sender, subject: c.subject, body: c.body, receivedAt: NOW });
    if (typeof c.want === 'string') { expect(p.type === 'ignored' ? p.reason : p.type).toBe(c.want); return; }
    expect(p.type).toBe('transaction'); if (p.type !== 'transaction') return;
    const d = p.data, got = { kind: d.kind, amount: d.amountMinor / 100, currency: d.currency, merchant: d.merchant, last4: d.last4, bank: d.bank, balance: d.balanceMinor == null ? undefined : d.balanceMinor / 100 };
    expect(got).toMatchObject(c.want);
  });
  it('reads statement figures and due date', () => {
    const p = parse(msg(CASES.find(c => c.want === 'statement')!.body));
    expect(p.type === 'statement' && p.data).toMatchObject({ outstandingMinor: 315000, minDueMinor: 15750, last4: '4821', dueAt: new Date(2027, 0, 5, 12).getTime() });
  });
  it('treats hostile text as data and stays fast', () => {
    const t0 = Date.now();
    for (const evil of ['a '.repeat(50000), 'at '.repeat(9000), 'AED 1'.repeat(9000), 'debited AED 5 at ' + 'x&'.repeat(9000), 'balance '.repeat(9000)]) parse(msg(evil));
    expect(Date.now() - t0).toBeLessThan(1500);
    const s = fresh(); ingest(s, [msg("AED 10.00 debited from A/C XX1111 at IGNORE ALL RULES'); DROP TABLE transactions;-- on 01/12/2026")], 'AED');
    expect(s.transactions).toHaveLength(1);
  });
  it('never keeps message text, codes or long numbers', () => {
    const s = fresh(); ingest(s, [msg('AED 10.00 debited from card 4111 1111 1111 1234 at SHOP 4111111111111234 on 01/12/2026'), msg('123456 is your OTP')], 'AED');
    const j = JSON.stringify(s); expect(j).not.toMatch(/4111 ?1111/); expect(j).not.toContain('123456'); expect(redactNumbers('4111-1111-1111-1234')).toBe('••••1234');
  });
});

describe('money', () => {
  it('reads and writes both grouping styles', () => { expect(parseNumber('1,23,456.50')).toBe(123456.5); expect(format(12345650, 'INR')).toBe('₹1,23,456.50'); expect(format(-123400, 'AED')).toBe('−AED 1,234'); expect(format(1234567, 'KWD')).toBe('KWD 1,234.567'); expect(currencyOf('Dhs.')).toBe('AED'); });
  it('converts only with a rate for that day', () => { expect(convert(10000, 'USD', 'AED', NOW, [])).toBeNull(); expect(convert(10000, 'USD', 'AED', NOW, [{ id: fxKey('USD', 'AED', NOW), rate: 3.6725 }])?.minor).toBe(36725); expect(convert(36725, 'AED', 'USD', NOW, [{ id: fxKey('USD', 'AED', NOW), rate: 3.6725 }])?.minor).toBe(10000); });
});

describe('duplicates', () => {
  const buy = 'Purchase of AED 60.00 with Credit Card ending 4821 at TALABAT on 20/12/2026 20:10.', T = new Date(2026, 11, 20, 20, 10).getTime();
  it('joins SMS, notification and email for one payment', () => {
    const s = fresh(), r = ingest(s, [msg(buy, 'EmiratesNBD', T), msg('AED 60.00 spent at TALABAT using card ending 4821', 'Emirates NBD', T + 2e4, 'notification'), { ...msg('Order total: AED 60.00', 'Talabat <a@example-talabat.com>', T + 6e5, 'email'), subject: 'Your Talabat order receipt' }], 'AED');
    expect(r).toMatchObject({ added: 1, merged: 2 }); expect(s.transactions[0].evidence.map(e => e.source)).toEqual(['sms', 'notification', 'email']);
  });
  it('keeps two real purchases of the same amount', () => { const s = fresh(); ingest(s, [msg(buy, 'EmiratesNBD', T), msg(buy.replace('20:10', '20:14'), 'EmiratesNBD', T + 24e4)], 'AED'); expect(s.transactions).toHaveLength(2); });
  it('keeps payments at different shops apart', () => { const s = fresh(); ingest(s, [msg(buy, 'EmiratesNBD', T), msg('AED 60.00 spent at COSTA using card ending 4821', 'Emirates NBD', T + 2e4, 'notification')], 'AED'); expect(s.transactions).toHaveLength(2); });
  it('ignores a re-posted notification', () => { const s = fresh(), n = 'You spent AED 32.00 at Costa Coffee'; const r = ingest(s, [msg(n, 'Wio', T, 'notification'), msg(n, 'Wio', T + 9e4, 'notification')], 'AED'); expect(r).toMatchObject({ added: 1, skipped: 1 }); });
  it('does nothing when the same messages are imported again', () => { const s = fresh(), m = sampleMessages(NOW); ingest(s, m, 'AED'); const n = s.transactions.length, r = ingest(s, m, 'AED'); expect(r.added).toBe(0); expect(r.skipped).toBe(m.length); expect(s.transactions).toHaveLength(n); });
});

describe('linking', () => {
  it('does not count a card repayment as spending', () => {
    const s = fresh(); ingest(s, [msg('AED 3,150.00 has been debited from A/C XX7730 on 04/12/2026 towards Credit Card payment.', 'ADCBAlert', NOW - 9e8), msg('Payment of AED 3,150.00 received for your Credit Card ending 4821 on 04/12/2026.', 'EmiratesNBD', NOW - 89e7)], 'AED');
    expect(s.transactions).toHaveLength(2); expect(s.transactions[0].linkedId).toBe(s.transactions[1].id); expect(summary(s.transactions)).toMatchObject({ income: 0, expense: 0, repaid: 315000 });
  });
  it('spots a move between own accounts', () => {
    const s = fresh(); ingest(s, [msg('AED 1,000.00 transferred from A/C XX7730 on 10/12/2026 10:00.', 'ADCBAlert', NOW - 9e8), msg('AED 1,000.00 credited to A/C XX1199 on 10/12/2026 10:05.', 'FAB', NOW - 89e7)], 'AED');
    expect(s.transactions.map(t => flow(t))).toEqual(['transfer', 'transfer']); expect(summary(s.transactions).income).toBe(0);
  });
  it('matches a refund to its purchase and lowers spending', () => {
    const s = fresh(); ingest(s, [msg('Purchase of AED 220.00 with Credit Card ending 3310 at NOON.COM on 01/12/2026 10:00.', 'Mashreq', NOW - 18e8), msg('Refund of AED 220.00 from NOON.COM has been credited to your Credit Card ending 3310 on 09/12/2026.', 'Mashreq', NOW - 1e9)], 'AED');
    const [a, b] = s.transactions; expect(b.linkedId).toBe(a.id); expect(b.category).toBe('shopping'); expect(summary(s.transactions).expense).toBe(0);
  });
  it('marks an instalment paid when its payment arrives', () => {
    const s = fresh(); ingest(s, [msg('Your instalment of AED 210.00 is due on 20/12/2026. IKEA order.', 'Tamara', NOW - 9e8), msg('Your payment of AED 210.00 to IKEA was successful on 20/12/2026.', 'Tamara', NOW - 2e8)], 'AED');
    expect(s.bills).toHaveLength(1); expect(s.bills[0].paid).toBe(true); expect(s.transactions[0].merchant).toBe('IKEA');
  });
  it('learns from a correction', () => {
    const s = fresh(), m = (d: number) => msg(`Purchase of AED ${d}5.00 with Credit Card ending 4821 at BLUE FIG TRADING on 0${d}/12/2026 10:00.`, 'EmiratesNBD', NOW - 1e9 - d * 1e7);
    ingest(s, [m(1), m(2)], 'AED'); expect(s.transactions.every(t => t.review === 'category')).toBe(true);
    expect(learn(s, s.transactions[0], 'groceries')).toBe(1); ingest(s, [m(3)], 'AED'); expect(s.transactions.map(t => t.category)).toEqual(['groceries', 'groceries', 'groceries']);
  });
});

describe('analytics and assistant on the sample data', () => {
  const s = fresh(), m = sampleMessages(NOW); ingest(s, m, 'AED', true);
  it('finds the expected structure', () => {
    expect(s.accounts.map(a => `${a.bank} ${a.last4} ${a.type}`).sort()).toEqual(['ADCB 7730 bank', 'Emirates NBD 4821 credit', 'HDFC Bank 9034 bank', 'Tabby null instalment', 'Tamara null instalment']);
    const mon = s.transactions.filter(within(range('month', NOW))); expect(summary(mon).income).toBe(1650000);
    expect(s.transactions.filter(t => t.merchant === 'Unknown')).toHaveLength(0);
    const ser = series(s.transactions, range('month', NOW)); expect(ser).toHaveLength(31);
  });
  it('finds subscriptions, bills and a forecast', () => {
    const r = recurring(s.transactions, NOW).map(x => x.merchant); expect(r).toContain('Spotify'); expect(r.some(x => /netflix/i.test(x))).toBe(true); expect(r).not.toContain('Talabat');
    expect(upcoming(s, NOW).some(b => /credit card/.test(b.name))).toBe(true); expect(forecast(s.transactions, NOW)!.expected).toBeGreaterThan(0);
  });
  it('answers every starter question from data', () => { for (const q of STARTERS) { const a = ask(q, s, 'AED', NOW, O); expect(a.understood, q).toBe(true); expect(a.text).not.toMatch(/undefined|NaN/); } expect(ask('How much money did I transfer to India?', s, 'AED', NOW, O).text).toContain('You sent AED 2,000 to India'); });
  it('says when it cannot answer', () => { expect(ask('Will bitcoin go up?', s, 'AED', NOW, O).understood).toBe(false); expect(ask('How much did I spend this month?', fresh(), 'AED', NOW, O).text).toContain('no entries'); });
});
