/// <reference types="node" />
import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import { expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { sqlRepo, type Sql } from '../src/data/repo';
import { emptyState, ingest } from '../src/core/pipeline';
import { CATEGORIES } from '../src/core/categories';
import { sampleMessages } from '../src/core/sample';
import { open, seal } from '../src/core/backup';
import { toCsv, toXlsx } from '../src/core/export';
const NOW = new Date(2026, 11, 22, 22).getTime(), full = () => { const s = { ...emptyState(), categories: [...CATEGORIES] }; ingest(s, sampleMessages(NOW), 'AED', true); return s; };
const sql = (d: DatabaseSync): Sql => ({ run: async (q, a = []) => { d.prepare(q).run(...a); }, all: async (q, a = []) => d.prepare(q).all(...a) as Record<string, unknown>[], tx: async f => { d.exec('BEGIN'); try { await f(); d.exec('COMMIT'); } catch (e) { d.exec('ROLLBACK'); throw e; } } });
it('saves to SQLite, reloads the same data, writes only changes and wipes', async () => {
  const d = new DatabaseSync(':memory:'), r = await sqlRepo(sql(d)), s = full(); await r.load(); await r.save(s);
  const again = await (await sqlRepo(sql(d))).load(); expect(again.transactions).toEqual(s.transactions); expect(again.accounts).toEqual(s.accounts);
  s.transactions[0].note = "it's 100%"; s.transactions.pop(); await r.save(s); const id = (a: { id: string }, b: { id: string }) => a.id < b.id ? -1 : 1; expect((await r.load()).transactions.sort(id)).toEqual([...s.transactions].sort(id));
  await r.wipe(); expect((await r.load()).transactions).toHaveLength(0);
});
it('encrypts a backup and refuses a wrong passphrase or a changed file', async () => {
  const s = full(), f = await seal(s, { base: 'AED' }, 'correct horse battery', n => new Uint8Array(randomBytes(n)));
  expect(Buffer.from(f).includes(Buffer.from('Talabat'))).toBe(false); expect((await open(f, 'correct horse battery')).state).toEqual(s);
  await expect(open(f, 'wrong passphrase')).rejects.toThrow('Wrong passphrase'); f[90] ^= 1; await expect(open(f, 'correct horse battery')).rejects.toThrow();
  await expect(seal(s, {}, 'short', n => new Uint8Array(n))).rejects.toThrow('10 characters');
}, 20000);
it('exports CSV and Excel without live formulas', () => {
  const s = full(); s.transactions[0].merchant = '=HYPERLINK("http://x")'; const csv = toCsv(s, 'AED'); expect(csv.split('\r\n')).toHaveLength(s.transactions.length + 1); expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
  const z = unzipSync(toXlsx(s, 'AED')); expect(strFromU8(z['xl/worksheets/sheet1.xml'])).toContain("'=HYPERLINK");
});
