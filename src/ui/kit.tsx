import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import { ART, LOGO } from './art';
import { format } from '../core/money';
import { isoDay } from '../core/fx';
import { getApp, useApp } from '../store';
import { tap } from '../services/platform';
import type { Transaction } from '../core/types';

/* ---- colour, type and spacing: the whole design system ---- */
export const BRAND = '#1F3DFF', CITRON = '#E3FF4F', INK = '#0C1030';
const light = { bg: '#FFFFFF', card: '#FFFFFF', soft: '#F1F2F8', line: '#E3E5EF', ink: INK, mute: '#5A5F7D', act: INK, onAct: '#FFFFFF', good: '#0A7A4B', bad: '#C22F1B', warn: '#FFE9A8', dark: false };
const dark: typeof light = { bg: '#0A0C1F', card: '#14183A', soft: '#1A1F45', line: '#2A3060', ink: '#F4F5FF', mute: '#A9AFD4', act: CITRON, onAct: INK, good: '#6FE0A8', bad: '#FF9A85', warn: '#4A3D12', dark: true };
export type Theme = typeof light;
export function useTheme(): Theme { const s = useColorScheme(), t = useApp().set.theme; return (t === 'auto' ? s === 'dark' : t === 'dark') ? dark : light; }
export const F = { r: 'Onest_400Regular', m: 'Onest_500Medium', b: 'Onest_700Bold', x: 'Onest_800ExtraBold' };
const SIZE = { hero: [44, 48, F.x], h1: [30, 34, F.x], h2: [20, 26, F.b], big: [24, 30, F.x], b: [16, 23, F.b], p: [16, 23, F.r], s: [14, 20, F.r], sb: [14, 20, F.b] } as const;
type NavT = { navigate(n: string, p?: object): void; goBack(): void; canGoBack(): boolean; popToTop(): void };
export const useNav = () => useNavigation() as unknown as NavT;

