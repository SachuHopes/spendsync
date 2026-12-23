import type { RawMessage } from './types';
/** Pure helpers for Gmail and Outlook, so they can be tested without an account. */
const TOPICS = ['receipt', 'invoice', '"order total"', '"payment received"', '"payment due"', '"transaction alert"', 'statement', 'subscription', 'refund', 'salary', 'instalment', 'debited', 'credited'];
/** Only mail that looks financial is requested. */
export const gmailQuery = (since: number) => `after:${Math.floor(since / 1000)} -in:spam -in:trash -category:promotions {${TOPICS.join(' ')}}`;
export const looksFinancial = (subject: string, preview: string) => /\b(receipt|invoice|order|payment|transaction|statement|subscription|refund|salary|instal?ment|debited|credited|bill)\b/i.test(subject + ' ' + preview);
export function htmlToText(h: string): string {
  return h.slice(0, 300000).replace(/<(style|script|head|title)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<(br|\/p|\/tr|\/div|\/li|\/h\d)\b[^>]*>/gi, '\n').replace(/<[^>]{0,2000}>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d{2,5});/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
}
export function decodeBase64Url(s: string): string {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', b: number[] = []; let v = 0, n = 0;
  for (const c of s.replace(/\+/g, '-').replace(/\//g, '_')) { const i = A.indexOf(c); if (i < 0) continue; v = ((v << 6) | i) & 0xffffff; n += 6; if (n >= 8) { n -= 8; b.push((v >> n) & 255); } }
  return new TextDecoder().decode(new Uint8Array(b));
}
interface Part { mimeType?: string; body?: { data?: string }; parts?: Part[]; headers?: { name: string; value: string }[] }
const find = (p: Part, type: string): string | undefined => p.mimeType === type && p.body?.data ? p.body.data : p.parts?.map(x => find(x, type)).find(Boolean);
export function fromGmail(m: { internalDate?: string; payload?: Part }): RawMessage | null {
  const p = m.payload, at = Number(m.internalDate); if (!p || !at) return null;
  const h = (n: string) => p.headers?.find(x => x.name.toLowerCase() === n)?.value ?? '', plain = find(p, 'text/plain'), html = find(p, 'text/html');
  const text = plain ? decodeBase64Url(plain) : ''; const body = text.trim().length > 40 || !html ? text : htmlToText(decodeBase64Url(html));
  return body ? { source: 'email', sender: h('from').slice(0, 200), subject: h('subject').slice(0, 200), body: body.slice(0, 4000), receivedAt: at } : null;
}
export function fromGraph(m: { subject?: string; receivedDateTime?: string; from?: { emailAddress?: { name?: string; address?: string } }; body?: { contentType?: string; content?: string } }): RawMessage | null {
  const at = Date.parse(m.receivedDateTime ?? ''), c = m.body?.content; if (!at || !c) return null;
  const e = m.from?.emailAddress; return { source: 'email', sender: `${e?.name ?? ''} <${e?.address ?? ''}>`, subject: (m.subject ?? '').slice(0, 200), body: (m.body?.contentType === 'html' ? htmlToText(c) : c).slice(0, 4000), receivedAt: at };
}
