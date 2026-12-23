/** Messages are untrusted input: cap the length and drop control and invisible direction characters. */
export function clean(s: string, max = 4000): string {
  return String(s ?? '').slice(0, max)
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, ' ')
    .replace(/[^\S\n]+/g, ' ').trim();
}
export const merchantKey = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff\u0900-\u097f ]/g, ' ')
    .replace(/\b(llc|l l c|ltd|pvt|limited|inc|fze|fz|dubai|abu dhabi|sharjah|uae|are|ind|mumbai|bangalore|bengaluru|www|com|pos)\b/g, ' ')
    .replace(/\b\d+\b/g, ' ').replace(/\s+/g, ' ').trim();
export const titleCase = (s: string) => {
  const t = s.trim();
  return !t ? t : t === t.toUpperCase() && t.length > 4 ? t.toLowerCase().replace(/(^|[\s\-&/.])([a-z])/g, (_, a, b) => a + b.toUpperCase()).replace(/\.(Com|Ae|In|Net|Co)\b/g, x => x.toLowerCase()) : t[0].toUpperCase() + t.slice(1);
};
/** Never keep more than the last four digits of anything that looks like a card or account number. */
export const redactNumbers = (s: string) => s.replace(/\b(?:\d[ -]?){9,19}\b/g, m => '••••' + m.replace(/\D/g, '').slice(-4));
/** Stable non-reversible key for "already processed". FNV-1a twice, 64 bits in total. */
export function hash(s: string): string {
  let a = 0x811c9dc5, b = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 0x01000193); b = Math.imul(b ^ s.charCodeAt(s.length - 1 - i), 0x85ebca6b);
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}
let n = 0;
export const newId = () => Date.now().toString(36) + (n++ % 1296).toString(36).padStart(2, '0') + Math.random().toString(36).slice(2, 8);