export function T({ v = 'p', c, style, children, lines, center, label }: { v?: keyof typeof SIZE; c?: string; style?: StyleProp<TextStyle>; children?: ReactNode; lines?: number; center?: boolean; label?: string }) {
  const t = useTheme(), [fontSize, lineHeight, fontFamily] = SIZE[v];
  return <Text accessibilityLabel={label} accessibilityRole={v === 'h1' || v === 'h2' ? 'header' : undefined} numberOfLines={lines} maxFontSizeMultiplier={v === 'hero' || v === 'h1' ? 1.2 : 1.5} style={[{ fontSize, lineHeight, fontFamily, color: c ?? t.ink, letterSpacing: fontSize > 23 ? -0.7 : 0, fontVariant: ['tabular-nums'], textAlign: center ? 'center' : undefined }, style]}>{children}</Text>;
}
export const Row = ({ children, gap = 12, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) => <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
export function Press({ onPress, children, style, label, on, disabled, role = 'button' }: { onPress?: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; label?: string; on?: boolean; disabled?: boolean; role?: 'button' | 'switch' | 'radio' | 'link' }) {
  const s = useRef(new Animated.Value(1)).current, to = (v: number) => Animated.spring(s, { toValue: v, useNativeDriver: true, speed: 40, bounciness: 9 }).start();
  return <Animated.View style={[style, { transform: [{ scale: s }] }, disabled && { opacity: 0.45 }]}><Pressable accessibilityRole={role} accessibilityLabel={label} accessibilityState={{ selected: role === 'switch' ? undefined : on, checked: role === 'switch' ? !!on : undefined, disabled }} disabled={disabled} onPressIn={() => to(0.97)} onPressOut={() => to(1)} onPress={() => { tap(); onPress?.(); }} style={{ flexGrow: 1, flexDirection: 'inherit' as 'row' }}>{children}</Pressable></Animated.View>;
}
export function Btn({ title, onPress, kind = 'main', icon: I, disabled, style }: { title: string; onPress: () => unknown; kind?: 'main' | 'soft' | 'bad' | 'brand'; icon?: LucideIcon; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useTheme(), [bg, fg] = { main: [t.act, t.onAct], soft: [t.soft, t.ink], bad: [t.soft, t.bad], brand: [CITRON, INK] }[kind];
  return <Press onPress={() => { Promise.resolve(onPress()).catch(e => say((e as Error).message)); }} disabled={disabled} label={title} style={style}><View style={{ minHeight: 54, borderRadius: 18, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18 }}>{I && <I size={20} color={fg} />}<T v="b" c={fg} center>{title}</T></View></Press>;
}
export function IconBtn({ icon: I, label, onPress, tint, bg, badge }: { icon: LucideIcon; label: string; onPress: () => void; tint?: string; bg?: string; badge?: boolean }) {
  const t = useTheme();
  return <Press onPress={onPress} label={label}><View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: bg ?? t.soft, alignItems: 'center', justifyContent: 'center' }}><I size={21} color={tint ?? t.ink} />{badge && <View style={{ position: 'absolute', top: 9, right: 10, width: 10, height: 10, borderRadius: 5, backgroundColor: '#FF7A59' }} />}</View></Press>;
}
export function Chips<K extends string>({ items, value, onChange, onBrand }: { items: [K, string][]; value: K; onChange: (k: K) => void; onBrand?: boolean }) {
  const t = useTheme();
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}>{items.map(([k, n]) => { const on = k === value; return <Press key={k} onPress={() => onChange(k)} on={on} label={n} role="radio"><View style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center', backgroundColor: on ? (onBrand ? CITRON : t.act) : onBrand ? '#ffffff24' : t.soft }}><T v="sb" c={on ? (onBrand ? INK : t.onAct) : onBrand ? '#fff' : t.ink}>{n}</T></View></Press>; })}</ScrollView>;
}
export function Card({ children, style, onPress, label }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  const t = useTheme(), s = [{ borderRadius: 26, padding: 18, backgroundColor: t.soft }, style];
  return onPress ? <Press onPress={onPress} label={label}><View style={s}>{children}</View></Press> : <View style={s}>{children}</View>;
}
export const Art = ({ k, size = 40 }: { k: string; size?: number }) => <SvgXml xml={`<svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg">${ART[k] ?? ART.other}</svg>`} width={size} height={size} />;
export const Logo = ({ size = 30, a = '#fff', b = CITRON }: { size?: number; a?: string; b?: string }) => <SvgXml xml={`<svg viewBox="0 0 96 96" xmlns="http://www.w3.org/2000/svg">${LOGO(a, b)}</svg>`} width={size} height={size} />;
export function Tile({ k, color, size = 48 }: { k: string; color: string; size?: number }) { return <View style={{ width: size, height: size, borderRadius: size * 0.34, backgroundColor: color + '38', alignItems: 'center', justifyContent: 'center' }}><Art k={k} size={size * 0.76} /></View>; }
export function Bar({ ratio, color, track, h = 10 }: { ratio: number; color: string; track?: string; h?: number }) {
  const t = useTheme(), w = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(w, { toValue: Math.max(0, Math.min(1, ratio)), duration: 700, easing: Easing.out(Easing.back(1.1)), useNativeDriver: false }).start(); }, [ratio]);
  return <View accessibilityRole="progressbar" accessibilityValue={{ now: Math.round(ratio * 100), min: 0, max: 100 }} style={{ height: h, borderRadius: h / 2, backgroundColor: track ?? t.line, overflow: 'hidden' }}><Animated.View style={{ height: h, borderRadius: h / 2, backgroundColor: color, width: w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'], extrapolate: 'clamp' }) }} /></View>;
}
/** Counts from the old value to the new one. Respects "hide amounts". */
export function Money({ minor, cur, v = 'b', c, plus, style, short }: { minor: number; cur?: string; v?: keyof typeof SIZE; c?: string; plus?: boolean; style?: StyleProp<TextStyle>; short?: boolean }) {
  const { set } = useApp(), [n, setN] = useState(minor), from = useRef(minor), code = cur ?? set.base;
  useEffect(() => { const a = from.current; from.current = minor; if (a === minor || v !== 'hero') { setN(minor); return; } const t0 = Date.now(); let id = 0; const f = () => { const p = Math.min(1, (Date.now() - t0) / 600); setN(p < 1 ? Math.round((a + (minor - a) * (1 - (1 - p) ** 3)) / 100) * 100 : minor); if (p < 1) id = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(id); }, [minor]);
  return <T v={v} c={c} style={style} lines={1} label={set.hide ? 'Amount hidden' : format(minor, code)}>{set.hide ? '••••' : format(n, code, { plus, short })}</T>;
}
export const mask = (s: string) => (getApp().set.hide ? '••••' : s);

/* ---- layout ---- */
export function Screen({ title, children, right, scroll = true, back = true, footer, intro }: { title?: string; children: ReactNode; right?: ReactNode; scroll?: boolean; back?: boolean; footer?: ReactNode; intro?: string }) {
  const t = useTheme(), i = useSafeAreaInsets(), nav = useNav();
  const head = <View style={{ gap: 6, paddingBottom: 16 }}><Row style={{ justifyContent: 'space-between', minHeight: 44 }}>{back && nav.canGoBack() ? <IconBtn icon={ChevronLeft} label="Back" onPress={() => nav.goBack()} /> : <T v="h1">{title}</T>}<Row gap={8}>{right}</Row></Row>{back && nav.canGoBack() && title && <T v="h1" style={{ marginTop: 6 }}>{title}</T>}{intro && <T c={t.mute}>{intro}</T>}</View>;
  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: t.bg }}><View style={{ flex: 1, paddingTop: i.top + 10 }}>
    {scroll ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: (footer ? 16 : 40) + i.bottom }}>{head}<Rise>{children}</Rise></ScrollView> : <View style={{ flex: 1, paddingHorizontal: 20 }}>{head}{children}</View>}
    {footer && <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 14 + i.bottom, gap: 10, backgroundColor: t.bg }}>{footer}</View>}
  </View></KeyboardAvoidingView>;
}
export function Rise({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(a, { toValue: 1, duration: 380, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, []);
  return <Animated.View style={{ transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>{children}</Animated.View>;
}
export const Section = ({ title, action, onAction, children }: { title: string; action?: string; onAction?: () => void; children: ReactNode }) => <View style={{ marginTop: 28 }}><Row style={{ justifyContent: 'space-between', minHeight: 44 }}><T v="h2">{title}</T>{action && <Press onPress={onAction} label={`${action}, ${title}`}><View style={{ minHeight: 44, justifyContent: 'center' }}><T v="sb" style={{ textDecorationLine: 'underline' }}>{action}</T></View></Press>}</Row><View style={{ marginTop: 6 }}>{children}</View></View>;
export function Empty({ art = 'other', title, text, action, onAction }: { art?: string; title: string; text: string; action?: string; onAction?: () => void }) { const t = useTheme(); return <View style={{ alignItems: 'center', paddingVertical: 28, gap: 6 }}><Art k={art} size={92} /><T v="h2" center>{title}</T><T c={t.mute} center style={{ maxWidth: 300 }}>{text}</T>{action && <Btn kind="soft" title={action} onPress={onAction!} style={{ marginTop: 10 }} />}</View>; }
export function Skeleton({ h, w = '100%', r = 18 }: { h: number; w?: number | `${number}%`; r?: number }) {
  const t = useTheme(), a = useRef(new Animated.Value(0.45)).current;
  useEffect(() => { const l = Animated.loop(Animated.sequence([Animated.timing(a, { toValue: 1, duration: 650, useNativeDriver: true }), Animated.timing(a, { toValue: 0.45, duration: 650, useNativeDriver: true })])); l.start(); return () => l.stop(); }, []);
  return <Animated.View style={{ height: h, width: w, borderRadius: r, backgroundColor: t.soft, opacity: a }} />;
}
export function Item({ left, title, sub, right, onPress, last }: { left?: ReactNode; title: string; sub?: string; right?: ReactNode; onPress?: () => void; last?: boolean }) {
  const t = useTheme(), body = <Row style={{ minHeight: 68, paddingVertical: 9, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, borderColor: t.line }}>{left}<View style={{ flex: 1 }}><T v="b" lines={1}>{title}</T>{sub ? <T v="s" c={t.mute} lines={2}>{sub}</T> : null}</View>{right}{onPress && !right && <ChevronRight size={20} color={t.mute} />}</Row>;
  return onPress ? <Press onPress={onPress} label={`${title}${sub ? ', ' + sub : ''}`}>{body}</Press> : body;
}
export function Toggle({ title, sub, on, onChange, disabled, last }: { title: string; sub?: string; on: boolean; onChange: (v: boolean) => unknown; disabled?: boolean; last?: boolean }) {
  const t = useTheme(), x = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => { Animated.spring(x, { toValue: on ? 1 : 0, useNativeDriver: true, bounciness: 8 }).start(); }, [on]);
  return <Press role="switch" on={on} disabled={disabled} label={title} onPress={() => { Promise.resolve(onChange(!on)).catch(e => say((e as Error).message)); }}><Item title={title} sub={sub} last={last} right={<View style={{ width: 52, height: 32, borderRadius: 16, padding: 3, backgroundColor: on ? BRAND : t.dark ? '#3A4178' : '#B9BDD0' }}><Animated.View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#fff', transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 20] }) }] }} /></View>} /></Press>;
}
export function Field({ label, style, ...p }: TextInputProps & { label: string }) {
  const t = useTheme(), [f, setF] = useState(false);
  return <View style={[{ gap: 6, marginTop: 14 }, style as ViewStyle]}><T v="sb" c={t.mute}>{label}</T><TextInput accessibilityLabel={label} placeholderTextColor={t.mute} {...p} onFocus={() => setF(true)} onBlur={() => setF(false)} style={{ minHeight: 52, borderRadius: 16, borderWidth: 2, borderColor: f ? BRAND : t.line, paddingHorizontal: 14, paddingVertical: 10, fontFamily: F.m, fontSize: 16, color: t.ink, textAlignVertical: p.multiline ? 'top' : 'center' }} /></View>;
}
export function Calendar({ from, to, onPick, max }: { from: number; to?: number; onPick: (t: number) => void; max?: number }) {
  const t = useTheme(), d0 = new Date(from), [m, setM] = useState([d0.getFullYear(), d0.getMonth()]), first = new Date(m[0], m[1], 1), lead = (first.getDay() + 6) % 7, n = new Date(m[0], m[1] + 1, 0).getDate();
  const go = (k: number) => { const d = new Date(m[0], m[1] + k, 1); setM([d.getFullYear(), d.getMonth()]); };
  return <Card><Row style={{ justifyContent: 'space-between' }}><IconBtn icon={ChevronLeft} label="Previous month" onPress={() => go(-1)} bg={t.bg} /><T v="b">{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</T><IconBtn icon={ChevronRight} label="Next month" onPress={() => go(1)} bg={t.bg} /></Row>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <View key={'h' + i} style={{ width: '14.28%', alignItems: 'center' }}><T v="s" c={t.mute}>{x}</T></View>)}{[...Array(lead)].map((_, i) => <View key={'e' + i} style={{ width: '14.28%' }} />)}
      {[...Array(n)].map((_, i) => { const at = new Date(m[0], m[1], i + 1).getTime(), day = isoDay(at), end = day === isoDay(from) || (to != null && day === isoDay(to)), mid = to != null && at > from && at < to, off = max != null && at > max; return <View key={i} style={{ width: '14.28%', alignItems: 'center' }}><Pressable disabled={off} accessibilityRole="button" accessibilityLabel={day} accessibilityState={{ selected: end }} onPress={() => onPick(at)} style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.3 : 1, backgroundColor: end ? BRAND : mid ? BRAND + '30' : 'transparent' }}><T v="sb" c={end ? '#fff' : t.ink}>{i + 1}</T></Pressable></View>; })}</View></Card>;
}
/* ---- short messages and confirmations ---- */
type Note = { text: string; undo?: () => void; ask?: { yes: string; go: () => unknown } } | null; let show: (n: Note) => void = () => {};
export const say = (text: string, undo?: () => void) => show({ text, undo });
export const confirm = (text: string, yes: string, go: () => unknown) => show({ text, ask: { yes, go } });
export function Notes() {
  const i = useSafeAreaInsets(), t = useTheme(), [n, setN] = useState<Note>(null), y = useRef(new Animated.Value(0)).current; show = setN;
  useEffect(() => { if (!n) return; y.setValue(0); Animated.spring(y, { toValue: 1, useNativeDriver: true, bounciness: 7 }).start(); if (n.ask) return; const id = setTimeout(() => setN(null), n.undo ? 6000 : 3500); return () => clearTimeout(id); }, [n]);
  if (!n) return null;
  if (n.ask) return <View style={[StyleSheet.absoluteFill, { backgroundColor: '#050716B0', justifyContent: 'flex-end' }]} accessibilityViewIsModal><Animated.View style={{ backgroundColor: t.bg, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 24 + i.bottom, gap: 12, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [240, 0] }) }] }}><T v="h2">{n.text}</T><Btn title={n.ask.yes} kind="bad" onPress={() => { const g = n.ask!.go; setN(null); return g(); }} /><Btn title="Cancel" kind="soft" onPress={() => setN(null)} /></Animated.View></View>;
  return <Animated.View accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 16, right: 16, top: i.top + 66, borderRadius: 20, backgroundColor: INK, borderWidth: 1, borderColor: '#ffffff30', paddingLeft: 18, paddingRight: 8, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [-140, 0] }) }] }}><T v="sb" c="#fff" style={{ flex: 1, paddingVertical: 12 }}>{n.text}</T>{n.undo && <Pressable accessibilityRole="button" onPress={() => { n.undo!(); setN(null); }} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14 }}><T v="b" c={CITRON}>Undo</T></Pressable>}</Animated.View>;
}
/* ---- a transaction in a list ---- */
export const dayName = (at: number) => { const d = isoDay(at), n = Date.now(); return d === isoDay(n) ? 'Today' : d === isoDay(n - 864e5) ? 'Yesterday' : new Date(at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); };
export const catOf = (id: string) => getApp().data.categories.find(c => c.id === id) ?? { id: 'other', name: 'Other expenses', art: 'other', color: '#8FA3AD', custom: false };
export const kindLabel = (t: Transaction) => t.kind === 'transfer' ? (t.linkedId ? 'Between your accounts' : t.category === 'other' ? 'Transfer' : catOf(t.category).name) : { card_payment: 'Card repayment', refund: 'Refund', atm: 'Cash withdrawal', salary: 'Salary', income: 'Income', instalment: 'Instalment', expense: catOf(t.category).name }[t.kind as Exclude<typeof t.kind, 'transfer'>];
export function TxRow({ x, last, date = true }: { x: Transaction; last?: boolean; date?: boolean }) {
  const t = useTheme(), nav = useNav(), { set } = useApp(), c = catOf(x.category), neutral = x.kind === 'card_payment' || (x.kind === 'transfer' && x.linkedId);
  return <Item last={last} onPress={() => nav.navigate('Entry', { id: x.id })} left={<Tile k={x.kind === 'card_payment' ? 'card' : c.art} color={c.color} />} title={x.merchant} sub={`${kindLabel(x)}${date ? ' · ' + dayName(x.at) : ''}`}
    right={<View style={{ alignItems: 'flex-end' }}><Money minor={x.direction === 'in' ? x.amountMinor : -x.amountMinor} plus cur={x.currency} c={neutral ? t.mute : x.direction === 'in' ? t.good : t.ink} />{x.currency !== set.base && <T v="s" c={t.mute}>{x.baseMinor == null ? 'No rate yet' : mask(format(x.baseMinor, set.base))}</T>}{x.review && <T v="sb" c={t.bad}>Check</T>}</View>} />;
}
