/**
 * Bank registry. To support another bank or country, add an entry here.
 * `senders` are matched against SMS sender IDs, email domains and Android package names.
 * The wording rules in parse.ts are shared; add `merchant` only for a bank with unusual wording.
 */
export interface Bank { id: string; name: string; country: string; currency: string; senders: RegExp; type?: 'wallet' | 'instalment'; merchant?: RegExp[] }
export const BANKS: Bank[] = [
  { id: 'enbd', name: 'Emirates NBD', country: 'AE', currency: 'AED', senders: /emirates ?nbd|enbd/i },
  { id: 'adcb', name: 'ADCB', country: 'AE', currency: 'AED', senders: /adcb/i },
  { id: 'fab', name: 'First Abu Dhabi Bank', country: 'AE', currency: 'AED', senders: /\bfab(bank)?\b|bankfab|first abu dhabi/i },
  { id: 'dib', name: 'Dubai Islamic Bank', country: 'AE', currency: 'AED', senders: /\bdib\b|dubai islamic/i },
  { id: 'mashreq', name: 'Mashreq', country: 'AE', currency: 'AED', senders: /mashreq/i },
  { id: 'cbd', name: 'Commercial Bank of Dubai', country: 'AE', currency: 'AED', senders: /\bcbd\b/i },
  { id: 'rak', name: 'RAKBANK', country: 'AE', currency: 'AED', senders: /rak ?bank/i },
  { id: 'eib', name: 'Emirates Islamic', country: 'AE', currency: 'AED', senders: /emirates ?islamic|\bei bank/i },
  { id: 'adib', name: 'ADIB', country: 'AE', currency: 'AED', senders: /\badib\b/i },
  { id: 'liv', name: 'Liv', country: 'AE', currency: 'AED', senders: /\bliv\b/i },
  { id: 'wio', name: 'Wio', country: 'AE', currency: 'AED', senders: /\bwio\b/i },
  { id: 'hsbc', name: 'HSBC', country: 'AE', currency: 'AED', senders: /hsbc/i },
  { id: 'careem', name: 'Careem Pay', country: 'AE', currency: 'AED', senders: /careem ?pay/i, type: 'wallet' },
  { id: 'tabby', name: 'Tabby', country: 'AE', currency: 'AED', senders: /tabby/i, type: 'instalment' },
  { id: 'tamara', name: 'Tamara', country: 'AE', currency: 'AED', senders: /tamara/i, type: 'instalment' },
  { id: 'hdfc', name: 'HDFC Bank', country: 'IN', currency: 'INR', senders: /hdfc/i },
  { id: 'icici', name: 'ICICI Bank', country: 'IN', currency: 'INR', senders: /icici/i },
  { id: 'sbi', name: 'State Bank of India', country: 'IN', currency: 'INR', senders: /\b[a-z]{0,2}-?sbi(inb|psg|crd|upi|card)?\b|state bank of india/i },
  { id: 'axis', name: 'Axis Bank', country: 'IN', currency: 'INR', senders: /axis ?(bk|bank)/i },
  { id: 'kotak', name: 'Kotak Mahindra Bank', country: 'IN', currency: 'INR', senders: /kotak/i },
  { id: 'idfc', name: 'IDFC FIRST Bank', country: 'IN', currency: 'INR', senders: /idfc/i },
  { id: 'yes', name: 'YES BANK', country: 'IN', currency: 'INR', senders: /yes ?(bnk|bank)/i },
  { id: 'pnb', name: 'Punjab National Bank', country: 'IN', currency: 'INR', senders: /pnb/i },
  { id: 'bob', name: 'Bank of Baroda', country: 'IN', currency: 'INR', senders: /bobtxn|bobsms|bank ?of ?baroda/i },
  { id: 'paytm', name: 'Paytm', country: 'IN', currency: 'INR', senders: /paytm/i, type: 'wallet' },
];
export const findBank = (sender: string, body: string) =>
  BANKS.find(b => b.senders.test(sender)) ?? BANKS.find(b => b.senders.test(body.slice(0, 400)));
