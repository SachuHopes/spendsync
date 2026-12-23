/** Everything that touches the phone. platform.web.ts is the browser stand-in used for previews and screen checks. */
import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';
import * as SQLite from 'expo-sqlite';
import { sqlRepo, type Repo } from '../data/repo';

const DB = 'spendsync.db', DB_KEY = 'db.key', DEVICE_ONLY = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
export const isPreview = false;
export const random = (n: number) => Crypto.getRandomBytes(n);
export const secure = {
  get: (k: string) => SecureStore.getItemAsync(k, DEVICE_ONLY),
  set: (k: string, v: string) => SecureStore.setItemAsync(k, v, DEVICE_ONLY),
  del: (k: string) => SecureStore.deleteItemAsync(k, DEVICE_ONLY),
};
let repo: Promise<Repo> | null = null;
export const openRepo = () => (repo ??= (async () => {
  let key = await secure.get(DB_KEY);
  if (!key) { key = Array.from(random(32), b => b.toString(16).padStart(2, '0')).join(''); await secure.set(DB_KEY, key); }
  const db = await SQLite.openDatabaseAsync(DB);
  await db.execAsync(`PRAGMA key = "x'${key}'"`);
  // If the build lost SQLCipher the data would be plain text. Stop instead.
  const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
  if (!cipher?.cipher_version) throw new Error('Encrypted storage is missing from this build.');
  await db.execAsync('PRAGMA journal_mode = WAL');
  return sqlRepo({ run: async (q, a = []) => { await db.runAsync(q, a); }, all: (q, a = []) => db.getAllAsync(q, a), tx: f => db.withTransactionAsync(f) });
})().catch(e => { repo = null; throw e; }));

export async function biometricsReady() { return (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync()); }
export async function biometricUnlock() { return (await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock SpendSync', cancelLabel: 'Use PIN', disableDeviceFallback: true })).success; }

export async function shareFile(name: string, data: Uint8Array | string, mimeType: string) {
  const f = new File(Paths.cache, name);
  if (f.exists) f.delete();
  f.create(); f.write(data);
  try { await Sharing.shareAsync(f.uri, { mimeType, dialogTitle: name }); } finally { if (f.exists) f.delete(); }
}
export async function pickFile(): Promise<Uint8Array | null> {
  const r = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
  if (r.canceled) return null;
  const f = new File(r.assets[0].uri);
  try { return await f.bytes(); } finally { f.delete(); }
}
export const tap = () => { Haptics.selectionAsync().catch(() => {}); };
export const thud = () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };
