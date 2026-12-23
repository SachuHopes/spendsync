const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const year = (y: string | undefined, near: number) => !y ? new Date(near).getFullYear() : y.length === 2 ? 2000 + Number(y) : Number(y);

/** Reads a date and optional time from text. UAE and Indian banks write day before month. */
export function readDate(text: string, receivedAt: number): { at: number; hasTime: boolean } | null {
  let y = 0, m = 0, d = 0, x: RegExpMatchArray | null, noYear = false;
  if ((x = text.match(/\b(20\d\d)-(\d{1,2})-(\d{1,2})/))) [y, m, d] = [+x[1], +x[2], +x[3]];
  else if ((x = text.match(/\b(\d{1,2})[-/ ]?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[-/ ,]*((?:20)?\d\d)?(?!\d|:)/i))) {
    [y, m, d] = [year(x[3], receivedAt), MON.indexOf(x[2].toLowerCase()) + 1, +x[1]]; noYear = !x[3];
  } else if ((x = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.]((?:20)?\d\d)\b/))) [y, m, d] = [year(x[3], receivedAt), +x[2], +x[1]];
  if (!x || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const t = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\s*([ap]m)?\b/i);
  let h = t ? +t[1] : 12; const min = t ? +t[2] : 0;
  if (t?.[3]) h = (h % 12) + (/p/i.test(t[3]) ? 12 : 0);
  let at = new Date(y, m - 1, d, h, min).getTime();
  if (noYear && at - receivedAt > 45 * 864e5) at = new Date(y - 1, m - 1, d, h, min).getTime();
  if (new Date(at).getMonth() !== m - 1) return null;
  return { at, hasTime: !!t };
}
