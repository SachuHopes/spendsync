import { strToU8, zipSync } from 'fflate';
import type { State } from './types';
import { toMajor } from './money';
import { isoDay } from './fx';
const HEAD = ['Date', 'Type', 'Merchant', 'Category', 'Account', 'Direction', 'Amount', 'Currency', 'Amount in primary currency', 'Exchange rate', 'Note'];
type Cell = string | number;
/** Stops a merchant name such as =HYPERLINK(...) from running as a formula in a spreadsheet. */
export const safeCell = (s: string) => /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
export function rows(s: State, base: string): Cell[][] {
  const cat = new Map(s.categories.map(c => [c.id, c.name])), acc = new Map(s.accounts.map(a => [a.id, `${a.name} ${a.last4 ?? ''}`.trim()]));
  return [[...HEAD.slice(0, 8), `Amount in ${base}`, ...HEAD.slice(9)], ...[...s.transactions].sort((a, b) => b.at - a.at).map(t => [isoDay(t.at), t.kind.replace('_', ' '), safeCell(t.merchant), safeCell(cat.get(t.category) ?? t.category), acc.get(t.accountId ?? '') ?? '', t.direction, toMajor(t.amountMinor, t.currency), t.currency, t.baseMinor == null ? '' : toMajor(t.baseMinor, base), t.rate == null ? '' : Math.round(t.rate * 1e6) / 1e6, safeCell(t.note)] as Cell[])];
}
export const toCsv = (s: State, base: string) => '\ufeff' + rows(s, base).map(r => r.map(c => typeof c === 'number' ? String(c) : /[",\n]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c).join(',')).join('\r\n');
const esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function toXlsx(s: State, base: string): Uint8Array {
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', col = (i: number) => String.fromCharCode(65 + i);
  const data = rows(s, base).map((r, y) => `<row r="${y + 1}">${r.map((c, x) => c === '' ? '' : typeof c === 'number' ? `<c r="${col(x)}${y + 1}"><v>${c}</v></c>` : `<c r="${col(x)}${y + 1}" t="inlineStr"${y ? '' : ' s="1"'}><is><t>${esc(c)}</t></is></c>`).join('')}</row>`).join('');
  const f = (t: string) => strToU8(X + t), ns = 'http://schemas.openxmlformats.org/';
  return zipSync({
    '[Content_Types].xml': f(`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`),
    '_rels/.rels': f(`<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="r1" Type="${ns}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    'xl/workbook.xml': f(`<workbook xmlns="${ns}spreadsheetml/2006/main" xmlns:r="${ns}officeDocument/2006/relationships"><sheets><sheet name="Transactions" sheetId="1" r:id="r1"/></sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': f(`<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="r1" Type="${ns}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="r2" Type="${ns}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    'xl/styles.xml': f(`<styleSheet xmlns="${ns}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf xfId="0" fontId="1" applyFont="1"/></cellXfs></styleSheet>`),
    'xl/worksheets/sheet1.xml': f(`<worksheet xmlns="${ns}spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="11" width="18" customWidth="1"/></cols><sheetData>${data}</sheetData><autoFilter ref="A1:K${s.transactions.length + 1}"/></worksheet>`),
  });
}
