/// <reference types="node" />
import { expect, it } from 'vitest';
import { fromGmail, fromGraph, gmailQuery, htmlToText } from '../src/core/email';
import { applyHint } from '../src/core/pipeline';
import { parse } from '../src/core/parsers/parse';
const b = (s: string) => Buffer.from(s).toString('base64url');
it('reads a Gmail message, preferring text and falling back to HTML', () => {
  const html = '<html><style>p{}</style><script>alert(1)</script><p>Order total: AED&nbsp;45.00</p></html>';
  const m = fromGmail({ internalDate: '1797800000000', payload: { headers: [{ name: 'From', value: 'Shop <a@example.com>' }, { name: 'Subject', value: 'Your order receipt' }], parts: [{ mimeType: 'multipart/alternative', parts: [{ mimeType: 'text/html', body: { data: b(html) } }] }] } })!;
  expect(m.body).toBe('Order total: AED 45.00'); const p = parse(m); expect(p.type === 'transaction' && p.data).toMatchObject({ amountMinor: 4500, merchant: 'Shop' });
});
it('reads an Outlook message', () => { const m = fromGraph({ subject: 'Refund confirmation', receivedDateTime: '2026-12-01T10:00:00Z', from: { emailAddress: { name: 'Namshi', address: 'x@example.com' } }, body: { contentType: 'text', content: 'Refund amount: AED 99.00 refunded' } })!; const p = parse(m); expect(p.type === 'transaction' && p.data.kind).toBe('refund'); });
it('only asks Gmail for financial mail', () => { expect(gmailQuery(1e12)).toContain('after:1000000000'); expect(htmlToText('a<br>b')).toBe('a\nb'); });
it('checks AI suggestions against the message', () => {
  const m = { source: 'sms' as const, sender: 'ADCBAlert', body: 'AED 10.00 debited from A/C XX1111, FIG TREE', receivedAt: 1797800000000 }, p = parse(m); if (p.type !== 'transaction') throw Error();
  expect(applyHint(p.data, m, { merchant: 'Fig Tree' }).merchant).toBe('Fig Tree'); expect(applyHint(p.data, m, { merchant: 'Invented Shop', kind: 'salary' })).toMatchObject({ merchant: p.data.merchant, kind: p.data.kind });
});
