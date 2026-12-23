import { useSyncExternalStore } from 'react';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import type { Alert, State, Transaction } from './core/types';
import { emptyState, ingest, messageKey, type Hint, type IngestReport } from './core/pipeline';
import { parse } from './core/parsers/parse';
import { CATEGORIES } from './core/categories';
import { convert, fxKey, isoDay } from './core/fx';
import { budgetUse, upcoming, DAY } from './core/analytics';
import { format } from './core/money';
import { SAMPLE_AED, sampleMessages } from './core/sample';
import type { RawMessage } from './core/types';
import type { Repo } from './data/repo';
import { openRepo, random, secure } from './services/platform';
import * as device from './services/device';
import * as mail from './services/mail';
import * as online from './services/online';
import { clearNotify, push } from './services/notify';

export interface Mailbox { on: boolean; lastAt: number | null; error: string | null }
export interface Settings {
  onboarded: boolean; name: string; base: string; theme: 'auto' | 'light' | 'dark';
  sms: boolean; smsFrom: number; smsLast: number | null; alerts: boolean; gmail: Mailbox; outlook: Mailbox; mailFrom: number;
  pin: boolean; biometric: boolean; lockAfter: number; hide: boolean; atmIsSpending: boolean; aiMessages: boolean; aiAsk: boolean; reminders: boolean; background: boolean; sample: boolean;
}
const box = (): Mailbox => ({ on: false, lastAt: null, error: null });
const DEFAULTS: Settings = { onboarded: false, name: '', base: 'AED', theme: 'auto', sms: false, smsFrom: 90, smsLast: null, alerts: false, gmail: box(), outlook: box(), mailFrom: 90, pin: false, biometric: false, lockAfter: 60, hide: false, atmIsSpending: true, aiMessages: false, aiAsk: false, reminders: false, background: true, sample: false };

export interface App { ready: boolean; error: string | null; locked: boolean; busy: string | null; report: IngestReport | null; data: State; set: Settings; v: number }
let app: App = { ready: false, error: null, locked: true, busy: null, report: null, data: emptyState(), set: DEFAULTS, v: 0 };
const subs = new Set<() => void>(); let repo: Repo | null = null;
const emit = (p: Partial<App> = {}) => { app = { ...app, ...p, v: app.v + 1 }; subs.forEach(f => f()); };
export const useApp = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => app, () => app);
export const getApp = () => app;

let booting: Promise<void> | null = null;
export const boot = () => (booting ??= (async () => {
  try {
    const raw = await secure.get('settings'), set: Settings = { ...DEFAULTS, ...(raw ? JSON.parse(raw) : {}) };
    repo = await openRepo(); const data = await repo.load();
    for (const c of CATEGORIES) if (!data.categories.some(x => x.id === c.id)) data.categories.push({ ...c });
    emit({ ready: true, error: null, data, set, locked: set.pin });
  } catch (e) { booting = null; emit({ error: (e as Error).message }); throw e; }
})());
export async function settings(p: Partial<Settings>) { emit({ set: { ...app.set, ...p } }); await secure.set('settings', JSON.stringify(app.set)); }

