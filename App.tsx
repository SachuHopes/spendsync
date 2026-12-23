import React, { useEffect, useRef } from 'react';
import { AppState, Platform, Pressable, View } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Onest_400Regular } from '@expo-google-fonts/onest/400Regular';
import { Onest_500Medium } from '@expo-google-fonts/onest/500Medium';
import { Onest_700Bold } from '@expo-google-fonts/onest/700Bold';
import { Onest_800ExtraBold } from '@expo-google-fonts/onest/800ExtraBold';
import { ChartNoAxesColumn, House, List, MessageCircleQuestion, Target } from 'lucide-react-native';
import { BRAND, F, INK, CITRON, Notes, Skeleton, T, useTheme } from './src/ui/kit';
import { AlertsSetup, Lock, MailSetup, Profile, SmsSetup, Splash, Welcome } from './src/screens/Start';
import Home, { Dates } from './src/screens/Home';
import Activity, { Add, Entry } from './src/screens/Activity';
import Insights from './src/screens/Insights';
import Plan, { BillAdd, Bills, BudgetEdit, Goal, GoalEdit } from './src/screens/Plan';
import Ask from './src/screens/Ask';
import { Account, AccountEdit, Accounts } from './src/screens/Money';
import { Alerts, PinSet, Privacy, Rules, Settings, Sync } from './src/screens/More';
import { boot, lock, sync, useApp } from './src/store';
import { onMessages } from './src/services/device';
import { schedule } from './src/services/background';

const Stack = createNativeStackNavigator(), Tab = createBottomTabNavigator();
const TABS = { Home: House, Activity: List, Ask: MessageCircleQuestion, Insights: ChartNoAxesColumn, Plan: Target } as const;
function Tabs({ state, navigation }: BottomTabBarProps) {
  const t = useTheme(), i = useSafeAreaInsets();
  return <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: t.card, borderTopWidth: 1, borderColor: t.line, paddingTop: 8, paddingBottom: 8 + i.bottom, paddingHorizontal: 8 }}>{state.routes.map((r, n) => { const on = state.index === n, I = TABS[r.name as keyof typeof TABS]; return <Pressable key={r.key} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={r.name} onPress={() => { const e = navigation.emit({ type: 'tabPress', target: r.key, canPreventDefault: true }); if (!on && !e.defaultPrevented) navigation.navigate(r.name); }} style={{ flex: 1, alignItems: 'center', gap: 3, minHeight: 50 }}><View style={{ width: 56, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? CITRON : 'transparent' }}><I size={22} color={on ? INK : t.mute} strokeWidth={on ? 2.5 : 2} /></View><T v="s" c={on ? t.ink : t.mute} style={{ fontSize: 12, lineHeight: 15, fontFamily: on ? F.b : F.m }}>{r.name}</T></Pressable>; })}</View>;
}
const Main = () => <Tab.Navigator tabBar={p => <Tabs {...p} />} screenOptions={{ headerShown: false }}><Tab.Screen name="Home" component={Home} /><Tab.Screen name="Activity" component={Activity as React.ComponentType<object>} /><Tab.Screen name="Ask" component={Ask} /><Tab.Screen name="Insights" component={Insights} /><Tab.Screen name="Plan" component={Plan} /></Tab.Navigator>;
const PAGES = { Entry, Add, Dates, Accounts, Account, AccountEdit, BudgetEdit, Goal, GoalEdit, Bills, BillAdd, Alerts, Settings, Rules, Sync, Privacy, PinSet, SmsSetup, MailSetup, AlertsSetup } as unknown as Record<string, React.ComponentType<object>>;

/** A fault in one screen shows a way back instead of a blank app. Nothing about it is sent anywhere. */
class Guard extends React.Component<{ children: React.ReactNode }, { bad: boolean }> { state = { bad: false }; static getDerivedStateFromError() { return { bad: true }; } render() { return this.state.bad ? <Splash error="Something went wrong on that screen. Your saved data is safe." retry={() => this.setState({ bad: false })} /> : this.props.children; } }

function Root() {
  const { ready, error, locked, set } = useApp(), t = useTheme(), away = useRef(0);
  useEffect(() => { boot().catch(() => {}); }, []);
  useEffect(() => {
    if (!ready || !set.onboarded) return;
    sync('open').catch(() => {}); schedule(set.background && (set.sms || set.alerts || set.gmail.on || set.outlook.on)).catch(() => {});
    return onMessages(() => { sync('open').catch(() => {}); });
  }, [ready, set.onboarded, set.background, set.sms, set.alerts, set.gmail.on, set.outlook.on]);
  useEffect(() => { const s = AppState.addEventListener('change', x => { if (x === 'background') away.current = Date.now(); if (x === 'active' && away.current && Date.now() - away.current > set.lockAfter * 1000) lock(); }); return () => s.remove(); }, [set.lockAfter]);
  if (!ready) return <Splash error={error} retry={() => { boot().catch(() => {}); }} />;
  if (locked) return <Lock />;
  const th = { ...DefaultTheme, dark: t.dark, colors: { ...DefaultTheme.colors, background: t.bg, card: t.bg, text: t.ink, primary: BRAND, border: t.line } };
  return <NavigationContainer theme={th} documentTitle={{ enabled: false }}><StatusBar style={t.dark || !set.onboarded ? 'light' : 'dark'} /><Stack.Navigator screenOptions={{ headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: t.bg } }}>
    {set.onboarded ? <Stack.Group><Stack.Screen name="Main" component={Main} />{Object.entries(PAGES).map(([n, C]) => <Stack.Screen key={n} name={n} component={C} />)}</Stack.Group> : <Stack.Group><Stack.Screen name="Welcome" component={Welcome} /><Stack.Screen name="Profile" component={Profile} /><Stack.Screen name="SmsSetup" component={SmsSetup} /><Stack.Screen name="MailSetup" component={MailSetup} /></Stack.Group>}
  </Stack.Navigator></NavigationContainer>;
}
const Waiting = () => { const i = useSafeAreaInsets(); return <View style={{ flex: 1, padding: 20, paddingTop: i.top + 20, gap: 14 }}><Skeleton h={44} w="50%" /><Skeleton h={300} r={32} /><Skeleton h={90} /><Skeleton h={90} /></View>; };
export default function App() {
  const [ok, bad] = useFonts({ Onest_400Regular, Onest_500Medium, Onest_700Bold, Onest_800ExtraBold });
  const app = <SafeAreaProvider><Guard>{ok || bad ? <Root /> : <Waiting />}</Guard><Notes /></SafeAreaProvider>;
  return Platform.OS === 'web' ? <View style={{ flex: 1, backgroundColor: '#D9DCE8', alignItems: 'center' }}><View style={{ flex: 1, width: '100%', maxWidth: 460, overflow: 'hidden' }}>{app}</View></View> : app;
}
