import type { State } from '../core/types';
import { emptyState } from '../core/pipeline';
import { decode, encode, MIGRATIONS, TABLES, upsert } from './schema';
type V = string | number | null;
export interface Sql { run(sql: string, args?: V[]): Promise<void>; all(sql: string, args?: V[]): Promise<Record<string, unknown>[]>; tx(f: () => Promise<void>): Promise<void> }
export interface Repo { load(): Promise<State>; save(s: State): Promise<void>; wipe(): Promise<void> }
const KEYS = Object.keys(TABLES) as (keyof State)[];

export async function sqlRepo(db: Sql): Promise<Repo> {
  const v = Number((await db.all('PRAGMA user_version'))[0]?.user_version ?? 0);
  for (let i = v; i < MIGRATIONS.length; i++) await db.tx(async () => { for (const m of MIGRATIONS[i]) await db.run(m); await db.run(`PRAGMA user_version = ${i + 1}`); });
  /** What is on disk, so a save writes only the rows that changed. */
  const disk = Object.fromEntries(KEYS.map(k => [k, new Map<string, string>()])) as Record<keyof State, Map<string, string>>;
  let queue: Promise<unknown> = Promise.resolve();
  const inLine = <T>(f: () => Promise<T>) => { const p = queue.then(f, f); queue = p.catch(() => {}); return p; };
  return {
    load: () => inLine(async () => {
      const s = emptyState() as unknown as Record<string, unknown[]>;
      for (const k of KEYS) { s[k] = (await db.all(`SELECT * FROM "${k}"`)).map(r => decode(k, r)); disk[k] = new Map((s[k] as { id: string }[]).map(r => [r.id, JSON.stringify(encode(k, r))])); }
      return s as unknown as State;
    }),
    save: s => {
      const want = KEYS.map(k => [k, new Map((s[k] as { id: string }[]).map(r => [r.id, JSON.stringify(encode(k, r as unknown as Record<string, unknown>))]))] as const);
      return inLine(async () => {
        await db.tx(async () => {
          for (const [k, now] of want) {
            for (const [id, row] of now) if (disk[k].get(id) !== row) await db.run(upsert(k), JSON.parse(row));
            for (const id of disk[k].keys()) if (!now.has(id)) await db.run(`DELETE FROM "${k}" WHERE id = ?`, [id]);
          }
        });
        for (const [k, now] of want) disk[k] = now;
      });
    },
    wipe: () => inLine(async () => { await db.tx(async () => { for (const k of KEYS) await db.run(`DELETE FROM "${k}"`); }); for (const k of KEYS) disk[k].clear(); await db.run('VACUUM'); }),
  };
}
