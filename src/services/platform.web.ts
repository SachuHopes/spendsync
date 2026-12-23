import type { Repo } from '../data/repo';
import { emptyState } from '../core/pipeline';
/** Preview only: keeps data in memory, encrypts nothing and reaches no phone feature. */
export const isPreview = true;
const mem = new Map<string, string>();
export const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
export const secure = { get: async (k: string) => mem.get(k) ?? null, set: async (k: string, v: string) => { mem.set(k, v); }, del: async (k: string) => { mem.delete(k); } };
export const openRepo = async (): Promise<Repo> => ({ load: async () => emptyState(), save: async () => {}, wipe: async () => {} });
export const biometricsReady = async () => false;
export const biometricUnlock = async () => false;
export const shareFile = async (_n: string, _d: Uint8Array | string, _m: string): Promise<void> => { throw new Error('Saving files works in the Android app, not in this preview.'); };
export const pickFile = async (): Promise<Uint8Array | null> => { throw new Error('Opening files works in the Android app, not in this preview.'); };
export const tap = () => {};
export const thud = () => {};
