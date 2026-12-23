import React, { useEffect, useMemo, useState } from 'react';
import { SectionList, View } from 'react-native';
import { Plus, Trash2 } from 'lucide-react-native';
import { Art, Btn, Calendar, Card, Chips, Empty, Field, IconBtn, Item, Money, Press, Row, Screen, T, Tile, TxRow, catOf, confirm, dayName, kindLabel, say, useNav, useTheme } from '../ui/kit';
import { convert, isoDay } from '../core/fx';
import { format, parseNumber, toMinor, toMajor, CURRENCIES } from '../core/money';
import { learn, link } from '../core/pipeline';
import { categorise } from '../core/categories';
import { spent } from '../core/analytics';
import { newId } from '../core/text';
import type { Kind, Transaction } from '../core/types';
import { change, getApp, tx, useApp } from '../store';
type P = { route: { params?: Record<string, unknown> } };

export default function Activity({ route }: P) {
  const { data, set, v } = useApp(), nav = useNav(), t = useTheme(), [q, setQ] = useState(''), [f, setF] = useState('all');
  useEffect(() => { const p = route.params; if (p?.review) setF('review'); else if (p?.cat) setF(String(p.cat)); }, [route.params]);
  const sections = useMemo(() => {
    const k = q.trim().toLowerCase(), l = data.transactions.filter(x => (f === 'all' || (f === 'review' ? !!x.review : f === 'in' ? x.direction === 'in' : f === 'move' ? ['transfer', 'card_payment'].includes(x.kind) : x.category === f && x.kind !== 'card_payment')) && (!k || `${x.merchant} ${x.note} ${catOf(x.category).name} ${format(x.amountMinor, x.currency)} ${x.amountMinor / 100}`.toLowerCase().includes(k))).sort((a, b) => b.at - a.at), m = new Map<string, Transaction[]>();
    for (const x of l) { const d = isoDay(x.at); m.set(d, [...(m.get(d) ?? []), x]); }
    return [...m.values()].map(d => ({ key: isoDay(d[0].at), at: d[0].at, total: d.reduce((a, x) => a + spent(x, set), 0), data: d }));
  }, [v, q, f]);
  const n = data.transactions.filter(x => x.review).length, cats = data.categories.filter(c => c.id !== 'income' && data.transactions.some(x => x.category === c.id));
  return <Screen title="Activity" back={false} scroll={false} right={<IconBtn icon={Plus} label="Add an entry" onPress={() => nav.navigate('Add')} />}>
    <Field label="Search" value={q} onChangeText={setQ} placeholder="Shop, note or amount" style={{ marginTop: -6 }} autoCorrect={false} />
    <View style={{ marginTop: 12 }}><Chips value={f} onChange={setF} items={[['all', 'All'], ...(n ? [['review', `To check (${n})`] as [string, string]] : []), ['in', 'Money in'], ['move', 'Transfers'], ...cats.map(c => [c.id, c.name] as [string, string])]} /></View>
    <SectionList style={{ flex: 1, marginTop: 6 }} showsVerticalScrollIndicator={false} sections={sections} keyExtractor={x => x.id} stickySectionHeadersEnabled={false} initialNumToRender={14} contentContainerStyle={{ paddingBottom: 40 }}
      renderSectionHeader={({ section: s }) => <Row style={{ justifyContent: 'space-between', paddingTop: 18 }}><T v="sb">{dayName(s.at)}</T>{s.total > 0 && <Money v="s" minor={s.total} c={t.mute} />}</Row>} renderItem={({ item, index, section }) => <TxRow x={item} date={false} last={index === section.data.length - 1} />}
      ListEmptyComponent={<Empty title={q || f !== 'all' ? 'No matches' : 'Nothing here yet'} text={q || f !== 'all' ? 'Try another word or filter.' : 'Entries from your messages will show here.'} action={q || f !== 'all' ? 'Clear search and filter' : 'Add an entry'} onAction={() => { if (q || f !== 'all') { setQ(''); setF('all'); } else nav.navigate('Add'); }} />} />
  </Screen>;
}
const WHY: Record<string, string> = { details: 'The message was unusual, so some details may be wrong.', category: 'This shop is new. Which category fits?', refund: 'No matching purchase was found for this refund.' };
const SRC = { sms: 'Bank SMS', email: 'Email', notification: 'App alert', manual: 'Added by you' };
export function CatGrid({ value, onPick, income }: { value: string; onPick: (id: string) => void; income?: boolean }) {
  const { data } = useApp(), t = useTheme();
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>{data.categories.filter(c => (c.id === 'income') === !!income).map(c => <Press key={c.id} role="radio" on={c.id === value} label={c.name} onPress={() => onPick(c.id)} style={{ width: '25%', padding: 2 }}><View style={{ alignItems: 'center', gap: 4, paddingVertical: 8, borderRadius: 20, borderWidth: 2, borderColor: c.id === value ? t.ink : 'transparent' }}><Tile k={c.art} color={c.color} size={50} /><T v="s" center lines={2} style={{ fontSize: 11.5, letterSpacing: -0.25, lineHeight: 15, minHeight: 30 }}>{c.name}</T></View></Press>)}</View>;
}
export function Entry({ route }: P) {
  const { data, set } = useApp(), nav = useNav(), t = useTheme(), id = String(route.params?.id), x = tx(id), [open, setOpen] = useState(!!x?.review && x.review === 'category');
  if (!x) return <Screen title="Entry"><Empty title="This entry was deleted" text="" /></Screen>;
  const c = catOf(x.category), a = data.accounts.find(z => z.id === x.accountId), l = x.linkedId ? tx(x.linkedId) : undefined, can = ['expense', 'instalment', 'refund', 'atm'].includes(x.kind) || (x.kind === 'transfer' && !x.linkedId);
  const facts: [string, string][] = [['Date', new Date(x.at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + (x.hasTime ? ', ' + new Date(x.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '')], ['Type', kindLabel(x)], ...(a ? [['Account', `${a.name} ${a.last4 ?? ''}`.trim()] as [string, string]] : []), ...(x.currency !== set.base ? [[`In ${set.base}`, x.baseMinor == null ? 'No rate for that day yet' : `${format(x.baseMinor, set.base)} at ${x.rate!.toPrecision(5)}`] as [string, string]] : []), ...(x.ref ? [['Bank reference', x.ref] as [string, string]] : []), ...(x.note ? [['Note', x.note] as [string, string]] : []), ['Found in', x.evidence.map(e => SRC[e.source]).join(', ')], ['Confidence', x.edited ? 'Checked by you' : `${Math.round(x.confidence * 100)}%`]];
  const del = () => confirm('Delete this entry?', 'Delete entry', async () => { const keep = { ...x }; nav.goBack(); await change(s => { s.transactions = s.transactions.filter(z => z.id !== id); for (const z of s.transactions) if (z.linkedId === id) z.linkedId = null; }); say('Entry deleted', () => { change(s => { s.transactions.push(keep); if (keep.linkedId) { const o = s.transactions.find(z => z.id === keep.linkedId); if (o && o.kind === keep.kind) o.linkedId = keep.id; } }); }); });
  return <Screen right={<IconBtn icon={Trash2} label="Delete" onPress={del} />} footer={<Row gap={10}><Btn kind="soft" title="Edit" style={{ flex: 1 }} onPress={() => nav.navigate('Add', { id })} />{x.review ? <Btn title="Looks right" style={{ flex: 1 }} onPress={async () => { await change(() => { x.review = null; x.edited = true; }); nav.goBack(); }} /> : <Btn title="Done" style={{ flex: 1 }} onPress={() => nav.goBack()} />}</Row>}>
    <View style={{ backgroundColor: c.color + (t.dark ? '40' : '38'), borderRadius: 32, alignItems: 'center', paddingVertical: 24, paddingHorizontal: 18, gap: 4 }}><Art k={x.kind === 'card_payment' ? 'card' : c.art} size={132} /><T v="h2" center style={{ marginTop: 8 }}>{x.merchant}</T><Money v="hero" plus minor={x.direction === 'in' ? x.amountMinor : -x.amountMinor} cur={x.currency} /></View>
    {x.review && <Card style={{ marginTop: 14, backgroundColor: t.warn }}><T v="b">Please check</T><T>{WHY[x.review] ?? ''}</T></Card>}
    {can && <View style={{ marginTop: 10 }}><Item title={c.name} sub={open ? 'Pick another category' : 'Tap to change category'} left={<Tile k={c.art} color={c.color} />} onPress={() => setOpen(!open)} />{open && <CatGrid value={x.category} onPick={async k => { let n = 0; await change(s => { n = learn(s, x, k); }); setOpen(false); say(n ? `Saved. ${n} other ${n === 1 ? 'entry' : 'entries'} from ${x.merchant} updated too.` : 'Saved. I’ll remember this shop.'); }} />}</View>}
    {l && <View style={{ marginTop: 6 }}><T v="sb" c={t.mute}>{x.kind === 'refund' ? 'Refund for' : 'Other side of this move'}</T><TxRow x={l} last /></View>}
    {data.transactions.filter(z => z.kind === 'refund' && z.linkedId === x.id).map(z => <View key={z.id} style={{ marginTop: 6 }}><T v="sb" c={t.mute}>Refunded</T><TxRow x={z} last /></View>)}
    <Card style={{ marginTop: 14, paddingVertical: 6 }}>{facts.map(([k, w], i) => <Row key={k} style={{ justifyContent: 'space-between', paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: t.line }}><T c={t.mute}>{k}</T><T v="b" style={{ flex: 1, textAlign: 'right' }}>{w}</T></Row>)}</Card>
    {(x.kind === 'card_payment' || (x.kind === 'transfer' && x.linkedId)) && <T v="s" c={t.mute} style={{ marginTop: 12 }}>Not counted as spending, because the money stayed yours or paid for purchases already listed.</T>}
  </Screen>;
}
const TYPES: [Kind, string][] = [['expense', 'Expense'], ['income', 'Income'], ['transfer', 'Transfer'], ['refund', 'Refund'], ['card_payment', 'Card repayment'], ['atm', 'Cash withdrawal']];
export function Add({ route }: P) {
  const { data, set } = useApp(), nav = useNav(), t = useTheme(), old = route.params?.id ? tx(String(route.params.id)) : undefined;
  const [kind, setKind] = useState<Kind>(old?.kind ?? 'expense'), [amt, setAmt] = useState(old ? String(toMajor(old.amountMinor, old.currency)) : ''), [cur, setCur] = useState(old?.currency ?? set.base), [who, setWho] = useState(old?.merchant ?? ''), [cat, setCat] = useState(old?.category ?? ''), [at, setAt] = useState(old?.at ?? Date.now()), [acc, setAcc] = useState(old?.accountId ?? ''), [note, setNote] = useState(old?.note ?? ''), [cal, setCal] = useState(false);
  const n = parseNumber(amt.trim()), inn = ['income', 'salary', 'refund'].includes(kind) || (old?.kind === kind && old.direction === 'in'), guess = cat || (who ? categorise(who, kind, data.rules).category : 'other');
  const save = async () => {
    const minor = toMinor(n, cur), s0 = getApp(), day = new Date(at), when = old && isoDay(old.at) === isoDay(at) ? old.at : isoDay(at) === isoDay(Date.now()) ? Date.now() : new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12).getTime(), fx = convert(minor, cur, set.base, when, s0.data.fx);
    await change(s => {
      const base = { kind, direction: inn ? 'in' as const : 'out' as const, amountMinor: minor, currency: cur, baseMinor: fx?.minor ?? null, rate: fx?.rate ?? null, merchant: who.trim() || TYPES.find(k => k[0] === kind)?.[1] || 'Entry', category: inn && kind !== 'refund' ? 'income' : guess, accountId: acc || null, at: when, note: note.trim(), review: null, edited: true };
      if (old) { if (old.linkedId && (old.amountMinor !== minor || old.kind !== kind)) { const o = s.transactions.find(z => z.id === old.linkedId); if (o?.linkedId === old.id) o.linkedId = null; old.linkedId = null; } Object.assign(old, base); if (!old.linkedId) link(s, old); }
      else { const x: Transaction = { ...base, id: newId(), hasTime: isoDay(at) === isoDay(Date.now()), ref: null, confidence: 1, linkedId: null, evidence: [{ source: 'manual', key: newId(), at: Date.now() }], sample: false }; s.transactions.push(x); link(s, x); }
    });
    nav.goBack(); say(old ? 'Changes saved' : 'Entry added');
  };
  return <Screen title={old ? 'Edit entry' : 'New entry'} footer={<Btn title={old ? 'Save changes' : 'Add entry'} disabled={!(n > 0)} onPress={save} />}>
    <Chips items={old?.kind === 'instalment' || old?.kind === 'salary' ? [[old.kind, old.kind === 'salary' ? 'Salary' : 'Instalment'], ...TYPES] : TYPES} value={kind} onChange={setKind} />
    <Row gap={10} style={{ alignItems: 'flex-end' }}><Field label="Amount" value={amt} onChangeText={setAmt} keyboardType="decimal-pad" inputMode="decimal" placeholder="0.00" autoFocus={!old} style={{ flex: 1 }} /></Row>
    <View style={{ marginTop: 10 }}><Chips items={[...new Set([set.base, cur, ...CURRENCIES])].slice(0, 12).map(c => [c, c] as [string, string])} value={cur} onChange={setCur} /></View>
    <Field label={inn ? 'From' : kind === 'transfer' ? 'To' : 'Where'} value={who} onChangeText={setWho} placeholder={inn ? 'Employer, client' : 'Shop or person'} maxLength={48} />
    <View style={{ marginTop: 8 }}><Item title={isoDay(at) === isoDay(Date.now()) ? 'Today' : new Date(at).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} sub="Date" onPress={() => setCal(!cal)} />{cal && <Calendar from={at} max={Date.now()} onPick={x => { setAt(x); setCal(false); }} />}</View>
    {data.accounts.length > 0 && <><T v="sb" c={t.mute} style={{ marginTop: 14, marginBottom: 8 }}>Account</T><Chips items={[['', 'None'], ...data.accounts.map(a => [a.id, `${a.name} ${a.last4 ?? ''}`.trim()] as [string, string])]} value={acc} onChange={setAcc} /></>}
    {!(inn && kind !== 'refund') && kind !== 'card_payment' && <><T v="sb" c={t.mute} style={{ marginTop: 16, marginBottom: 4 }}>Category</T><CatGrid value={guess} onPick={setCat} /></>}
    <Field label="Note" value={note} onChangeText={setNote} maxLength={140} placeholder="Optional" />
  </Screen>;
}
