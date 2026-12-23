import * as Auth from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import Constants from 'expo-constants';
import { fromGmail, fromGraph, gmailQuery, looksFinancial } from '../core/email';
import type { RawMessage } from '../core/types';
import { isPreview, secure } from './platform';

export type Provider = 'gmail' | 'outlook';
interface Tokens { access: string; refresh?: string; until: number }
const pkg = Constants.expoConfig?.android?.package ?? 'ae.spendsync.app', LIMIT = 200;
const P = {
  gmail: {
    clientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? '', redirect: `${pkg}:/oauthredirect`, scopes: ['https://www.googleapis.com/auth/gmail.readonly'],
    discovery: { authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth', tokenEndpoint: 'https://oauth2.googleapis.com/token', revocationEndpoint: 'https://oauth2.googleapis.com/revoke' },
  },
  outlook: {
    clientId: process.env.EXPO_PUBLIC_MICROSOFT_CLIENT_ID ?? '', redirect: 'spendsync://auth', scopes: ['offline_access', 'https://graph.microsoft.com/Mail.Read'],
    discovery: { authorizationEndpoint: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize', tokenEndpoint: 'https://login.microsoftonline.com/common/oauth2/v2.0/token' },
  },
} as const;
export const isConfigured = (p: Provider) => !isPreview && !!P[p].clientId;
export class SignInExpired extends Error { constructor() { super('Sign-in has expired. Connect again.'); } }
const slot = (p: Provider) => 'mail.' + p;
const keep = (p: Provider, r: Auth.TokenResponse, old?: string) => secure.set(slot(p), JSON.stringify({ access: r.accessToken, refresh: r.refreshToken ?? old, until: Date.now() + (r.expiresIn ?? 3000) * 1000 - 60000 } satisfies Tokens));

/** Sign-in happens in the system browser with PKCE. The app never sees a password. */
export async function connect(p: Provider): Promise<boolean> {
  const c = P[p]; if (!c.clientId) throw new Error('This build has no client ID for ' + p + '.');
  WebBrowser.maybeCompleteAuthSession();
  const q = new Auth.AuthRequest({ clientId: c.clientId, redirectUri: c.redirect, scopes: [...c.scopes], usePKCE: true, extraParams: p === 'gmail' ? { access_type: 'offline' } : {} });
  const r = await q.promptAsync(c.discovery);
  if (r.type === 'error') throw new Error(r.error?.description ?? 'Sign-in did not finish.');
  if (r.type !== 'success') return false;
  await keep(p, await Auth.exchangeCodeAsync({ clientId: c.clientId, code: r.params.code, redirectUri: c.redirect, extraParams: { code_verifier: q.codeVerifier ?? '' } }, c.discovery));
  return true;
}
export async function disconnect(p: Provider) {
  const raw = await secure.get(slot(p)); await secure.del(slot(p));
  if (raw && p === 'gmail') { const t = JSON.parse(raw) as Tokens; try { await Auth.revokeAsync({ token: t.refresh ?? t.access, clientId: P.gmail.clientId }, P.gmail.discovery); } catch { /* The token is already gone from this phone. */ } }
}
async function access(p: Provider): Promise<string> {
  const raw = await secure.get(slot(p)); if (!raw) throw new SignInExpired();
  const t = JSON.parse(raw) as Tokens; if (Date.now() < t.until) return t.access;
  if (!t.refresh) throw new SignInExpired();
  try { const r = await Auth.refreshAsync({ clientId: P[p].clientId, refreshToken: t.refresh }, P[p].discovery); await keep(p, r, t.refresh); return r.accessToken; }
  catch (e) { if (/invalid_grant|interaction_required|expired|revoked/i.test(String((e as Error).message) + String((e as { code?: string }).code))) throw new SignInExpired(); throw e; }
}
async function get<T>(url: string, token: string, headers: Record<string, string> = {}): Promise<T> {
  for (let i = 0; ; i++) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
    try {
      const r = await fetch(url, { headers: { Authorization: 'Bearer ' + token, ...headers }, signal: c.signal });
      if (r.status === 401) throw new SignInExpired();
      if ((r.status === 429 || r.status >= 500) && i < 3) { await new Promise(f => setTimeout(f, 1000 * 2 ** i)); continue; }
      if (!r.ok) throw new Error(`The mail service answered with an error (${r.status}).`);
      return await r.json() as T;
    } finally { clearTimeout(t); }
  }
}
export async function fetchMail(p: Provider, since: number): Promise<{ messages: RawMessage[]; more: boolean }> {
  const token = await access(p), out: RawMessage[] = [];
  if (p === 'gmail') {
    const base = 'https://gmail.googleapis.com/gmail/v1/users/me/messages', ids: string[] = []; let page = '';
    do {
      const r = await get<{ messages?: { id: string }[]; nextPageToken?: string }>(`${base}?maxResults=100&q=${encodeURIComponent(gmailQuery(since))}${page ? '&pageToken=' + encodeURIComponent(page) : ''}`, token);
      ids.push(...(r.messages ?? []).map(m => m.id)); page = r.nextPageToken ?? '';
    } while (page && ids.length < LIMIT);
    for (let i = 0; i < Math.min(ids.length, LIMIT); i += 5) for (const m of await Promise.all(ids.slice(i, Math.min(i + 5, LIMIT)).map(id => get<Parameters<typeof fromGmail>[0]>(`${base}/${encodeURIComponent(id)}?format=full`, token)))) { const x = fromGmail(m); if (x) out.push(x); }
    return { messages: out, more: !!page || ids.length > LIMIT };
  }
  const host = 'https://graph.microsoft.com/';
  let url: string | undefined = `${host}v1.0/me/messages?$top=50&$select=subject,from,receivedDateTime,bodyPreview,body&$orderby=receivedDateTime desc&$filter=receivedDateTime ge ${new Date(since).toISOString()}`, seen = 0;
  while (url && seen < 500 && out.length < LIMIT) {
    if (!url.startsWith(host)) throw new Error('Unexpected address from the mail service.');
    const r: { value: (Parameters<typeof fromGraph>[0] & { bodyPreview?: string })[]; '@odata.nextLink'?: string } = await get(url, token, { Prefer: 'outlook.body-content-type="text"' });
    seen += r.value.length;
    for (const m of r.value) if (looksFinancial(m.subject ?? '', m.bodyPreview ?? '')) { const x = fromGraph(m); if (x) out.push(x); }
    url = r['@odata.nextLink'];
  }
  return { messages: out, more: !!url };
}
