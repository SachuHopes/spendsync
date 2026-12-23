import { gcm } from '@noble/ciphers/aes.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { strFromU8, strToU8, unzlibSync, zlibSync } from 'fflate';
import type { State } from './types';
/**
 * Backup file: "SSB1", 16-byte salt, 12-byte nonce, then AES-256-GCM over the compressed data.
 * The key comes from the passphrase through scrypt and is never stored, so a lost passphrase cannot be recovered.
 */
const MAGIC = strToU8('SSB1'), N = 2 ** 15;
const key = (p: string, salt: Uint8Array) => scryptAsync(p.normalize('NFKC'), salt, { N, r: 8, p: 1, dkLen: 32 });
export async function seal(state: State, settings: unknown, pass: string, random: (n: number) => Uint8Array): Promise<Uint8Array> {
  if (pass.length < 10) throw new Error('Use a passphrase of at least 10 characters.');
  const salt = random(16), nonce = random(12), body = gcm(await key(pass, salt), nonce, MAGIC).encrypt(zlibSync(strToU8(JSON.stringify({ v: 1, state, settings }))));
  const out = new Uint8Array(32 + body.length); out.set(MAGIC); out.set(salt, 4); out.set(nonce, 20); out.set(body, 32); return out;
}
export async function open(file: Uint8Array, pass: string): Promise<{ state: State; settings: Record<string, unknown> }> {
  if (file.length < 48 || strFromU8(file.slice(0, 4)) !== 'SSB1') throw new Error('This is not a SpendSync backup.');
  let raw: Uint8Array;
  try { raw = gcm(await key(pass, file.slice(4, 20)), file.slice(20, 32), MAGIC).decrypt(file.slice(32)); } catch { throw new Error('Wrong passphrase, or the file is damaged.'); }
  const o = JSON.parse(strFromU8(unzlibSync(raw)));
  if (o?.v !== 1 || !Array.isArray(o.state?.transactions)) throw new Error('This backup is from a version I can’t read.');
  return o;
}
