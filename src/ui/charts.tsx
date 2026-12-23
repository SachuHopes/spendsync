import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import type { Point } from '../core/analytics';
import { format } from '../core/money';
import { BRAND, CITRON, F, T, mask, useTheme } from './kit';
export interface Part { key: string; name: string; color: string; value: number }
/** SpendSync's signature chart: money comes in on the left and splits into where it went. Tap a stream to read it. */
export function Flow({ income, parts, base, height = 268, onOpen }: { income: number; parts: Part[]; base: string; height?: number; onOpen?: (k: string) => void }) {
  const [w, setW] = useState(0), [on, setOn] = useState<string | null>(null), a = useRef(new Animated.Value(0)).current, sig = parts.map(p => p.key + p.value).join();
  useEffect(() => { a.setValue(0); setOn(null); Animated.timing(a, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }).start(); }, [sig, w > 0]);
  const spent = parts.reduce((s, p) => s + p.value, 0), left = Math.max(0, income - spent), all = useMemo(() => [...parts, ...(left > 0 ? [{ key: '_left', name: 'Kept', color: CITRON, value: left }] : [])], [sig, left]);
  const total = Math.max(1, income, spent), labelW = 122, x0 = 14, x1 = Math.max(60, w - labelW), gap = 7, room = height - gap * (all.length - 1), floor = 38;
  // Small streams get a minimum height so their label fits; the big ones give up that space.
  const raw = all.map(p => p.value / total * room), small = raw.filter(h => h < floor).length * floor, bigSum = raw.filter(h => h >= floor).reduce((s, h) => s + h, 0), hs = raw.map(h => h < floor ? floor : h / Math.max(1, bigSum) * (room - small));
  let yL = 0, yR = 0; const sumL = all.reduce((s, p) => s + p.value, 0);
  const st = all.map((p, i) => { const hl = p.value / Math.max(1, sumL) * height, s = { p, l0: yL, l1: yL + hl, r0: yR, r1: yR + hs[i] }; yL += hl; yR += hs[i] + gap; return s; });
  const m = x0 + (x1 - x0) * 0.5;
  return <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height }} accessibilityLabel={`Money in ${mask(format(income, base))}. ${all.map(p => `${p.name} ${mask(format(p.value, base))}`).join(', ')}`}>
    {w > 0 && <Animated.View style={{ position: 'absolute', left: 0, top: 0, height, overflow: 'hidden', width: a.interpolate({ inputRange: [0, 1], outputRange: [x0, x1 + 8] }) }}><Svg width={x1 + 8} height={height}>
      {st.map(({ p, l0, l1, r0, r1 }) => <Path key={p.key} onPress={() => setOn(on === p.key ? null : p.key)} opacity={on && on !== p.key ? 0.25 : 0.94} fill={p.color} d={`M${x0} ${l0}C${m} ${l0} ${m} ${r0} ${x1} ${r0}V${r1}C${m} ${r1} ${m} ${l1} ${x0} ${l1}Z`} />)}
      <Rect x={0} y={0} width={9} height={height} rx={4.5} fill="#fff" />{st.map(({ p, r0, r1 }) => <Rect key={p.key} x={x1 + 1} y={r0} width={6} height={r1 - r0} rx={3} fill={p.color} />)}
    </Svg></Animated.View>}
    {w > 0 && st.map(({ p, r0, r1 }) => <Pressable key={p.key} accessibilityRole="button" accessibilityLabel={`${p.name}, ${mask(format(p.value, base))}`} hitSlop={{ top: 4, bottom: 4, right: 20 }} onPress={() => (on === p.key && p.key !== '_left' && onOpen ? onOpen(p.key) : setOn(p.key))} style={{ position: 'absolute', left: x1 + 13, width: labelW - 13, top: r0, height: r1 - r0, justifyContent: 'center', opacity: on && on !== p.key ? 0.5 : 1 }}>
      {r1 - r0 >= 36 ? <><T v="s" c="#fff" lines={1} style={{ lineHeight: 17 }}>{p.name}</T><T v="sb" c="#fff" lines={1} style={{ lineHeight: 18 }}>{mask(format(p.value, base, { short: true }))}</T></> : on === p.key ? <T v="sb" c="#fff" lines={1}>{mask(format(p.value, base, { short: true }))}</T> : <T v="s" c="#fff" lines={1}>{p.name}</T>}</Pressable>)}
  </View>;
}
function Grow({ h, color, delay, w }: { h: number; color: string; delay: number; w: number | `${number}%` }) {
  const a = useRef(new Animated.Value(0)).current; useEffect(() => { Animated.timing(a, { toValue: h, duration: 520, delay, easing: Easing.out(Easing.back(1.4)), useNativeDriver: false }).start(); }, [h]);
  return <Animated.View style={{ width: w, height: a, backgroundColor: color, borderRadius: 6 }} />;
}
/** Tap a bar to read it. */
export function Bars({ data, base, both, height = 150, sel, onSel }: { data: Point[]; base: string; both?: boolean; height?: number; sel: number; onSel: (i: number) => void }) {
  const t = useTheme(), mx = Math.max(1, ...data.map(d => Math.max(d.expense, both ? d.income : 0))), many = data.length > 14;
  return <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: many ? 1 : 4 }}>{data.map((d, i) => { const on = i === sel; return <Pressable key={d.from} onPress={() => onSel(i)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${new Date(d.from).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, spent ${mask(format(d.expense, base))}`} style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: 6, borderRadius: 12, backgroundColor: on ? (t.dark ? '#ffffff18' : BRAND + '14') : 'transparent' }}>
    <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 3, width: '100%' }}>{both && <Grow w={9} h={Math.max(3, d.income / mx * height)} color="#4DBE88" delay={i * 25} />}<Grow w={both ? 9 : many ? '72%' : 22} h={Math.max(3, d.expense / mx * height)} color={on || both ? (t.dark && !both ? CITRON : t.dark ? '#7F93FF' : BRAND) : t.dark ? '#4C5AA8' : '#A9B5FF'} delay={i * (many ? 8 : 25)} /></View>
    <T v="s" c={on ? t.ink : t.mute} style={{ fontFamily: on ? F.b : F.r, fontSize: many ? 11 : 13, textAlign: 'center', width: many ? 22 : undefined, marginHorizontal: many ? -8 : 0 }}>{many && !on && (i % 5 || Math.abs(i - sel) < 2) ? '\u00a0' : d.label}</T></Pressable>; })}</View>;
}
