import React, { useState } from 'react';
import { View } from 'react-native';
import { Pencil, Plus } from 'lucide-react-native';
import { Bar, Btn, BRAND, Card, Chips, Empty, Field, IconBtn, Item, Money, Row, Screen, Section, T, TxRow, confirm, dayName, say, useNav, useTheme } from '../ui/kit';
import { AccountCard, Period, usePeriod } from './Home';
import { cardUse, summary, within } from '../core/analytics';
import { CURRENCIES, parseNumber, toMajor, toMinor } from '../core/money';
import { newId } from '../core/text';
import type { Account as A, AccountType } from '../core/types';
import { change, useApp } from '../store';
type P = { route: { params?: Record<string, unknown> } };
const GROUPS: [string, AccountType[]][] = [['Credit cards', ['credit']], ['Bank accounts and debit cards', ['bank', 'debit']], ['Wallets and cash', ['wallet', 'cash']], ['Pay in parts', ['instalment']]];
export function Accounts() {
  const { data } = useApp(), nav = useNav(), t = useTheme();
  return <Screen title="Accounts and cards" intro="Balances come from your latest bank message, so they can be behind." right={<IconBtn icon={Plus} label="Add an account" onPress={() => nav.navigate('AccountEdit')} />}>{data.accounts.length ? GROUPS.map(([n, k]) => { const l = data.accounts.filter(a => k.includes(a.type)); return l.length ? <View key={n} style={{ marginBottom: 22, gap: 10 }}><T v="h2">{n}</T>{l.map(a => <AccountCard key={a.id} a={a} wide />)}</View> : null; }) : <Empty art="card" title="No accounts yet" text="They appear when a bank message mentions one." action="Add an account" onAction={() => nav.navigate('AccountEdit')} />}<T v="s" c={t.mute}>Only the last four digits are ever saved.</T></Screen>;
}
export function Account({ route }: P) {
  const { data, set } = useApp(), nav = useNav(), t = useTheme(), [r, setR] = usePeriod(), a = data.accounts.find(x => x.id === route.params?.id);
  if (!a) return <Screen title="Account"><Empty art="card" title="This account was removed" text="" /></Screen>;
  const l = data.transactions.filter(x => x.accountId === a.id && within(r)(x)).sort((x, y) => y.at - x.at), s = summary(l, set), u = cardUse(a), credit = a.type === 'credit';
  const facts: [string, React.ReactNode][] = [...(credit ? [['Available limit', a.balanceMinor == null ? 'Not known' : <Money key="b" minor={a.balanceMinor} cur={a.currency} />], ['Total limit', a.limitMinor == null ? 'Add it to see usage' : <Money key="l" minor={a.limitMinor} cur={a.currency} />], ['Minimum due', a.minDueMinor == null ? 'Not known' : <Money key="m" minor={a.minDueMinor} cur={a.currency} />], ['Statement', a.statementDay ? `Around day ${a.statementDay}` : 'Not known']] as [string, React.ReactNode][] : []), ...(credit || a.type === 'instalment' ? [['Payment due', a.dueAt ? dayName(a.dueAt) : 'Not known'] as [string, React.ReactNode]] : []), ...(a.balanceAt ? [['Updated', dayName(a.balanceAt)] as [string, React.ReactNode]] : [])];
  return <Screen title={a.name} right={<IconBtn icon={Pencil} label="Edit account" onPress={() => nav.navigate('AccountEdit', { id: a.id })} />}><AccountCard a={a} wide />
    {facts.length > 0 && <Card style={{ marginTop: 12, paddingVertical: 6 }}>{facts.map(([k, v], i) => <Row key={k} style={{ justifyContent: 'space-between', paddingVertical: 11, borderTopWidth: i ? 1 : 0, borderColor: t.line }}><T c={t.mute}>{k}</T>{typeof v === 'string' ? <T v="b">{v}</T> : v}</Row>)}</Card>}
    {credit && u != null && u > 0.3 && <T v="s" c={t.mute} style={{ marginTop: 10 }}>{Math.round(u * 100)}% of the limit is in use.</T>}
    <View style={{ marginTop: 22 }}><Period r={r} set={setR} /></View><Row style={{ marginTop: 14 }} gap={10}>{([['Spent', s.expense], ['Came in', s.income]] as const).map(([n, m]) => <Card key={n} style={{ flex: 1 }}><T v="s" c={t.mute}>{n}</T><Money minor={m} /></Card>)}</Row>
    <Section title="Entries">{l.length ? l.map((x, i) => <TxRow key={x.id} x={x} last={i === l.length - 1} />) : <T c={t.mute}>None in this period.</T>}</Section></Screen>;
}
const TYPES: [AccountType, string][] = [['bank', 'Bank'], ['credit', 'Credit card'], ['debit', 'Debit card'], ['wallet', 'Wallet'], ['cash', 'Cash'], ['instalment', 'Pay in parts']];
export function AccountEdit({ route }: P) {
  const { data, set } = useApp(), nav = useNav(), t = useTheme(), a = data.accounts.find(x => x.id === route.params?.id), [cur, setCur] = useState(a?.currency ?? set.base), m = (n: number | null | undefined) => (n == null ? '' : String(toMajor(n, cur)));
  const [type, setType] = useState<AccountType>(a?.type ?? 'bank'), [name, setName] = useState(a?.name ?? ''), [l4, setL4] = useState(a?.last4 ?? ''), [bal, setBal] = useState(m(a?.balanceMinor)), [lim, setLim] = useState(m(a?.limitMinor)), [out, setOut] = useState(m(a?.outstandingMinor));
  const num = (s: string) => { const n = parseNumber(s.trim()); return s.trim() && !Number.isNaN(n) ? toMinor(n, cur) : null; };
  const save = async () => { await change(s => { const x: Partial<A> = { type, name: name.trim(), last4: l4 || null, currency: cur, limitMinor: num(lim), outstandingMinor: num(out) }; if (num(bal) !== (a?.balanceMinor ?? null)) { x.balanceMinor = num(bal); x.balanceAt = Date.now(); } if (a) Object.assign(a, x); else s.accounts.push({ id: newId(), bank: name.trim(), balanceMinor: null, balanceAt: null, minDueMinor: null, statementDay: null, dueAt: null, sample: false, ...x } as A); }); nav.goBack(); };
  return <Screen title={a ? 'Edit account' : 'New account'} footer={<Btn title="Save" disabled={!name.trim() || (l4.length > 0 && l4.length < 4)} onPress={save} />}><Chips items={TYPES} value={type} onChange={setType} /><Field label="Name" value={name} onChangeText={setName} maxLength={40} placeholder="Emirates NBD savings" />
    {type !== 'cash' && <Field label="Last four digits only" value={l4} onChangeText={x => setL4(x.replace(/\D/g, '').slice(0, 4))} maxLength={4} keyboardType="number-pad" />}<View style={{ marginTop: 14 }}><Chips items={CURRENCIES.slice(0, 10).map(c => [c, c] as [string, string])} value={cur} onChange={setCur} /></View>
    <Field label={type === 'credit' ? 'Available limit' : 'Balance'} value={bal} onChangeText={setBal} keyboardType="decimal-pad" />{type === 'credit' && <><Field label="Total credit limit" value={lim} onChangeText={setLim} keyboardType="decimal-pad" /><Field label="Outstanding" value={out} onChangeText={setOut} keyboardType="decimal-pad" /></>}
    {a && <Btn kind="bad" title="Remove account" style={{ marginTop: 22 }} onPress={() => confirm('Remove this account? Its entries stay.', 'Remove account', async () => { await change(s => { s.accounts = s.accounts.filter(x => x.id !== a.id); for (const x of s.transactions) if (x.accountId === a.id) x.accountId = null; }); nav.popToTop(); say('Account removed'); })} />}<T v="s" c={t.mute} style={{ marginTop: 14 }}>Never type a full card number, PIN or CVV here.</T></Screen>;
}
