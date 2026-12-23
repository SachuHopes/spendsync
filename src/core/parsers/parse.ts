import type { AccountType, Extracted, Kind, ParseResult, RawMessage } from '../types';
import { CUR_RE, NUM_RE, currencyOf, parseNumber, toMinor } from '../money';
import { clean, redactNumbers, titleCase } from '../text';
import { findBank } from './banks';
import { readDate } from './dates';

const re = (s: string, f = 'i') => new RegExp(s, f);
const OTP = /\b(otp|one[- ]?time (pass|pin|code)|verification code|security code|passcode|do not share|never share|CVV)\b/i;
const OTP_CODE = /\b(otp|code|passcode|password|pin)\b[^.\n]{0,40}\b\d{4,8}\b|\b(otp|code|passcode|password)\b.{0,80}\bis:?\s*\d{4,8}\b|\b\d{4,8}\b[^.\n]{0,30}\b(is|as) (your|the)\b[^.\n]{0,30}\b(otp|code|passcode|password|pin)\b/i;
const DONE = /\b(debited|credited|deducted|spent|purchased?|withdrawn|withdrawal|paid|received|refunded|refund|deposited|transferred|sent|charged|payment|reversed|reversal|salary)\b/i;
const PROMO = /\b(offer|offers|discount|cashback up ?to|upto|up to|win|apply now|pre-?approved|eligible|exclusive|congratulations|hurry|limited time|t&cs?|terms apply|voucher|click here|% off|get flat|book now|earn up)\b/i;
const FAILED = /\b(declined|failed|unsuccessful|could not be (processed|completed)|insufficient (funds|balance)|not approved)\b/i;
const STATEMENT = /\b(statement|total (amount )?due|total outstanding|payment due|min(imum|\.)? (amount |payment )?due|amt due|instal?ment (is |of .{0,40})?due|due (on|by|date))\b/i;
const MONEY = `(?:(${CUR_RE})\\s*(${NUM_RE})|(${NUM_RE})\\s*(${CUR_RE})(?![a-z]))`;
const BAL = re(`(?:av(?:ai)?l\\.?(?:able)?|current|closing|new|updated|a/?c)?\\s*\\b(?:bal(?:ance)?|limit|lmt)\\b[^\\d\\n]{0,28}?(${CUR_RE})?\\s*(${NUM_RE})`, 'gi');

type Money = { minor: number; currency: string; index: number; end: number };
function monies(text: string, home: string): Money[] {
  const out: Money[] = [];
  for (const m of text.matchAll(re(MONEY, 'gi'))) {
    const n = parseNumber(m[2] ?? m[3]), currency = currencyOf(m[1] ?? m[4], home);
    if (n > 0) out.push({ minor: toMinor(n, currency), currency, index: m.index!, end: m.index! + m[0].length });
  }
  return out;
}
function last4(t: string): string | undefined {
  return t.match(/(?:card|a\/?c|acct|account|ending|no\.?|number)[^\d\n]{0,22}?(?:[x*•.\-]+\s*)?(\d{4})(?![\d,.]*\d)/i)?.[1]
    ?? t.match(/[x*•]{2,}[-\s]?(\d{3,4})\b/i)?.[1]?.padStart(4, '0');
}
/** Merchant patterns, most specific first. Every quantifier is bounded so hostile text cannot stall the parser. */
const STOP = String.raw`(?=\s+(?:on|dated|using|with|via|from|your|avl|avail|available|current|if|not|ref\w*|upi|bal|has|was|for (?:aed|inr|rs)|is|at \d)\b|\s*(?:[;,(\n]|\.(?=\s|$))|\s+-|$)`;
const MERCHANT = [
  re(String.raw`\b(?:upi|vpa)[-/: ]+(?:p2[ma]/)?(?:\d{6,14}/)?([a-z][\w .&'-]{1,40}?)(?:@[a-z]+)` + STOP),
  re(String.raw`\b(?:merchant|store|payee|beneficiary|seller|sold by)\s*(?:name)?\s*[:\-]\s*([^\n,;]{2,48}?)(?=\s*(?:\n|,|;|$|\.\s|\s+(?:on|date|amount)\b))`),
  re(String.raw`\b(?:at|@)\s+(?!\d{1,2}[:.])([a-z0-9][\w .&'*/+-]{1,48}?)` + STOP),
  re(String.raw`\b(?:refund|refunded|reversal)\b[^\n]{0,60}?\b(?:from|by|at)\s+([a-z][\w .&'*-]{1,40}?)` + STOP),
  re(String.raw`\bspent\b[^\n]{0,80}?\bon\s+(?!\d)([a-z][\w .&'*-]{1,40}?)` + STOP),
  re(String.raw`\b(?:trf|transfer(?:red)?|sent|paid|payment)\b[^\n]{0,60}?\bto\s+(?!your|card|a/?c|account)([a-z][\w .&'*-]{1,40}?)` + STOP),
  re(String.raw`\b(?:received|credited|transfer)\b[^\n]{0,80}?\b(?:from|by)\s+(?!your|a/?c|account)([a-z][\w .&'*-]{1,40}?)` + STOP),
  re(String.raw`;\s*([a-z][\w .&'*-]{1,40}?)\s+credited`),
  re(String.raw`\b(?:receipt|order|subscription|purchase|invoice)\s+(?:from|with|to)\s+([a-z][\w .&'*-]{1,40}?)` + STOP),
];
function merchantOf(t: string, extra: RegExp[] = []): string | undefined {
  for (const r of [...extra, ...MERCHANT]) {
    const v = t.match(r)?.[1]?.replace(/^(m\/s|the merchant)\s+/i, '').replace(/[\s.\-*]+$/, '').trim();
    if (v && v.length > 1 && !/^(a|an|the|your|rs|aed|inr|card|account|atm|bank)$/i.test(v)) return titleCase(redactNumbers(v)).slice(0, 48);
  }
}
const senderName = (s: string) => {
  const n = s.match(/^"?([^"<@]{2,40}?)"?\s*</)?.[1] ?? s.match(/@(?:[\w-]+\.)*?([\w-]+)\.(?:com|ae|in|net|org|co|io)\b/i)?.[1];
  return n && !/noreply|no-reply/i.test(n) ? titleCase(n.trim()) : undefined;
};