/** Every change goes through here: edit, show, then save. If saving fails, the stored version comes back. */
export async function change(f: (s: State) => void) {
  f(app.data); checkBudgets(app.data); emit({ data: { ...app.data } });
  try { await repo?.save(app.data); } catch { if (repo) emit({ data: await repo.load() }); throw new Error('Could not save. Your last change was undone.'); }
}
export function rebase(s: State, base: string) { for (const t of s.transactions) { const c = convert(t.amountMinor, t.currency, base, t.at, s.fx); t.baseMinor = c?.minor ?? null; t.rate = c?.rate ?? null; } }
export async function setBase(base: string) { const old = app.set.base; await settings({ base }); await change(s => { rebase(s, base); for (const b of s.budgets) { const c = convert(b.limitMinor, old, base, Date.now(), s.fx); if (c) b.limitMinor = c.minor; } }); await rates(); }
async function rates() {
  if (app.set.sample) return;
  const got = await online.fetchRates(app.data.transactions, app.set.base, app.data.fx);
  if (got.length) await change(s => { s.fx.push(...got); rebase(s, app.set.base); });
}
function alert(s: State, a: Omit<Alert, 'at' | 'read'>, tell = true) {
  if (s.alerts.some(x => x.id === a.id)) return;
  s.alerts.push({ ...a, at: Date.now(), read: false }); if (tell && app.set.reminders) push(a.id, a.title, a.body).catch(() => {});
}
function checkBudgets(s: State) {
  const now = Date.now(), m = isoDay(now).slice(0, 7);
  for (const b of s.budgets) {
    const u = budgetUse(b, s.transactions, now, app.set), name = b.category ? s.categories.find(c => c.id === b.category)?.name ?? 'Category' : 'Monthly';
    if (u.ratio >= 1) alert(s, { id: `b100:${b.id}:${m}`, kind: 'budget', title: `${name} budget used up`, body: `${format(u.used, app.set.base)} spent of ${format(b.limitMinor, app.set.base)}.` });
    else if (u.ratio >= 0.8) alert(s, { id: `b80:${b.id}:${m}`, kind: 'budget', title: `${name} budget at ${Math.round(u.ratio * 100)}%`, body: `${format(u.left, app.set.base)} left this month.` });
  }
  for (const d of upcoming(s, now, 3)) alert(s, { id: `due:${d.id}:${isoDay(d.dueAt)}`, kind: 'bill', title: `${d.name} is due soon`, body: `${format(d.amountMinor, d.currency)}${d.estimated ? ', estimated from past payments' : ''}.` }, false);
}
export async function planReminders() {
  await clearNotify(); if (!app.set.reminders) return;
  for (const d of upcoming(app.data, Date.now()).slice(0, 30)) { const at = new Date(d.dueAt - DAY).setHours(9, 0, 0, 0); if (at > Date.now()) await push('rem:' + d.id, `${d.name} is due tomorrow`, 'Open SpendSync for the amount.', at); }
}

async function take(messages: RawMessage[], sample = false) {
  const hints = new Map<string, Hint>();
  if (app.set.aiMessages && online.AI_URL && !sample) for (const m of messages.slice(-40)) {
    const p = parse(m); if (p.type === 'transaction' && (p.data.confidence < 0.7 || p.data.merchant === 'Unknown')) try { hints.set(messageKey(m), await online.aiHint(m)); } catch { break; }
  }
  let r!: IngestReport;
  await change(s => { r = ingest(s, messages, app.set.base, sample, hints); if (r.review && !sample) alert(s, { id: `rev:${isoDay(Date.now())}`, kind: 'review', title: 'Some entries need a look', body: `${r.review} waiting in Activity.` }, false); });
  emit({ report: r }); return r;
}
let running: Promise<void> | null = null;
/** Runs every connected source. One failing source never stops the others. */
export const sync = (why: 'manual' | 'open' | 'background' = 'manual') => (running ??= (async () => {
  try {
    const now = Date.now();
    if (why === 'manual') emit({ busy: 'Syncing' });
    if (app.set.sms || app.set.alerts) await device.drain(async m => { await take(m); });
    if (app.set.sms && device.smsGranted()) { const since = app.set.smsLast ? app.set.smsLast - 2 * DAY : now - app.set.smsFrom * DAY; await take(await device.readSms(since)); await settings({ smsLast: now }); }
    for (const p of ['gmail', 'outlook'] as const) {
      const b = app.set[p]; if (!b.on || (why === 'open' && b.lastAt && now - b.lastAt < 6 * 36e5)) continue;
      try { const r = await mail.fetchMail(p, b.lastAt ? b.lastAt - DAY : now - app.set.mailFrom * DAY); await take(r.messages); await settings({ [p]: { on: true, lastAt: now, error: r.more ? 'Only the newest 200 messages were read this time.' : null } }); }
      catch (e) { await settings({ [p]: { ...b, error: (e as Error).message } }); }
    }
    await rates(); await planReminders();
  } finally { running = null; if (app.busy) emit({ busy: null }); }
})());

