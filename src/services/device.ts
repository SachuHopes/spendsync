import { AppState, Linking, PermissionsAndroid, Platform } from 'react-native';
import Native from '../../modules/spendsync-native';
import type { RawMessage } from '../core/types';
export const available = !!Native && Platform.OS === 'android';
export const smsGranted = () => available && Native!.isSmsGranted();
export const alertsGranted = () => available && Native!.isNotificationAccessGranted();
export async function askSms(): Promise<'granted' | 'denied' | 'blocked'> {
  if (!available) return 'blocked';
  const P = PermissionsAndroid.PERMISSIONS, r = await PermissionsAndroid.requestMultiple([P.READ_SMS, P.RECEIVE_SMS]), v = Object.values(r);
  if (v.every(x => x === 'granted')) return 'granted';
  return v.includes('never_ask_again') ? 'blocked' : 'denied';
}
export const openAlertSettings = () => Native?.openNotificationAccess();
export const openAppSettings = () => Linking.openSettings();
export const setSource = (s: 'sms' | 'notification', on: boolean) => Native?.setSource(s, on);
export const readSms = async (since: number): Promise<RawMessage[]> => (Native ? await Native.readSms(since, 20000) : []);
/** Hands over queued messages and removes them only after `save` has finished. */
export async function drain(save: (m: RawMessage[]) => Promise<void>): Promise<number> {
  if (!Native) return 0;
  const q = await Native.peekQueue(); if (!q.length) return 0;
  await save(q.map(({ id: _, ...m }) => m)); await Native.removeFromQueue(q.map(m => m.id)); return q.length;
}
export const clearQueue = async () => { await Native?.clearQueue(); };
export function onMessages(f: () => void) {
  const a = Native?.addListener('onMessage', f), b = AppState.addEventListener('change', s => { if (s === 'active') f(); });
  return () => { a?.remove(); b.remove(); };
}
