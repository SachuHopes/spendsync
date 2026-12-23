import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Bell, ChevronLeft, ChevronRight, CircleAlert, Eye, EyeOff, Plus, UserRound } from 'lucide-react-native';
import { Bar, Btn, BRAND, Card, Calendar, Chips, CITRON, Empty, IconBtn, INK, Item, Logo, Money, Press, Rise, Row, Screen, Section, T, Tile, TxRow, catOf, confirm, dayName, mask, say, useNav, useTheme } from '../ui/kit';
import { Bars, Flow, type Part } from '../ui/charts';
import { budgetUse, byCategory, cardUse, months, previous, range, summary, upcoming, within, type Range, type RangeKind } from '../core/analytics';
import { format } from '../core/money';
import type { Account } from '../core/types';
import { clearSample, settings, useApp } from '../store';

export const KINDS: [RangeKind, string][] = [['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year'], ['custom', 'Custom']];
export function rangeName(r: Range): string {
  const f = (t: number, o: Intl.DateTimeFormatOptions) => new Date(t).toLocaleDateString('en-GB', o);
  if (r.kind === 'day') return dayName(r.from); if (r.kind === 'month') return f(r.from, { month: 'long', year: 'numeric' }); if (r.kind === 'year') return f(r.from, { year: 'numeric' });
  return `${f(r.from, { day: 'numeric', month: 'short' })} to ${f(r.to - 1, { day: 'numeric', month: 'short' })}`;
}
/** One shared period, so Home and Insights always show the same dates. */
let shared: Range = range('month', Date.now()); const subs = new Set<(r: Range) => void>();
export function usePeriod() { const [r, set] = useState(shared); React.useEffect(() => { subs.add(set); set(shared); return () => { subs.delete(set); }; }, []); return [r, (x: Range) => { shared = x; subs.forEach(f => f(x)); }] as const; }
export function Period({ r, set, brand }: { r: Range; set: (r: Range) => void; brand?: boolean }) {
  const t = useTheme(), nav = useNav(), now = Date.now(), fg = brand ? '#fff' : t.ink, bg = brand ? '#ffffff24' : t.soft;
  return <View style={{ gap: 12 }}><Chips onBrand={brand} items={KINDS} value={r.kind} onChange={k => (k === 'custom' ? nav.navigate('Dates') : set(range(k, now)))} />
    <Row style={{ justifyContent: 'space-between' }}>{r.kind === 'custom' ? <View style={{ width: 44 }} /> : <IconBtn icon={ChevronLeft} label="Earlier" tint={fg} bg={bg} onPress={() => set(range(r.kind, r.from, -1))} />}<T v="b" c={fg}>{rangeName(r)}</T>{r.kind === 'custom' ? <View style={{ width: 44 }} /> : r.to <= now ? <IconBtn icon={ChevronRight} label="Later" tint={fg} bg={bg} onPress={() => set(range(r.kind, r.from, 1))} /> : <View style={{ width: 44 }} />}</Row></View>;
}
export function Dates() {
  const [r, set] = usePeriod(), nav = useNav(), [a, setA] = useState(r.from), [b, setB] = useState<number | undefined>(r.to - 1), t = useTheme();
  return <Screen title="Choose dates" intro={b ? rangeName({ kind: 'custom', from: a, to: b + 1 }) : 'Now tap the last day.'} footer={<Btn title="Show these dates" disabled={!b} onPress={() => { const e = new Date(b!); set({ kind: 'custom', from: a, to: new Date(e.getFullYear(), e.getMonth(), e.getDate() + 1).getTime() }); nav.goBack(); }} />}><Calendar from={a} to={b} max={Date.now()} onPick={x => { if (b || x < a) { setA(x); setB(undefined); } else setB(x); }} /><T v="s" c={t.mute} style={{ marginTop: 12 }}>Tap the first day, then the last.</T></Screen>;
}
export function AccountCard({ a, wide }: { a: Account; wide?: boolean }) {
  const nav = useNav(), credit = a.type === 'credit', u = cardUse(a), t = useTheme(), look: Record<string, [string, string]> = { credit: [INK, '#fff'], bank: ['#CFE4FF', INK], debit: ['#CFE4FF', INK], wallet: ['#D3F5E1', INK], cash: ['#FFE9A8', INK], instalment: ['#FFD9CC', INK] }, [bg, fg] = look[a.type];
  return <Press onPress={() => nav.navigate('Account', { id: a.id })} label={`${a.name} ${a.last4 ?? ''}`} style={{ width: wide ? undefined : 232 }}><View style={{ borderRadius: 26, padding: 18, minHeight: 148, backgroundColor: bg, borderWidth: t.dark && credit ? 1 : 0, borderColor: t.line, justifyContent: 'space-between' }}>
    <View><T v="b" c={fg} lines={1}>{a.name}</T><T v="s" c={fg}>{a.last4 ? '•••• ' + a.last4 : { wallet: 'Wallet', cash: 'Cash', instalment: 'Pay in parts' }[a.type as 'cash'] ?? ''}</T></View>
    <View style={{ gap: 6 }}><T v="s" c={fg}>{credit ? 'Outstanding on last statement' : a.type === 'instalment' ? 'Next instalment' : 'Last known balance'}</T>{(credit || a.type === 'instalment' ? a.outstandingMinor : a.balanceMinor) == null ? <T v="b" c={fg}>Not in your messages yet</T> : <Money v="big" c={fg} cur={a.currency} minor={(credit || a.type === 'instalment' ? a.outstandingMinor : a.balanceMinor)!} />}
      {u != null && <><Bar h={7} ratio={u} color={CITRON} track="#ffffff30" /><T v="s" c={fg}>{Math.round(u * 100)}% of limit used</T></>}</View></View></Press>;
}
export const Delta = ({ now, was, word }: { now: number; was: number; word: string }) => { if (!was) return null; const p = Math.round((now - was) / was * 100); return <T v="s" c="#fff">{p === 0 ? 'About the same as ' : `${Math.abs(p)}% ${p > 0 ? 'more' : 'less'} than `}{word}</T>; };
export default function Home() {
  const { data, set, v } = useApp(), nav = useNav(), i = useSafeAreaInsets(), t = useTheme(), [r, setR] = usePeriod(), now = Date.now(), [sel, setSel] = useState(5);
  const x = useMemo(() => {
    const l = data.transactions.filter(within(r)), s = summary(l, set), pr = previous(r), cut = pr.from + (Math.min(now, r.to) - r.from), p = summary(data.transactions.filter(z => z.at >= pr.from && z.at < Math.min(pr.to, cut)), set), c = byCategory(l, set), top = c.slice(0, 4), rest = c.slice(4).reduce((a, b) => a + b.total, 0);
    const parts: Part[] = top.map(q => ({ key: q.key, name: catOf(q.key).name.split(' ')[0], color: catOf(q.key).color, value: q.total })); if (rest > 0) parts.push({ key: '_rest', name: 'The rest', color: '#AEB8D0', value: rest });
    return { l: [...l].sort((a, b) => b.at - a.at), s, p, parts, mon: months(data.transactions, now, 6, set), due: upcoming(data, now).slice(0, 3), review: data.transactions.filter(z => z.review).length };
  }, [v, r]);
  const all = data.budgets.find(b => !b.category), use = all && budgetUse(all, data.transactions, now, set), money = (n: number) => mask(format(n, set.base));
  return <View style={{ flex: 1, backgroundColor: t.bg }}><StatusBar style="light" /><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 96 }}>
    <View style={{ backgroundColor: BRAND, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, paddingTop: i.top + 10, paddingHorizontal: 20, paddingBottom: 24 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: -600, height: 600, backgroundColor: BRAND }} />
      <Row style={{ justifyContent: 'space-between', marginBottom: 14 }}><Row gap={8}><Logo size={30} /><T v="b" c="#fff">SpendSync</T></Row><Row gap={8}><IconBtn icon={set.hide ? EyeOff : Eye} label={set.hide ? 'Show amounts' : 'Hide amounts'} tint="#fff" bg="#ffffff24" onPress={() => { settings({ hide: !set.hide }); }} /><IconBtn icon={Bell} label="Notifications" tint="#fff" bg="#ffffff24" badge={data.alerts.some(a => !a.read)} onPress={() => nav.navigate('Alerts')} /><IconBtn icon={UserRound} label="Profile and settings" tint="#fff" bg="#ffffff24" onPress={() => nav.navigate('Settings')} /></Row></Row>
      <Period brand r={r} set={setR} />
      <View style={{ marginTop: 18 }}><T c="#fff">Spent</T><Money v="hero" c="#fff" minor={x.s.expense} /><Delta now={x.s.expense} was={x.p.expense} word={r.kind === 'custom' ? 'the days before' : `the same point ${{ day: 'yesterday', week: 'last week', month: 'last month', year: 'last year' }[r.kind]}`} /></View>
      <View style={{ marginTop: 20 }}>{x.parts.length ? <Flow income={x.s.income} parts={x.parts} base={set.base} onOpen={k => nav.navigate(k === '_rest' ? 'Insights' : 'Activity', { cat: k })} /> : <T c="#fff" style={{ paddingVertical: 26 }}>No spending in this period.</T>}</View>
      <Row style={{ marginTop: 20 }} gap={10}>{([['Money in', x.s.income], [x.s.net >= 0 ? 'Kept' : 'Overspent', Math.abs(x.s.net)]] as const).map(([n, m]) => <View key={n} style={{ flex: 1, backgroundColor: '#ffffff1f', borderRadius: 20, padding: 14 }}><T v="s" c="#fff">{n}</T><Money v="h2" c="#fff" minor={m} /></View>)}</Row>
      {x.s.unconverted > 0 && <T v="s" c="#fff" style={{ marginTop: 10 }}>{x.s.unconverted} in another currency left out until a rate is found.</T>}
    </View>
    <View style={{ paddingHorizontal: 20 }}><Rise>
      {set.sample && <Card style={{ marginTop: 16, backgroundColor: t.warn }}><T v="b">Sample data</T><T v="s">Made-up messages, read by the real engine.</T><Btn kind="soft" title="Clear and use my own" style={{ marginTop: 10 }} onPress={() => confirm('Remove all sample entries?', 'Remove sample data', async () => { await clearSample(); say('Sample data removed'); nav.navigate('Sync'); })} /></Card>}
      {x.review > 0 && <Card style={{ marginTop: 14 }} onPress={() => nav.navigate('Activity', { review: true })} label={`${x.review} entries to check`}><Row><CircleAlert size={24} color={t.bad} /><View style={{ flex: 1 }}><T v="b">{x.review} {x.review === 1 ? 'entry needs' : 'entries need'} a look</T><T v="s" c={t.mute}>Your answer teaches SpendSync for next time.</T></View><ChevronRight size={20} color={t.mute} /></Row></Card>}
      <Section title="Accounts and cards" action="See all" onAction={() => nav.navigate('Accounts')}>{data.accounts.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }}>{[...data.accounts].sort((a, b) => Number(b.type === 'credit') - Number(a.type === 'credit')).map(a => <AccountCard key={a.id} a={a} />)}</ScrollView> : <Empty art="card" title="No accounts yet" text="They appear when a bank message mentions one, or you can add them." action="Add an account" onAction={() => nav.navigate('AccountEdit')} />}</Section>
      {use && <Section title="This month’s budget" action="Budgets" onAction={() => nav.navigate('Plan')}><Card><Row style={{ justifyContent: 'space-between', marginBottom: 10 }}><T v="b">{use.left >= 0 ? `${money(use.left)} left` : `${money(-use.left)} over`}</T><T v="s" c={t.mute}>of {money(all!.limitMinor)}</T></Row><Bar ratio={use.ratio} color={use.ratio >= 1 ? t.bad : use.ratio > 0.8 ? '#FFA03A' : t.dark ? '#7F93FF' : BRAND} /></Card></Section>}
      <Section title="Coming up" action="Bills" onAction={() => nav.navigate('Bills')}>{x.due.length ? x.due.map((d, k) => <Item key={d.id} last={k === x.due.length - 1} left={<Tile k={d.category === 'card' ? 'card' : catOf(d.category).art} color={d.category === 'card' ? BRAND : catOf(d.category).color} />} title={d.name} sub={`${d.dueAt < now - 864e5 ? 'Was due ' : ''}${dayName(d.dueAt)}${d.estimated ? ' · estimated' : ''}`} right={<Money minor={d.amountMinor} cur={d.currency} />} />) : <T c={t.mute}>Nothing due in the next few weeks.</T>}</Section>
      <Section title="Last six months"><Card><Row style={{ justifyContent: 'space-between', marginBottom: 12 }}><View><T v="s" c={t.mute}>In, {x.mon[sel].label}</T><Money minor={x.mon[sel].income} c={t.good} /></View><View style={{ alignItems: 'flex-end' }}><T v="s" c={t.mute}>Out, {x.mon[sel].label}</T><Money minor={x.mon[sel].expense} /></View></Row><Bars both data={x.mon} base={set.base} sel={sel} onSel={setSel} height={120} /></Card></Section>
      <Section title="Latest" action="See all" onAction={() => nav.navigate('Activity', {})}>{x.l.length ? x.l.slice(0, 6).map((z, k) => <TxRow key={z.id} x={z} last={k === Math.min(5, x.l.length - 1)} />) : <Empty title="Nothing here yet" text="Connect a source or add your first entry." action="Add an entry" onAction={() => nav.navigate('Add')} />}</Section>
    </Rise></View>
  </ScrollView><Press onPress={() => nav.navigate('Add')} label="Add an entry" style={{ position: 'absolute', right: 18, bottom: 18 }}><View style={{ width: 60, height: 60, borderRadius: 22, backgroundColor: CITRON, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: INK }}><Plus size={28} color={INK} strokeWidth={2.6} /></View></Press></View>;
}
