/** One place for the database layout. Column types: json is stored as text, bool as 0/1. */
import type { State } from '../core/types';
type Col = 'TEXT' | 'INTEGER' | 'REAL' | 'json' | 'bool';
export const TABLES: { [K in keyof State]: Record<string, Col> } = {
  transactions: { id: 'TEXT', kind: 'TEXT', direction: 'TEXT', amountMinor: 'INTEGER', currency: 'TEXT', baseMinor: 'INTEGER', rate: 'REAL', merchant: 'TEXT', category: 'TEXT', accountId: 'TEXT', at: 'INTEGER', hasTime: 'bool', ref: 'TEXT', confidence: 'REAL', review: 'TEXT', linkedId: 'TEXT', evidence: 'json', note: 'TEXT', edited: 'bool', sample: 'bool' },
  accounts: { id: 'TEXT', name: 'TEXT', bank: 'TEXT', type: 'TEXT', last4: 'TEXT', currency: 'TEXT', balanceMinor: 'INTEGER', balanceAt: 'INTEGER', limitMinor: 'INTEGER', outstandingMinor: 'INTEGER', minDueMinor: 'INTEGER', statementDay: 'INTEGER', dueAt: 'INTEGER', sample: 'bool' },
  categories: { id: 'TEXT', name: 'TEXT', art: 'TEXT', color: 'TEXT', custom: 'bool' },
  rules: { id: 'TEXT', match: 'TEXT', category: 'TEXT', learned: 'bool' },
  budgets: { id: 'TEXT', category: 'TEXT', limitMinor: 'INTEGER' },
  goals: { id: 'TEXT', name: 'TEXT', art: 'TEXT', targetMinor: 'INTEGER', savedMinor: 'INTEGER', by: 'INTEGER' },
  bills: { id: 'TEXT', name: 'TEXT', amountMinor: 'INTEGER', currency: 'TEXT', dueAt: 'INTEGER', every: 'TEXT', category: 'TEXT', paid: 'bool', sample: 'bool' },
  alerts: { id: 'TEXT', at: 'INTEGER', title: 'TEXT', body: 'TEXT', kind: 'TEXT', read: 'bool' },
  fx: { id: 'TEXT', rate: 'REAL' },
  seen: { id: 'TEXT', at: 'INTEGER' },
};
export const VERSION = 1;
const q = (s: string) => `"${s}"`;
/** Add a new entry for each version. Never edit one that has shipped. */
export const MIGRATIONS: string[][] = [[
  ...Object.entries(TABLES).map(([t, c]) => `CREATE TABLE IF NOT EXISTS ${q(t)} (${Object.entries(c).map(([n, k]) => `${q(n)} ${k === 'json' ? 'TEXT' : k === 'bool' ? 'INTEGER' : k}${n === 'id' ? ' PRIMARY KEY NOT NULL' : ''}`).join(', ')})`),
  'CREATE INDEX IF NOT EXISTS tx_at ON transactions("at")', 'CREATE INDEX IF NOT EXISTS tx_account ON transactions("accountId")', 'CREATE INDEX IF NOT EXISTS tx_category ON transactions("category")',
]];
export const names = (t: keyof State) => Object.keys(TABLES[t]);
export const upsert = (t: keyof State) => `INSERT OR REPLACE INTO ${q(t)} (${names(t).map(q).join(',')}) VALUES (${names(t).map(() => '?').join(',')})`;
export const encode = (t: keyof State, r: Record<string, unknown>) => Object.entries(TABLES[t]).map(([n, k]) => { const v = r[n]; return v == null ? null : k === 'json' ? JSON.stringify(v) : k === 'bool' ? (v ? 1 : 0) : (v as string | number); });
export const decode = (t: keyof State, r: Record<string, unknown>) => Object.fromEntries(Object.entries(TABLES[t]).map(([n, k]) => [n, r[n] == null ? null : k === 'json' ? JSON.parse(r[n] as string) : k === 'bool' ? !!r[n] : r[n]]));
