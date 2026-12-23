const DECIMALS: Record<string, number> = { JPY: 0, KRW: 0, KWD: 3, BHD: 3, OMR: 3, JOD: 3 };
export const CURRENCIES = ['AED', 'INR', 'USD', 'EUR', 'GBP', 'SAR', 'QAR', 'KWD', 'BHD', 'OMR', 'PKR', 'PHP', 'LKR', 'BDT', 'EGP', 'SGD', 'AUD', 'CAD', 'CHF', 'JPY', 'CNY', 'THB', 'TRY', 'MYR', 'ZAR'];
const SYMBOL: Record<string, string> = { INR: '₹', USD: '$', EUR: '€', GBP: '£', JPY: '¥' };
export const decimals = (c: string) => DECIMALS[c] ?? 2;
export const toMinor = (major: number, c: string) => Math.round(major * 10 ** decimals(c));
export const toMajor = (minor: number, c: string) => minor / 10 ** decimals(c);

export const CUR_RE = `(?:${CURRENCIES.join('|')}|dhs?\\.?|dirhams?|rs\\.?|₹|\\$|€|£|د\\.إ)`;
export const NUM_RE = '(?:\\d{1,3}(?:,\\d{2,3})+|\\d{1,12})(?:\\.\\d{1,3})?';

export function currencyOf(token: string, fallback = 'AED'): string {
  const t = token.trim().toUpperCase().replace(/\.$/, '');
  if (CURRENCIES.includes(t)) return t;
  if (/^(DHS?|DIRHAMS?|د\.إ)$/.test(t)) return 'AED';
  if (t === 'RS' || t === '₹') return 'INR';
  return { $: 'USD', '€': 'EUR', '£': 'GBP' }[t] ?? fallback;
}
/** Handles 1,234.50 and the Indian 1,23,456.00. */
export function parseNumber(s: string): number {
  const n = Number(s.replace(/,/g, ''));
  return Number.isFinite(n) && n >= 0 && n < 1e12 ? n : NaN;
}
const group = (n: string, indian: boolean) =>
  indian ? n.replace(/(\d)(?=(\d\d)+\d$)/g, '$1,') : n.replace(/\B(?=(\d{3})+$)/g, ',');

export function format(minor: number, c: string, o: { short?: boolean; plus?: boolean } = {}): string {
  const d = decimals(c), sign = minor < 0 ? '−' : o.plus && minor > 0 ? '+' : '', abs = Math.abs(minor);
  const pre = SYMBOL[c] ?? c + ' ';
  if (o.short) {
    const v = toMajor(abs, c);
    const [n, u] = v >= 1e6 ? [v / 1e6, 'M'] : v >= 1e4 ? [v / 1e3, 'k'] : [v, ''];
    return sign + pre + (u ? String(Math.round(n * 10) / 10) + u : group(String(Math.round(n)), c === 'INR'));
  }
  const s = toMajor(abs, c).toFixed(d), [i, f] = s.split('.');
  return sign + pre + group(i, c === 'INR') + (f && Number(f) ? '.' + f : '');
}
