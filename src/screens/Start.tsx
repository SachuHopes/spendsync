import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { BellRing, Delete, Fingerprint, Mail, MessageSquareText, ShieldCheck } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BRAND, Btn, Card, Chips, CITRON, Field, Item, Logo, Press, Rise, Row, Screen, T, say, useNav, useTheme } from '../ui/kit';
import { Flow } from '../ui/charts';
import { CURRENCIES } from '../core/money';
import * as device from '../services/device';
import * as mail from '../services/mail';
import { isPreview, biometricUnlock } from '../services/platform';
import { loadSample, settings, sync, tryPin, unlock, useApp } from '../store';

export function Splash({ error, retry }: { error?: string | null; retry?: () => void }) {
  return <View style={{ flex: 1, backgroundColor: BRAND, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 }}><Logo size={92} /><T v="h1" c="#fff">SpendSync</T>{error ? <><T c="#fff" center>Your data could not be opened. {error}</T><Btn kind="brand" title="Try again" onPress={retry!} /></> : <T c="#fff">Your expenses. Automatically tracked.</T>}</View>;
}
export function Welcome() {
  const nav = useNav(), i = useSafeAreaInsets(), { busy } = useApp();
  return <View style={{ flex: 1, backgroundColor: BRAND, paddingHorizontal: 24, paddingTop: i.top + 20, paddingBottom: i.bottom + 20 }}>
    <Row><Logo size={36} /><T v="h2" c="#fff">SpendSync</T></Row>
    <View style={{ flex: 1, justifyContent: 'center' }}><Flow income={1000000} base="AED" height={260} parts={[{ key: 'a', name: 'Home', color: '#4FA8E0', value: 340000 }, { key: 'b', name: 'Food', color: '#FF7A59', value: 200000 }, { key: 'c', name: 'Shopping', color: '#B9A5FF', value: 120000 }, { key: 'd', name: 'Transport', color: '#F5B83D', value: 80000 }]} /></View>
    <Rise><T v="hero" c="#fff">Your expenses. Automatically tracked.</T><T c="#fff" style={{ marginTop: 12 }}>SpendSync reads your bank alerts and receipts on this phone and turns them into a clear picture of your money.</T></Rise>
    <View style={{ gap: 10, marginTop: 24 }}><Btn kind="brand" title="Set up SpendSync" onPress={() => nav.navigate('Profile')} /><Press disabled={!!busy} onPress={() => { loadSample().then(() => settings({ onboarded: true })).catch(e => say(e.message)); }} label="Look around with sample data"><View style={{ minHeight: 50, alignItems: 'center', justifyContent: 'center' }}><T v="b" c="#fff">{busy ?? 'Look around with sample data'}</T></View></Press></View>
  </View>;
}
export function Profile() {
  const { set } = useApp(), nav = useNav(), t = useTheme(), [name, setName] = useState(set.name), [base, setB] = useState(set.base);
  return <Screen title="Your profile" intro="This stays on your phone. There is no online account, so there is no password to lose." footer={<Btn title="Continue" onPress={async () => { await settings({ name: name.trim(), base }); nav.navigate('SmsSetup'); }} />}>
    <Field label="What should we call you?" value={name} onChangeText={setName} maxLength={40} placeholder="First name" autoComplete="given-name" />
    <T v="sb" c={t.mute} style={{ marginTop: 20, marginBottom: 8 }}>Main currency</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{CURRENCIES.slice(0, 12).map(c => <Press key={c} role="radio" on={c === base} label={c} onPress={() => setB(c)}><View style={{ minHeight: 46, paddingHorizontal: 18, borderRadius: 23, justifyContent: 'center', backgroundColor: c === base ? t.act : t.soft }}><T v="b" c={c === base ? t.onAct : t.ink}>{c}</T></View></Press>)}</View>
    <T v="s" c={t.mute} style={{ marginTop: 14 }}>Entries keep their own currency. Totals use this one.</T>
  </Screen>;
}
const SPANS: [string, string][] = [['30', '30 days'], ['90', '3 months'], ['180', '6 months'], ['365', '1 year'], ['1825', 'Everything']];
export const NotHere = ({ what }: { what: string }) => { const t = useTheme(); return <Card style={{ backgroundColor: t.warn, marginTop: 14 }}><T v="b">{isPreview ? 'Preview only' : 'Not available here'}</T><T>{isPreview ? `${what} needs the Android app. Nothing can be connected from this preview.` : `${what} works on Android only.`}</T></Card>; };
export function SmsSetup() {
  const { set } = useApp(), nav = useNav(), t = useTheme(), [span, setSpan] = useState(String(set.smsFrom)), [state, setState] = useState<'idle' | 'blocked'>('idle'), next = () => (set.onboarded ? nav.goBack() : nav.navigate('MailSetup'));
  const allow = async () => {
    const r = await device.askSms(); if (r !== 'granted') { setState(r === 'blocked' ? 'blocked' : 'idle'); say('SMS access was not allowed. You can still add entries yourself.'); return; }
    device.setSource('sms', true); await settings({ sms: true, smsFrom: Number(span), smsLast: null }); sync('manual').catch(e => say(e.message)); next();
  };
  return <Screen title="Read bank messages" footer={<><Btn title={state === 'blocked' ? 'Open app settings' : 'Allow SMS access'} icon={MessageSquareText} disabled={!device.available} onPress={state === 'blocked' ? device.openAppSettings : allow} /><Btn kind="soft" title={set.onboarded ? 'Back' : 'Not now'} onPress={next} /></>}>
    <T>SpendSync collects your SMS messages to find bank transactions, including new ones that arrive when the app is closed.</T>
    <Card style={{ marginTop: 16, gap: 14 }}>{[['Read on this phone', 'Messages are not uploaded or shared.'], ['Skipped straight away', 'One-time codes, offers and personal chats.'], ['Not kept', 'Only the amount, shop, date and last four card digits are saved. The message text is dropped.']].map(([a, b]) => <Row key={a} style={{ alignItems: 'flex-start' }}><ShieldCheck size={22} color={t.good} /><View style={{ flex: 1 }}><T v="b">{a}</T><T v="s" c={t.mute}>{b}</T></View></Row>)}</Card>
    <T v="sb" c={t.mute} style={{ marginTop: 20, marginBottom: 8 }}>How far back should we look?</T><Chips items={SPANS} value={span} onChange={setSpan} />
    {!device.available && <NotHere what="Reading SMS" />}
    {state === 'blocked' && <T v="s" c={t.mute} style={{ marginTop: 14 }}>If Android shows “Restricted setting”, open the app’s info page, tap the three dots and choose “Allow restricted settings”. Android does this for apps installed outside Google Play.</T>}
  </Screen>;
}
export function MailRow({ p, last }: { p: mail.Provider; last?: boolean }) {
  const { set } = useApp(), b = set[p], name = p === 'gmail' ? 'Gmail' : 'Outlook', ok = mail.isConfigured(p), t = useTheme();
  return <View style={{ paddingVertical: 8 }}><Item last={last} left={<View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: t.soft, alignItems: 'center', justifyContent: 'center' }}><Mail size={22} color={t.ink} /></View>} title={name} sub={b.on ? b.error ?? (b.lastAt ? 'Last synced ' + new Date(b.lastAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Connected, not synced yet') : ok ? 'Read-only access' : 'Needs setup by the developer'} right={<Btn kind={b.on ? 'bad' : 'main'} disabled={!ok} title={b.on ? 'Disconnect' : 'Connect'} onPress={async () => {
    if (b.on) { await mail.disconnect(p); await settings({ [p]: { on: false, lastAt: null, error: null } }); say(name + ' disconnected'); return; }
    if (await mail.connect(p)) { await settings({ [p]: { on: true, lastAt: null, error: null } }); sync('manual').catch(e => say(e.message)); }
  }} />} /></View>;
}
export function MailSetup() {
  const { set } = useApp(), nav = useNav(), t = useTheme(), [span, setSpan] = useState(String(set.mailFrom)), missing = !mail.isConfigured('gmail') || !mail.isConfigured('outlook');
  const done = async () => { await settings({ mailFrom: Number(span), onboarded: true }); if (set.onboarded) nav.goBack(); };
  return <Screen title="Add receipts from email" intro="You sign in on Google’s or Microsoft’s own page. SpendSync never sees your password." footer={<Btn title={set.onboarded ? 'Done' : 'Finish'} onPress={done} />}>
    <MailRow p="gmail" /><MailRow p="outlook" last />
    {missing && <Card style={{ backgroundColor: t.warn, marginTop: 10 }}><T v="b">{isPreview ? 'Preview only' : 'Not connected yet'}</T><T>{isPreview ? 'Email sign-in needs the Android app.' : 'This build has no Google or Microsoft client ID, so sign-in cannot start. The setup steps are in docs/INTEGRATIONS.md.'}</T></Card>}
    <T v="sb" c={t.mute} style={{ marginTop: 20, marginBottom: 8 }}>How far back should we look?</T><Chips items={SPANS.slice(0, 4)} value={span} onChange={setSpan} />
    <T v="s" c={t.mute} style={{ marginTop: 16 }}>Only mail that looks like a receipt, bill or bank alert is read, straight from your phone to your mail provider.</T>
  </Screen>;
}
export function AlertsSetup() {
  const { set } = useApp(), nav = useNav(), t = useTheme(), [ok, setOk] = useState(device.alertsGranted());
  useEffect(() => device.onMessages(() => setOk(device.alertsGranted())), []);
  const finish = async () => { device.setSource('notification', true); await settings({ alerts: true }); nav.goBack(); };
  return <Screen title="Read bank app alerts" footer={<Btn title={ok ? 'Turn on' : 'Open Android settings'} icon={BellRing} disabled={!device.available} onPress={ok ? finish : device.openAlertSettings} />}>
    <T>Android lets an app with notification access see every notification. SpendSync looks only at banking and wallet apps, and ignores chat, SMS and email apps.</T>
    <Card style={{ marginTop: 16 }}><T v="b">In Android settings</T><T style={{ marginTop: 4 }}>Find “SpendSync bank alerts”, turn it on, then come back here.</T></Card>{set.alerts && <T c={t.good} style={{ marginTop: 14 }}>Already on.</T>}{!device.available && <NotHere what="Reading notifications" />}
    <T v="s" c={t.mute} style={{ marginTop: 14 }}>If Android shows “Restricted setting”, open the app’s info page, tap the three dots and choose “Allow restricted settings”.</T>
  </Screen>;
}
export function PinPad({ title, sub, onDone, bio }: { title: string; sub?: string; onDone: (p: string) => Promise<string | null>; bio?: () => void }) {
  const [p, setP] = useState(''), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false), i = useSafeAreaInsets();
  const add = async (k: string) => { if (busy) return; setErr(null); const n = p + k; setP(n); if (n.length === 6) { setBusy(true); setTimeout(async () => { const e = await onDone(n); setErr(e); setP(''); setBusy(false); }, 30); } };
  const key = (k: string, el?: React.ReactNode, go?: () => void) => <Press key={k} label={k} onPress={go ?? (() => { add(k); })} style={{ width: '30%' }}><View style={{ height: 68, borderRadius: 24, backgroundColor: '#ffffff1f', alignItems: 'center', justifyContent: 'center' }}>{el ?? <T v="h1" c="#fff">{k}</T>}</View></Press>;
  return <View style={{ flex: 1, backgroundColor: BRAND, padding: 24, paddingTop: i.top + 40, paddingBottom: i.bottom + 24 }}><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 }}><Logo size={60} /><T v="h1" c="#fff" center>{title}</T><T c="#fff" center>{err ?? (busy ? 'Checking' : sub)}</T><Row style={{ marginTop: 14 }}>{[0, 1, 2, 3, 4, 5].map(k => <View key={k} style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: k < p.length ? CITRON : '#ffffff40' }} />)}</Row></View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>{'123456789'.split('').map(k => key(k))}{bio ? key('Use fingerprint', <Fingerprint size={28} color="#fff" />, bio) : <View style={{ width: '30%' }} />}{key('0')}{key('Delete', <Delete size={26} color="#fff" />, () => setP(p.slice(0, -1)))}</View></View>;
}
export function Lock() {
  const { set } = useApp(), bio = () => { biometricUnlock().then(ok => ok && unlock()).catch(() => {}); };
  useEffect(() => { if (set.biometric) bio(); }, []);
  return <PinPad title={set.name ? `Hello, ${set.name}` : 'Welcome back'} sub="Enter your PIN" bio={set.biometric ? bio : undefined} onDone={async p => { const r = await tryPin(p); return r.ok ? null : r.wait ? `Too many tries. Wait ${Math.ceil(r.wait / 1000)} seconds.` : 'That PIN is not right.'; }} />;
}
