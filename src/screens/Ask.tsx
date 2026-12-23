import React, { useRef, useState } from 'react';
import { ScrollView, TextInput, View, type ScrollViewInstance } from 'react-native';
import { SendHorizontal, Sparkles } from 'lucide-react-native';
import { BRAND, Btn, Card, CITRON, F, INK, Logo, Press, Rise, Row, Screen, T, mask, say, useNav, useTheme } from '../ui/kit';
import { ask, STARTERS, type Answer } from '../core/assistant';
import { byCategory, months, range, summary, within } from '../core/analytics';
import { AI_URL, aiAsk } from '../services/online';
import { settings, useApp } from '../store';
import { catOf } from '../ui/kit';
interface Turn { q: string; a: Answer; ai?: string; busy?: boolean }
export default function Ask() {
  const { data, set } = useApp(), t = useTheme(), nav = useNav(), [turns, setTurns] = useState<Turn[]>([]), [q, setQ] = useState(''), box = useRef<ScrollViewInstance>(null);
  const go = (text: string) => { const s = text.trim(); if (!s) return; setTurns(x => [...x, { q: s, a: ask(s, data, set.base, Date.now(), set) }]); setQ(''); setTimeout(() => box.current?.scrollToEnd({ animated: true }), 80); };
  const more = async (i: number) => {
    if (!set.aiAsk) { await settings({ aiAsk: true }); }
    const now = Date.now(), l = data.transactions.filter(within(range('month', now))), facts = { currency: set.base, unit: 'hundredths', month: summary(l, set), categories: byCategory(l, set).map(c => ({ name: catOf(c.key).name, total: c.total })), lastSixMonths: months(data.transactions, now, 6, set).map(({ label, income, expense }) => ({ label, income, expense })) };
    setTurns(x => x.map((z, k) => (k === i ? { ...z, busy: true } : z)));
    try { const r = await aiAsk(turns[i].q, facts); setTurns(x => x.map((z, k) => (k === i ? { ...z, busy: false, ai: String(r.text).slice(0, 2000) } : z))); } catch (e) { setTurns(x => x.map((z, k) => (k === i ? { ...z, busy: false } : z))); say((e as Error).message); }
  };
  return <Screen title="Ask" back={false} scroll={false}><ScrollView ref={box} style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20, gap: 14 }}>
    {!turns.length && <><View style={{ backgroundColor: BRAND, borderRadius: 32, padding: 22, gap: 8 }}><Logo size={48} /><T v="h1" c="#fff">What would you like to know?</T><T c="#fff">Answers are worked out on this phone from your own entries.</T></View><View style={{ gap: 8 }}>{STARTERS.map(s => <Press key={s} onPress={() => go(s)} label={s}><View style={{ minHeight: 52, borderRadius: 18, backgroundColor: t.soft, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8 }}><T v="b">{s}</T></View></Press>)}</View></>}
    {turns.map((x, i) => <Rise key={i}><View style={{ alignSelf: 'flex-end', maxWidth: '86%', backgroundColor: CITRON, borderRadius: 22, borderBottomRightRadius: 6, padding: 14 }}><T v="b" c={INK}>{x.q}</T></View>
      <Card style={{ marginTop: 10, borderBottomLeftRadius: 6 }}><T>{set.hide ? 'Amounts are hidden. Show them on Home to see this answer.' : x.a.text}</T>{x.a.rows?.length ? <View style={{ marginTop: 10 }}>{x.a.rows.slice(0, 8).map((r, k) => <Row key={k} style={{ justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderColor: t.line }}><T style={{ flex: 1 }} lines={1}>{r.label}</T><T v="b">{mask(r.value)}</T></Row>)}</View> : null}{x.a.basis ? <T v="s" c={t.mute} style={{ marginTop: 8 }}>{x.a.basis}</T> : null}
        {x.ai && <View style={{ marginTop: 12, borderTopWidth: 1, borderColor: t.line, paddingTop: 12 }}><Row gap={6}><Sparkles size={16} color={t.ink} /><T v="sb">From AI, using your totals</T></Row><T style={{ marginTop: 4 }}>{x.ai}</T><T v="s" c={t.mute}>AI can be wrong. Check it against your entries.</T></View>}
        {AI_URL && !x.ai && !set.hide ? <><Btn kind="soft" icon={Sparkles} title={x.busy ? 'Asking' : 'Ask AI for more'} disabled={x.busy} style={{ marginTop: 10 }} onPress={() => more(i)} />{!set.aiAsk && <T v="s" c={t.mute}>This sends your question and monthly totals to an online AI service. No messages or single entries.</T>}</> : null}</Card></Rise>)}
    {turns.length > 0 && <Press label="Privacy" onPress={() => nav.navigate('Privacy')}><T v="s" c={t.mute}>These are figures, not financial advice.</T></Press>}
  </ScrollView><Row gap={8} style={{ paddingBottom: 12, paddingTop: 6 }}><TextInput accessibilityLabel="Your question" value={q} onChangeText={setQ} onSubmitEditing={() => go(q)} returnKeyType="send" maxLength={200} placeholder="How much did I spend on fuel?" placeholderTextColor={t.mute} style={{ flex: 1, minHeight: 54, borderRadius: 20, backgroundColor: t.soft, paddingHorizontal: 16, fontFamily: F.m, fontSize: 16, color: t.ink }} /><Press onPress={() => go(q)} disabled={!q.trim()} label="Send"><View style={{ width: 54, height: 54, borderRadius: 20, backgroundColor: t.act, alignItems: 'center', justifyContent: 'center' }}><SendHorizontal size={22} color={t.onAct} /></View></Press></Row></Screen>;
}