/** Pure and deterministic: the same message always gives the same result. */
export function parse(raw: RawMessage): ParseResult {
  const subject = clean(raw.subject ?? '', 200), body = clean(raw.body), t = subject ? subject + '\n' + body : body;
  if (!t) return { type: 'ignored', reason: 'unreadable' };
  if (OTP_CODE.test(t) || (OTP.test(t) && !/\b(debited|credited|spent|withdrawn|purchase of)\b/i.test(t))) return { type: 'ignored', reason: 'otp' };
  const bank = findBank(raw.sender, t), home = bank?.currency ?? 'AED';
  if (FAILED.test(t)) return { type: 'ignored', reason: 'declined' };

  // Balances are read first and cut out so they are never mistaken for the amount.
  let balance: Money | undefined, limit: Money | undefined;
  const body2 = t.replace(BAL, (m, c, n) => {
    if (/cashback|up ?to/i.test(m)) return m;
    const currency = currencyOf(c ?? home, home), v = { minor: toMinor(parseNumber(n), currency), currency, index: 0, end: 0 };
    if (/limit|lmt/i.test(m)) limit = v; else balance = v;
    return ' '.repeat(3) + '. ';
  });
  const knownSender = !!bank && bank.senders.test(raw.sender), all = monies(body2, home);
  // Some Indian banks leave the currency out: "debited by 90.00 on date".
  const bare = !all.length && knownSender && body2.match(re(`\\b(?:debited|credited)\\s+(?:by|with|for)\\s+(${NUM_RE})\\b`));
  if (bare) all.push({ minor: toMinor(parseNumber(bare[1]), home), currency: home, index: bare.index!, end: bare.index! + bare[0].length });
  const l4 = last4(t);
  const done = DONE.test(body2);

  if (STATEMENT.test(t) && all.length && !/\b(debited|credited|spent|received|successful(ly)?|thank you|has been paid)\b/i.test(t)) {
    const lab = (r: RegExp) => { const m = body2.match(r); return m ? all.find(a => a.index >= m.index!) : undefined; };
    const min = lab(/min(imum|\.)?\s*(amount|payment|amt)?\s*(due)?/i), total = lab(/total|outstanding|statement|amount due|instal?ment|payment|due/i) ?? all[0];
    const dm = t.match(/\bdue\b[^\n]{0,90}/i) ?? t.match(/\b(by|before)\b[^\n]{0,30}/i);
    const due = (dm && readDate(dm[0], raw.receivedAt)) || null;
    const out = total === min && all.length > 1 ? all.reduce((a, b) => (b.minor > a.minor ? b : a)) : total;
    if (bank || due) return { type: 'statement', data: { bank: bank?.name ?? senderName(raw.sender) ?? 'Bill', last4: l4, currency: out.currency, outstandingMinor: out.minor, minDueMinor: min && min !== out ? min.minor : undefined, dueAt: due?.at } };
  }
  if (PROMO.test(t) && !/\b(debited|credited|spent|deducted|withdrawn|purchase of|refunded|order total|amount paid|total paid)\b/i.test(t)) return { type: 'ignored', reason: 'promotion' };
  if (!all.length || !done && !/\b(order total|total|amount)\b/i.test(t)) return { type: 'ignored', reason: 'personal' };
  // A friend writing "I paid 50 dhs" is not a bank message.
  const receipt = raw.source === 'email' && /\b(receipt|invoice|order|payment|subscription|refund)\b/i.test(t);
  if (!knownSender && !receipt && !(l4 && /\b(debited|credited|spent|purchase|withdrawn|transaction)\b/i.test(t))) return { type: 'ignored', reason: 'personal' };

  let amount = all[0];
  if (receipt && !knownSender) {
    const m = [...body2.matchAll(/\b(grand total|order total|total paid|amount paid|total charged|refund amount|total)\b/gi)].at(-1);
    amount = (m && all.find(a => a.index >= m.index!)) || all.reduce((a, b) => (b.minor > a.minor ? b : a));
  } else {
    const v = body2.match(/\b(debited|credited|spent|deducted|withdrawn|purchase|paid|received|refund|transferred|sent|charged)\b/i);
    if (v) amount = all.reduce((a, b) => {
      const d = (x: Money) => Math.min(Math.abs(x.index - v.index!), Math.abs(x.end - v.index!));
      return d(b) < d(a) ? b : a;
    });
  }

  let kind: Kind = 'expense', direction: 'in' | 'out' = 'out', sure = 0.6;
  const has = (s: string) => re(`\\b(?:${s})\\b`).test(body2);
  const debit = body2.search(/\b(debited|deducted|spent|withdrawn|sent|charged|purchase)\b/i), credit = body2.search(/\b(credited|deposited|received)\b/i);
  const isCredit = credit >= 0 && (debit < 0 || credit < debit);
  if (has('refund|refunded|reversal|reversed')) [kind, direction, sure] = ['refund', 'in', 0.8];
  else if (has('salary') && !has('debited')) [kind, direction, sure] = ['salary', 'in', 0.9];
  else if (has('payment (?:of .{0,30})?(?:has been |was )?received') && has('credit card|card') || /\b(payment|received)\b.{0,60}\b(towards|to|for|on) your\b.{0,30}\bcredit card/i.test(body2)) [kind, direction, sure] = ['card_payment', 'in', 0.85];
  else if (/\bcredit card (bill )?payment\b|\b(towards|to|for)\b.{0,12}\bcredit card( bill)?\b/i.test(body2)) [kind, direction, sure] = ['card_payment', 'out', 0.85];
  else if (bank?.type === 'instalment' || has('instal?ment|emi')) [kind, direction, sure] = ['instalment', 'out', 0.75];
  else if (has('atm') || has('cash withdrawal')) [kind, direction, sure] = ['atm', 'out', 0.85];
  else if (isCredit) [kind, direction, sure] = [has('transfer|neft|imps|rtgs|trf') ? 'transfer' : 'income', 'in', 0.75];
  else if (has('transfer|transferred|neft|imps|rtgs|trf|remittance|remitted')) [kind, direction, sure] = ['transfer', 'out', 0.75];
  else if (debit >= 0 || receipt) [kind, direction, sure] = ['expense', 'out', 0.75];

  const when = readDate(body2, raw.receivedAt), future = when && when.at > raw.receivedAt + 2 * 864e5;
  let merchant = kind === 'salary' ? 'Salary' : kind === 'atm' ? 'Cash withdrawal' : kind === 'card_payment' ? 'Credit card payment' : merchantOf(body2, bank?.merchant);
  if (!merchant && receipt && !knownSender) merchant = senderName(raw.sender);
  if (!merchant && bank?.type) merchant = bank.name;
  let accountType: AccountType | undefined = bank?.type;
  if (!accountType && l4) {
    // Judge by the words next to the digits: "A/C XX7730 ... towards Credit Card payment" is a bank account.
    const i = t.search(re(`${l4.replace(/^0+/, '')}\\b`)), near = t.slice(Math.max(0, i - 34), i).match(/credit card|debit card|a\/?c\b|acct|account|card/gi)?.at(-1)?.toLowerCase() ?? '';
    accountType = near === 'credit card' || (near === 'card' && !!limit && !balance) ? 'credit' : near === 'debit card' && !/a\/?c\b|acct|account/i.test(t) && !balance ? 'debit' : 'bank';
  }
  const conf = sure + (knownSender ? 0.1 : 0) + (merchant ? 0.1 : -0.15) + (l4 ? 0.05 : 0) + (when ? 0 : -0.03) - (all.length > 2 ? 0.1 : 0);
  const ref = t.match(/\b(?:ref(?:erence)?|txn|transaction|utr|rrn|order)\.?\s*(?:no|id|number|#)?\.?\s*[:#-]?\s*([a-z]{0,6}\d[\w-]{5,24})/i)?.[1];
  const data: Extracted = {
    kind, direction, amountMinor: amount.minor, currency: amount.currency, merchant: merchant ?? 'Unknown', bank: bank?.name ?? '',
    last4: l4, accountType, balanceMinor: balance?.minor, limitMinor: limit?.minor, balanceCurrency: (balance ?? limit)?.currency,
    at: when && !future ? when.at : raw.receivedAt, hasTime: when && !future ? when.hasTime : true,
    country: /remit|exchange|transfer/i.test(t) ? titleCase(t.match(/\b(india|pakistan|philippines|bangladesh|sri lanka|nepal|egypt|united kingdom)\b/i)?.[1] ?? '') || undefined : undefined,
    ref, confidence: Math.max(0.1, Math.min(0.99, Math.round(conf * 100) / 100)),
  };
  return { type: 'transaction', data };
}