export async function loadSample() {
  emit({ busy: 'Preparing sample data' });
  const now = Date.now(), m = sampleMessages(now); await settings({ sample: true, base: 'AED' });
  await change(s => { for (let i = 0; i < 230; i++) for (const c in SAMPLE_AED) s.fx.push({ id: fxKey(c, 'AED', now - i * DAY), rate: SAMPLE_AED[c] }); });
  await take(m, true);
  await change(s => {
    const card = s.accounts.find(a => a.type === 'credit'); if (card) { card.limitMinor = 3000000; }
    s.budgets.push({ id: 'all', category: null, limitMinor: 1300000 }, { id: 'food', category: 'food', limitMinor: 60000 }, { id: 'groceries', category: 'groceries', limitMinor: 110000 }, { id: 'transport', category: 'transport', limitMinor: 40000 });
    s.goals.push({ id: 'g1', name: 'Trip to Kerala', art: 'travel', targetMinor: 900000, savedMinor: 540000, by: new Date(new Date().getFullYear() + 1, 3, 1).getTime() }, { id: 'g2', name: 'Emergency fund', art: 'insurance', targetMinor: 3000000, savedMinor: 1150000, by: null });
  });
  emit({ busy: null });
}
export async function clearSample() {
  await change(s => { s.transactions = s.transactions.filter(t => !t.sample); s.accounts = s.accounts.filter(a => !a.sample); s.bills = s.bills.filter(b => !b.sample); s.budgets = []; s.goals = []; s.alerts = []; s.rules = []; s.seen = []; s.fx = []; });
  await settings({ sample: false }); emit({ report: null });
}
export async function wipe() {
  for (const p of ['gmail', 'outlook'] as const) if (app.set[p].on) await mail.disconnect(p);
  device.setSource('sms', false); device.setSource('notification', false); await device.clearQueue(); await clearNotify(); await repo?.wipe();
  for (const k of ['settings', 'pin', 'tries']) await secure.del(k);
  emit({ data: { ...emptyState(), categories: CATEGORIES.map(c => ({ ...c })) }, set: { ...DEFAULTS, gmail: box(), outlook: box() }, locked: false, report: null });
}

/* ---- PIN: stored only as a salted scrypt hash in secure storage. Wrong tries cost more and more time. ---- */
const hex = (b: Uint8Array) => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const digest = async (pin: string, salt: string) => hex(await scryptAsync(pin, salt, { N: 2 ** 14, r: 8, p: 1, dkLen: 32 }));
export async function setPin(pin: string | null) {
  if (!pin) { await secure.del('pin'); await settings({ pin: false, biometric: false }); return; }
  const salt = hex(random(16)); await secure.set('pin', salt + ':' + await digest(pin, salt)); await secure.del('tries'); await settings({ pin: true });
}
export async function tryPin(pin: string): Promise<{ ok: boolean; wait: number }> {
  const t = JSON.parse((await secure.get('tries')) ?? '{"n":0,"until":0}') as { n: number; until: number };
  if (Date.now() < t.until) return { ok: false, wait: t.until - Date.now() };
  const [salt, want] = ((await secure.get('pin')) ?? ':').split(':');
  if (want && (await digest(pin, salt)) === want) { await secure.del('tries'); emit({ locked: false }); return { ok: true, wait: 0 }; }
  const n = t.n + 1, wait = n >= 5 ? Math.min(3600e3, 30e3 * 2 ** (n - 5)) : 0; await secure.set('tries', JSON.stringify({ n, until: Date.now() + wait })); return { ok: false, wait };
}
export const unlock = () => emit({ locked: false });
export const lock = () => { if (app.set.pin) emit({ locked: true }); };
export async function restore(data: State, set: Partial<Settings>) {
  await change(s => { for (const k of Object.keys(s) as (keyof State)[]) (s[k] as unknown[]) = Array.isArray(data[k]) ? data[k] : []; });
  await settings({ base: set.base ?? app.set.base, name: set.name ?? app.set.name, atmIsSpending: set.atmIsSpending ?? true, sample: !!set.sample, onboarded: true });
}
export const tx = (id: string): Transaction | undefined => app.data.transactions.find(t => t.id === id);
