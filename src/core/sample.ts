import type { RawMessage } from './types';
/**
 * SYNTHETIC messages. People, amounts, card digits and references are invented, and the wording only imitates
 * the general style of bank alerts. They go through the same engine as real messages.
 */
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const p2 = (n: number) => String(n).padStart(2, '0');
export function sampleMessages(now: number, months = 6): RawMessage[] {
  const out: RawMessage[] = []; let seed = 7, limit = 21500, bal = 18240, ref = 410000000;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, f = (n: number) => n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const n = new Date(now), push = (source: RawMessage['source'], sender: string, body: string, at: number, subject?: string) => { if (at <= now) out.push({ source, sender, body, receivedAt: at, subject }); };
  for (let k = months - 1; k >= 0; k--) {
    const y = n.getFullYear(), m = n.getMonth() - k, last = new Date(y, m + 1, 0).getDate();
    const T = (d: number, h: number, mi = Math.floor(rnd() * 59)) => new Date(y, m, Math.min(d, last), h, mi).getTime();
    const ds = (t: number) => { const d = new Date(t); return `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`; }, tm = (t: number) => { const d = new Date(t); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
    const card = (d: number, h: number, a: number, shop: string, notify = false) => {
      const t = T(d, h); limit -= a; push('sms', 'EmiratesNBD', `Purchase of AED ${f(a)} with Credit Card ending 4821 at ${shop} on ${ds(t)} ${tm(t)}. Avl Cr. Limit is AED ${f(limit)}.`, t);
      if (notify) push('notification', 'Emirates NBD', `AED ${f(a)} spent at ${shop} using card ending 4821`, t + 2e4); return t;
    };
    const debit = (d: number, h: number, a: number, shop: string) => { const t = T(d, h); bal -= a; push('sms', 'ADCBAlert', `AED ${f(a)} was debited from A/C XX7730 using Debit Card at ${shop} on ${ds(t)} ${tm(t)}. Avl Bal AED ${f(bal)}.`, t); };
    const j = (a: number, v = 0.25) => Math.round(a * (1 - v + rnd() * 2 * v) * 4) / 4;
    let t = T(1, 9, 5); bal += 16500; push('sms', 'ADCBAlert', `Your salary of AED 16,500.00 has been credited to A/C XX7730 on ${ds(t)}. Avl Bal AED ${f(bal)}.`, t);
    t = T(2, 10); bal -= 5200; push('sms', 'ADCBAlert', `AED 5,200.00 has been debited from A/C XX7730 on ${ds(t)}. Payment to Marina Property Management. Avl Bal AED ${f(bal)}. Ref no ${++ref}`, t);
    for (const [d, a] of [[3, 240], [10, 310], [17, 265], [24, 290]]) card(d, 19, j(a), ['CARREFOUR', 'LULU HYPERMARKET', 'SPINNEYS'][Math.floor(rnd() * 3)] + ' DUBAI', d === 17);
    for (const d of [2, 5, 9, 12, 16, 20, 23, 27]) if (rnd() > 0.15 || d === 20) card(d, 20, j(62, 0.4), rnd() > 0.4 ? 'TALABAT' : 'DELIVEROO UAE', d % 2 === 0);
    for (const d of [4, 8, 15, 18, 21, 26]) debit(d, 8, j(27, 0.35), rnd() > 0.5 ? 'CAREEM RIDE' : 'UBER TRIP');
    for (const d of [6, 19, 28]) debit(d, 18, j(128, 0.15), 'ENOC STATION 1042');
    debit(7, 11, 100, 'SALIK RECHARGE');
    t = card(8, 6, 55.99, 'NETFLIX.COM'); push('email', 'Netflix <info@example-netflix.com>', `Hi, thanks for your payment.\nReceipt from Netflix\nDate: ${ds(t)}\nTotal: AED 55.99`, t + 36e5, 'Your Netflix receipt');
    card(12, 6, 23.99, 'SPOTIFY'); card(14, 7, 389, 'DU TELECOM');
    t = T(11, 12); const dewa = j(520, 0.2); bal -= dewa; push('sms', 'ADCBAlert', `AED ${f(dewa)} has been debited from A/C XX7730 on ${ds(t)}. Payment to DEWA. Avl Bal AED ${f(bal)}. Ref no ${++ref}`, t);
    t = T(5, 13); bal -= 2000; push('sms', 'ADCBAlert', `AED 2,000.00 has been debited from A/C XX7730 on ${ds(t)}. Payment to Al Ansari Exchange, India remittance. Avl Bal AED ${f(bal)}. Ref no ${++ref}`, t);
    t = T(5, 17); push('sms', 'VM-HDFCBK', `INR 45,120.00 credited to a/c XX9034 on ${p2(new Date(t).getDate())}-${M[new Date(t).getMonth()]}-${String(new Date(t).getFullYear()).slice(2)} by NEFT transfer from AL ANSARI. Avl bal INR 1,12,430.50`, t);
    t = T(9, 9); push('sms', 'VM-HDFCBK', `Rs.${f(3499)} debited from a/c XX9034 on ${p2(new Date(t).getDate())}-${M[new Date(t).getMonth()]}-${String(new Date(t).getFullYear()).slice(2)} to VPA schoolfees@examplebank. UPI Ref ${++ref}`, t);
    const amz = j(260, 0.5); t = card(13, 21, amz, 'AMAZON.AE', true); push('email', 'Amazon.ae <orders@example-amazon.ae>', `Your order is confirmed.\nSold by: Amazon.ae\nItems AED ${f(amz - 10)}\nDelivery AED 10.00\nOrder total: AED ${f(amz)}`, t + 12e4, 'Your Amazon.ae order receipt');
    if (k % 2 === 0) { t = T(18, 15); limit += amz; push('sms', 'EmiratesNBD', `Refund of AED ${f(amz)} from AMAZON.AE has been credited to your Credit Card ending 4821 on ${ds(t)}.`, t); }
    t = T(15, 10); push('sms', 'EmiratesNBD', `Your Credit Card ending 4821 statement is ready. Total amount due AED 3,150.00. Minimum due AED 157.50. Payment due date ${ds(new Date(y, m + 1, 5).getTime())}.`, t);
    t = T(4, 10); bal -= 3150; push('sms', 'ADCBAlert', `AED 3,150.00 has been debited from A/C XX7730 on ${ds(t)} towards Credit Card payment. Avl Bal AED ${f(bal)}. Ref no ${++ref}`, t);
    limit += 3150; push('sms', 'EmiratesNBD', `Payment of AED 3,150.00 received for your Credit Card ending 4821 on ${ds(t)}. Thank you.`, t + 3 * 36e5);
    t = T(20, 12); bal -= 149.75; push('sms', 'Tabby', `Your payment of AED 149.75 to Namshi was successful on ${ds(t)}.`, t);
    push('sms', 'Tamara', `Your instalment of AED 210.00 is due on ${ds(T(28, 9))}. IKEA order.`, T(21, 9));
    push('sms', 'Tamara', `Your payment of AED 210.00 to IKEA was successful on ${ds(T(28, 9))}.`, T(28, 9));
    t = T(16, 17); bal -= 500; push('sms', 'ADCBAlert', `AED 500.00 withdrawn from ATM using Debit Card XX7730 on ${ds(t)} ${tm(t)}. Avl Bal AED ${f(bal)}.`, t);
    t = T(19, 14); push('sms', 'EmiratesNBD', `USD ${f(j(48, 0.2))} spent on Credit Card ending 4821 at UDEMY ONLINE on ${ds(t)}. Avl Cr. Limit is AED ${f(limit)}.`, t);
    if (k % 3 === 0) card(21, 20, j(96), 'BLUE FIG TRADING');
    if (k % 2) card(22, 19, j(140), 'VOX CINEMAS'); card(25, 16, j(85), 'ASTER PHARMACY');
    push('sms', 'EmiratesNBD', `482913 is your OTP for AED 210.00 at NOON. Do not share it with anyone.`, T(6, 12));
    push('sms', 'AD-OFFERS', `Get up to 50% off this weekend! Spend AED 200 and win a voucher. T&C apply.`, T(10, 12));
  }
  return out;
}
/** For offline demos only: fixed example rates, stored under the sample entries' dates. */
export const SAMPLE_AED: Record<string, number> = { USD: 3.6725, INR: 0.0443, EUR: 4.2, GBP: 4.9 };
