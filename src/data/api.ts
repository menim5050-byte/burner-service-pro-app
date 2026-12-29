// All network calls. Each throws a typed error so the screens can show a clear Hebrew message.
import type { Session } from '@supabase/supabase-js';
import type { CatalogSnapshot, Decision, UserInput } from '../engine/types';
import type { HmiCatalog } from '../hmi/types';
import hmiGaps from '../hmi/gaps.json';
import rwfGaps from '../hmi/gaps-rwf.json';
import mmtGaps from '../hmi/gaps-mmt.json';
import type { AskAnswer, AskMode } from '../ai/core';
import type { AskImage } from '../ai/media';
import type { PanelKind } from '../panel/csv';
import { supabase } from './client';
import { rowsToCatalog, rowsToGuides, rowsToHmi, type HmiGuideRow, type ParamRow, type HmiRow, type FaultCodeRow, type FieldCaseRow, type SourceDocRow, type UnitRow } from './mappers';

export class NetError extends Error {}
const db = () => { if (!supabase) throw new NetError('demo'); return supabase; };
/** No connection, or a sign-in that could not be renewed (weak signal): use the copy on the phone. Without a live sign-in the
 *  server would answer as to a stranger, and an empty list must never replace the saved copy. */
/** With no signal the client tries for up to 25 s to renew an old sign-in and holds every call meanwhile: 4 s are enough here. */
const liveSignIn = (): Promise<boolean> => Promise.race([
  db().auth.getSession().then((r) => !!r.data.session, () => false), new Promise<boolean>((r) => { setTimeout(() => r(false), 4_000); })]);
const online = async () => {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new NetError('offline');
  if (!(await liveSignIn())) throw new NetError('offline');
};
/** The person who last signed in on this phone, when the sign-in has run out and there is no signal to renew it. A sign-in
 *  that was ended (sign-out, blocked, password changed) is deleted from the phone by the client, so it is not found here. */
export function savedSession(): Session | null {
  try {
    const key = Object.keys(localStorage).find((k) => /^sb-.+-auth-token$/.test(k));
    const s = key ? JSON.parse(localStorage.getItem(key)!) as Session : null;
    return s?.refresh_token && s.user?.id ? s : null;
  } catch { return null; }
}
/** Reads give up after 8 s (including the client's own retries) so the cached copy is used quickly. */
const readSignal = () => AbortSignal.timeout(8_000);
const VISIBLE = ['verified', 'partially_verified'];

/** Only a network failure (offline, timeout, fetch error) may fall back to the cached copy. Auth and RLS errors never do. */
function isNetworkFailure(e: unknown): boolean {
  if (e instanceof NetError && e.message === 'offline') return true;
  const m = e instanceof Error ? `${e.name} ${e.message}` : String(e);
  return /abort|timeout|timed out|failed to fetch|networkerror|network request failed|load failed/i.test(m);
}

// Offline copies are kept per user, and removed on sign-out, so a shared phone never shows one user's sites to another.
const CACHE_PREFIX = 'bsp-cache-v2';
const cacheKey = (uid: string, what: 'units' | 'catalog' | 'hmi') => `${CACHE_PREFIX}:${uid}:${what}`;
function readCache<T>(uid: string, what: 'units' | 'catalog' | 'hmi'): T | null {
  try { const raw = localStorage.getItem(cacheKey(uid, what)); return raw ? (JSON.parse(raw) as T) : null; } catch { return null; }
}
function writeCache(uid: string, what: 'units' | 'catalog' | 'hmi', v: unknown) {
  if (savedSession()?.user.id !== uid) return;   // an answer that arrives after signing out must not leave a copy behind
  try { localStorage.setItem(cacheKey(uid, what), JSON.stringify(v)); } catch { /* full storage: run without cache */ }
}
export function clearCaches(): void {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && (k.startsWith(CACHE_PREFIX) || k.startsWith('bsp-units-cache') || k.startsWith('bsp-catalog-cache') || k.startsWith('bsp-hmi-cache'))) keys.push(k); }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch { /* storage unavailable */ }
}

/** The shared field account (Meni, 7.12.2026): one password, given by Meni, opens the app.
 *  The password is checked by Supabase Auth on the server; it is never in this code. Meni changes it from the admin window (admin.setPassword). */
export const SHARED_LOGIN_EMAIL = 'field.technician@example.com';
export const signInShared = (password: string) => signInPassword(SHARED_LOGIN_EMAIL, password);

/** Sign-in with e-mail and password (admin entry). Accounts are created by the site owner in Supabase; there is no sign-up in the app. */
export async function signInPassword(email: string, password: string): Promise<void> {
  const { error } = await db().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) throw new NetError(error.message);
}

/** An old sign-in with no signal cannot be closed through the client (it first tries to renew it and gives up), so after a few
 *  seconds the copy on this phone is deleted here. Otherwise a shared phone would open the same account again. */
async function closeSignIn(): Promise<void> {
  const keys = () => { try { return Object.keys(localStorage).filter((k) => /^sb-.+-auth-token/.test(k)); } catch { return []; } };
  const id = (k: string) => { const raw = localStorage.getItem(k) ?? ''; try { return signInId((JSON.parse(raw) as Session).access_token) ?? raw; } catch { return raw; } };
  const old = new Map(keys().map((k) => [k, id(k)]));
  closing++;
  const done = db().auth.signOut({ scope: 'local' }).catch(() => undefined).finally(() => { closing--; });
  await Promise.race([done, new Promise((r) => { setTimeout(r, 4_000); })]);
  // Only the sign-in that was open when leaving began: someone may have signed in again meanwhile (code-doctor 29.12).
  for (const k of keys()) if (old.has(k) && old.get(k) === id(k)) localStorage.removeItem(k);
}
/** Which sign-in a token belongs to (stays the same when the token is renewed). */
export function signInId(token: string | undefined): string | null {
  try { return (JSON.parse(atob(token!.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/'))) as { session_id?: string }).session_id ?? null; } catch { return null; }
}
let closing = 0;
/** True while this phone itself is leaving. A sign-out seen at any other time came from the server (password changed, blocked, released). */
export const isLeavingHere = () => closing > 0;
/** Closes the sign-in on THIS phone only. Never on all phones (Meni 29.12.2026: he uses two phones, and leaving one closed the
 *  other; a refused second phone of a customer also closed the customer's own phone). A password change still ends the others.
 *  Works with no internet too (trial end, Meni 18.12). */
export async function signOutHere(): Promise<void> {
  clearCaches();
  await closeSignIn();
}

/** Owner "forgot password" (Meni 18.12): Supabase e-mails a one-time link back to this page.
 *  Customer accounts have no real mailbox, so they are refused here. */
export async function sendOwnerReset(email: string): Promise<void> {
  const e = email.trim();
  if (/@(customers\.)?example\.com$/i.test(e)) throw new Error('not_owner_email');
  const { error } = await db().auth.resetPasswordForEmail(e, { redirectTo: window.location.origin + window.location.pathname });
  if (error) throw error;
}

/** Sets a new password for the signed-in account (owner after a reset link, or from the admin window). */
export async function setMyPassword(password: string): Promise<void> {
  const { error } = await db().auth.updateUser({ password });
  if (error) throw error;
}

/** True when the signed-in user is an app owner (Meni). The server decides (public.is_app_owner). */
export async function isAppOwner(): Promise<boolean> {
  const { data, error } = await db().rpc('is_app_owner');
  return !error && data === true;
}

/** Customer entry (Meni, 8.12.2026): each customer has a user name + password, made by the owner in the admin window.
 *  An empty user name = the old shared account (no device lock). */
export const customerEmail = (username: string) => {
  const u = username.trim().toLowerCase();
  return u ? `${u}@customers.example.com` : SHARED_LOGIN_EMAIL;
};
/** A customer added by e-mail (Meni, 24.12.2026) signs in under a user name made from that address, so no real
 *  mailbox is ever used by the sign-in server. Same formula as admin_add_email_customer in the database. */
/** Lower case, without the invisible direction marks that come with an address pasted from a chat. */
export const cleanEmail = (email: string) => email.replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').trim().toLowerCase();
export async function emailUsername(email: string): Promise<string> {
  const data = new TextEncoder().encode(cleanEmail(email));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return `m-${Array.from(hash.slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('')}`;
}
/** The customer types a user name or the e-mail the owner added them with. */
export async function signInCustomer(username: string, password: string): Promise<void> {
  const u = username.includes('@') ? await emailUsername(username) : username;
  await signInPassword(customerEmail(u), password);
}

/** Random id of this browser, kept until the browser data is cleared. Only its hash is stored on the server. */
export function deviceToken(): string {
  const K = 'bsp-device-token';
  try {
    let t = localStorage.getItem(K);
    if (!t) { t = crypto.randomUUID() + crypto.randomUUID(); localStorage.setItem(K, t); }
    return t;
  } catch { return ''; }
}

export type DeviceState = 'ok' | 'other_device' | 'blocked' | 'not_customer' | 'trial_expired' | 'needs_master' | 'offline';
/** Binds a customer to this device on first entry; later entries must come from the same device (checked by the server). */
export async function claimDevice(): Promise<DeviceState> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return 'offline';
  if (!(await liveSignIn())) return 'offline';
  const { data, error } = await db().rpc('claim_device', { p_token: deviceToken() });
  if (error) return 'offline';   // no answer: keep working from the offline copy; the server still refuses data to a wrong device
  return (['ok', 'other_device', 'blocked', 'not_customer', 'trial_expired', 'needs_master'].includes(data as string) ? data : 'offline') as DeviceState;
}

/** Super password (Meni, 18.12.2026): a new phone of a customer is bound only after Meni's super password is typed on it.
 *  The server compares it with a bcrypt hash and locks this customer's tries for 15 minutes after 5 wrong ones. */
export type MasterAnswer = 'ok' | 'wrong' | 'locked' | 'other_device' | 'blocked' | 'error';
export const masterAnswer = (data: unknown): MasterAnswer =>
  data === 'ok' ? 'ok' : data === 'master_wrong' ? 'wrong' : data === 'master_locked' ? 'locked'
    : data === 'other_device' ? 'other_device' : data === 'blocked' || data === 'not_customer' || data === 'trial_expired' ? 'blocked' : 'error';
export async function claimDeviceWithMaster(master: string): Promise<MasterAnswer> {
  try {
    const { data, error } = await db().rpc('claim_device_master', { p_token: deviceToken(), p_master: master });
    return error ? 'error' : masterAnswer(data);
  } catch { return 'error'; }
}

/** Trial link (Meni, 14.12.2026): end of this user's trial from the server.
 *  ok:false = the server did not answer (network, or an older server): never read that as "not a trial" (Codex review 14.12). */
export type TrialEndLookup = { ok: true; end: Date | null } | { ok: false };
export async function myTrialEnd(): Promise<TrialEndLookup> {
  try {
    const { data, error } = await db().rpc('my_trial_end');
    if (error) return { ok: false };
    if (data === null) return { ok: true, end: null };
    if (typeof data !== 'string') return { ok: false };
    const end = new Date(data);
    return Number.isNaN(end.getTime()) ? { ok: false } : { ok: true, end };
  } catch { return { ok: false }; }
}
/** The trial's end is also kept on the phone, so an ended trial does not open from the offline copy. */
const TRIAL_KEY = (uid: string) => `bsp-trial-end:${uid}`;
export function saveTrialEnd(uid: string, end: Date): void { try { localStorage.setItem(TRIAL_KEY(uid), end.toISOString()); } catch { /* no storage */ } }
export function savedTrialEnd(uid: string): Date | null {
  try { const v = localStorage.getItem(TRIAL_KEY(uid)); const d = v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d : null; } catch { return null; }
}

/** After a trial ends, this phone shows the "about" window instead of the sign-in screen, also after a reload (Meni 18.12).
 *  Cleared by a new trial link or by "I have a user name and password". */
const TRIAL_OVER_KEY = 'bsp-trial-over';
export type TrialOver = '' | 'over' | 'invalid';
export function markTrialOver(kind: 'over' | 'invalid' = 'over'): void { try { localStorage.setItem(TRIAL_OVER_KEY, kind); } catch { /* no storage: shown until reload */ } }
export function clearTrialOver(): void { try { localStorage.removeItem(TRIAL_OVER_KEY); } catch { /* no storage */ } }
export function trialOverMarked(): TrialOver {
  try { const v = localStorage.getItem(TRIAL_OVER_KEY); return v === 'over' || v === 'invalid' ? v : ''; } catch { return ''; }
}

/** A trial account's user name is always trial-<10 hex> (made by makeTrialCredentials). */
export const TRIAL_USER = /^trial-[0-9a-f]{10}$/;
export const isTrialEmail = (email: string | null | undefined) => TRIAL_USER.test((email ?? '').replace(/@customers\.example\.com$/, ''));

export type TrialGate = { kind: 'open'; end: Date | null } | { kind: 'over' } | { kind: 'unknown' };
/** Decides at entry whether the app may open (fail closed, Codex review 14.12):
 *  - the server's answer wins; if it did not answer, the end saved on this phone decides;
 *  - a trial account whose end is not known does NOT open (no timer = no limit), it asks to open the link again. */
export function trialGate(state: DeviceState, lookup: TrialEndLookup | null, saved: Date | null, isTrial: boolean, now: number): TrialGate {
  if (state === 'trial_expired') return { kind: 'over' };
  const end = lookup && lookup.ok ? lookup.end : saved;
  if (end) return end.getTime() <= now ? { kind: 'over' } : { kind: 'open', end };
  return isTrial ? { kind: 'unknown' } : { kind: 'open', end: null };
}

/** A trial link carries a random user name and password after '#trial=' (the part after # never reaches any server log). */
export function makeTrialCredentials(): { username: string; password: string } {
  const hex = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
  return { username: `trial-${hex(5)}`, password: hex(16) };
}
export const trialLink = (username: string, password: string) =>
  `${location.origin}${location.pathname}#trial=${username}.${password}`;
/** Reads a trial link from the address bar. Read-only, so it is safe in a React state initializer (Codex review 14.12). */
export function parseTrialHash(hash: string): { username: string; password: string } | null {
  const m = /^#trial=(trial-[0-9a-f]{10})\.([0-9a-f]{32})$/.exec(hash);
  return m ? { username: m[1]!, password: m[2]! } : null;
}

/** Personal customer link (Meni, 24.12.2026): the same idea with no time limit, after '#join='. The server rules are
 *  unchanged: one phone, the super password if one is set, and block or remove close it.
 *  The password has no look-alike letters, because the customer may have to type it on an iPhone home-screen app. */
const LINK_LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';   // 31 letters
export function makeCustomerPassword(): string {
  let out = '';
  while (out.length < 10) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      if (b < 248 && out.length < 10) out += LINK_LETTERS[b % 31];   // 248 = 8 * 31, so every letter is equally likely
    }
  }
  return out;
}
export const joinLink = (username: string, password: string) =>
  `${location.origin}${location.pathname}#join=${username}.${password}`;
export function parseJoinHash(hash: string): { username: string; password: string } | null {
  const m = /^#join=(m-[0-9a-f]{24})\.([a-z0-9]{10})$/.exec(hash);
  return m ? { username: m[1]!, password: m[2]! } : null;
}

export type LinkEntry = { kind: 'trial' | 'join'; username: string; password: string };
export function parseLinkHash(hash: string): LinkEntry | null {
  const t = parseTrialHash(hash);
  if (t) return { kind: 'trial', ...t };
  const j = parseJoinHash(hash);
  return j ? { kind: 'join', ...j } : null;
}
export const readLinkFromUrl = () => (typeof location === 'undefined' ? null : parseLinkHash(location.hash));
/** Removes the link from the address bar (called from an effect, after the credentials are in state). */
export function clearLinkFromUrl(): void {
  if (/^#(trial|join)=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search);
}

export interface CustomerRow { user_id: string; name: string; username: string; device_lock: boolean; has_device: boolean; device_bound_at: string | null; blocked: boolean; last_sign_in_at: string | null; created_at: string; trial_minutes?: number | null; trial_ends_at?: string | null; email?: string | null }
const rpc = async <T,>(fn: string, args?: Record<string, unknown>): Promise<T> => {
  const { data, error } = await db().rpc(fn, args);
  if (error) throw new NetError(error.message);
  return data as T;
};
/** Owner only (the server refuses anyone else). */
export const admin = {
  list: () => rpc<CustomerRow[]>('admin_list_customers'),
  add: (name: string, username: string, password: string) => rpc<string>('admin_add_customer', { p_name: name, p_username: username, p_password: password }),
  addByEmail: (name: string, email: string, password: string) => rpc<string>('admin_add_email_customer', { p_name: name, p_email: email, p_password: password }),
  addTrial: (name: string, username: string, password: string, minutes: number) => rpc<string>('admin_add_trial', { p_name: name, p_username: username, p_password: password, p_minutes: minutes }),
  setPassword: (user: string, password: string) => rpc<void>('admin_set_customer_password', { p_user: user, p_password: password }),
  block: (user: string, blocked: boolean) => rpc<void>('admin_block_customer', { p_user: user, p_blocked: blocked }),
  releaseDevice: (user: string) => rpc<void>('admin_release_device', { p_user: user }),
  remove: (user: string) => rpc<void>('admin_remove_customer', { p_user: user }),
  /** When the super password was last set (null = never). */
  masterStatus: () => rpc<string | null>('admin_master_status'),
  setMaster: (password: string) => rpc<void>('admin_set_master_password', { p_password: password }),
};

/** Asks the server whether this session still exists. A session ended by a password change is signed out here.
 *  No network (or any other failure) keeps the session: the offline copy stays usable. */
export async function sessionEnded(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
  const { error } = await db().auth.getUser();
  return !!error && (error.status === 401 || error.status === 403);
}

/** Claims e-mail invitations, then returns the units the user may see (RLS decides). */
export async function loadUnits(uid: string): Promise<{ units: UnitRow[]; fromCache: string | null }> {
  try {
    await online();
    const c = db();
    const claim = await c.rpc('claim_my_invites');
    if (claim.error) throw new NetError(claim.error.message);
    const { data, error } = await c.from('units').select('*, sites(name, phone)').order('tag').abortSignal(readSignal());
    if (error) throw new NetError(error.message);
    const units = (data ?? []) as UnitRow[];
    writeCache(uid, 'units', { savedAt: new Date().toISOString(), units });
    return { units, fromCache: null };
  } catch (e) {
    // Offline: the units this user saw last time on this device (read only; saving still needs the server).
    const c = isNetworkFailure(e) ? readCache<{ savedAt: string; units: UnitRow[] }>(uid, 'units') : null;
    if (!c) throw e;
    return { units: c.units, fromCache: c.savedAt };
  }
}

export interface CachedCatalog { savedAt: string; rows: FaultCodeRow[]; docs: SourceDocRow[]; params?: ParamRow[] | null; cases?: FieldCaseRow[] | null }

export async function loadCatalog(uid: string): Promise<{ catalog: CatalogSnapshot; fromCache: string | null; casesFresh: boolean }> {
  try {
    await online();
    const c = db();
    const [codes, docs, prm, fc] = await Promise.all([
      // fault_code_checks(*) also works on a server that has no param_refs column yet.
      c.from('fault_codes').select('*, fault_code_checks(*)').eq('published', true).in('status', VISIBLE).order('canonical_code').abortSignal(readSignal()),
      c.from('source_documents').select('id,title,publication_no,pdf_page_offset').abortSignal(readSignal()),
      c.from('lamtec_parameters').select('id,param_no,source_document_id,section,printed_page,pdf_page,title_en,title_he,min_value,max_value,default_value,text_en,text_he')
        .eq('published', true).in('status', VISIBLE).abortSignal(readSignal()),
      c.from('field_cases').select('*, field_case_checks(*)').eq('published', true).abortSignal(readSignal())
        // a server with field_cases but without the checks log yet: the cases still load, without their log
        .then((r) => (r.error ? c.from('field_cases').select('*').eq('published', true).abortSignal(readSignal()) : r)),
    ]);
    if (codes.error) throw new NetError(codes.error.message);
    if (docs.error) throw new NetError(docs.error.message);
    const rows = codes.data as FaultCodeRow[]; const d = docs.data as SourceDocRow[];
    // The parameter explanations are an addition: if they cannot be read, the code cards still load (without them).
    const p = prm.error ? null : (prm.data as ParamRow[]);
    // Field cases too: a server without the table yet still loads the code cards.
    // When only this read fails, the cases already on this phone stay; they must not look deleted.
    const f = fc.error ? readCache<CachedCatalog>(uid, 'catalog')?.cases ?? null : (fc.data as FieldCaseRow[]);
    const catalog = rowsToCatalog(rows, d, p, f);
    writeCache(uid, 'catalog', { savedAt: new Date().toISOString(), rows, docs: d, params: p, cases: f } satisfies CachedCatalog);
    return { catalog, fromCache: null, casesFresh: !fc.error };
  } catch (e) {
    const cached = isNetworkFailure(e) ? readCache<CachedCatalog>(uid, 'catalog') : null;
    if (!cached) throw e;
    return { catalog: rowsToCatalog(cached.rows, cached.docs, cached.params ?? null, cached.cases ?? null), fromCache: cached.savedAt, casesFresh: false };
  }
}

export interface EventRow { id: string; created_at: string; raw_input: string; decision_state: Decision['state']; summary: Decision['summary']; unit_id: string }

export async function saveEvent(args: { clientRequestId: string; siteId: string; unitId: string; input: UserInput; decision: Decision }): Promise<void> {
  const { decision: d } = args;
  const { error } = await db().from('events').insert({
    client_request_id: args.clientRequestId, site_id: args.siteId, unit_id: args.unitId,
    raw_input: d.rawInput, decision_state: d.state, rule_id: d.summary.meta.ruleId,
    logic_version: d.summary.meta.logicVersion, content_version: d.summary.meta.contentVersion,
    input: args.input, summary: d.summary,
  });
  if (!error) return;
  // 23505 = the same save arrived twice (A12). Count it as saved only if this user can see that stored row.
  if (error.code === '23505') {
    const { data } = await db().from('events').select('id').eq('client_request_id', args.clientRequestId).eq('unit_id', args.unitId).maybeSingle();
    if (data) return;
  }
  throw new NetError(error.message);
}

export async function loadEvents(unitId: string): Promise<EventRow[]> {
  const { data, error } = await db().from('events').select('id,created_at,raw_input,decision_state,summary,unit_id')
    .eq('unit_id', unitId).order('created_at', { ascending: false }).limit(50);
  if (error) throw new NetError(error.message);
  return (data ?? []) as EventRow[];
}

/** HMI content (S2). Book gaps travel with the app; rows come from the server, with an offline copy. */
/** Rows of both book modules share the tables; they are split by source document: S2 boiler panel, S4 Siemens RWF55, S5 MMT 452 level probe. */
function splitBooks(r: HmiRow[], d: SourceDocRow[], g: HmiGuideRow[], gaps: string[]): { hmi: HmiCatalog; rwf: HmiCatalog; mmt: HmiCatalog; lam: HmiCatalog } {
  const of = (doc: string, gp: string[]) => ({ ...rowsToHmi(r.filter((x) => x.source_document_id === doc), d, gp), guides: rowsToGuides(g.filter((x) => x.source_document_id === doc), d) });
  return { hmi: of('S2', gaps), rwf: of('S4', rwfGaps as string[]), mmt: of('S5', mmtGaps as string[]), lam: of('S3', []) };
}

export async function loadHmi(uid: string): Promise<{ hmi: HmiCatalog; rwf: HmiCatalog; mmt: HmiCatalog; lam: HmiCatalog; fromCache: string | null }> {
  const gaps = hmiGaps as string[];
  try {
    await online();
    const c = db();
    const [rows, docs, guides] = await Promise.all([
      c.from('hmi_entries').select('*').eq('published', true).in('status', VISIBLE).order('id').abortSignal(readSignal()),
      c.from('source_documents').select('id,title,publication_no,pdf_page_offset').abortSignal(readSignal()),
      c.from('hmi_guides').select('*').eq('published', true).in('status', VISIBLE).order('sort').abortSignal(readSignal()),
    ]);
    if (rows.error) throw new NetError(rows.error.message);
    if (docs.error) throw new NetError(docs.error.message);
    if (guides.error) throw new NetError(guides.error.message);
    const r = rows.data as HmiRow[]; const d = docs.data as SourceDocRow[]; const g = guides.data as HmiGuideRow[];
    const books = splitBooks(r, d, g, gaps);
    writeCache(uid, 'hmi', { savedAt: new Date().toISOString(), rows: r, docs: d, guides: g });
    return { ...books, fromCache: null };
  } catch (e) {
    const c = isNetworkFailure(e) ? readCache<{ savedAt: string; rows: HmiRow[]; docs: SourceDocRow[]; guides?: HmiGuideRow[] }>(uid, 'hmi') : null;
    if (!c) throw e;
    return { ...splitBooks(c.rows, c.docs, c.guides ?? [], gaps), fromCache: c.savedAt };
  }
}


// ── AI assistant pilot (Meni, 8.12.2026) ─────────────────────────────────────
export type AskError = 'offline' | 'slow' | 'quota' | 'access' | 'busy' | 'failed';
/** Sends the question to the server function "ask". The AI key stays on the server. */
export async function askAssistant(topic: AskMode, question: string, images?: AskImage[]): Promise<AskAnswer> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new NetError('offline');
  const { data, error } = await db().functions.invoke('ask', { body: images?.length ? { topic, question, images } : { topic, question }, signal: AbortSignal.timeout(topic === 'web' || images?.length ? 145_000 : 130_000) } as never);
  if (!error) return data as AskAnswer;
  // A failed fetch keeps its real reason in `context` ("Failed to send a request" says nothing).
  const ctx = (error as { context?: unknown }).context;
  const status = (ctx as { status?: number } | undefined)?.status;
  const cause = ctx instanceof Error || ctx instanceof DOMException ? `${ctx.name} ${ctx.message}` : '';
  const kind: AskError = status === 429 ? 'quota' : status === 401 || status === 403 ? 'access' : status === 503 || status === 502 ? 'busy' : /timeout|timed out|abort/i.test(cause) ? 'slow' : isNetworkFailure(error) || isNetworkFailure(cause) ? 'offline' : 'failed';
  throw new NetError(kind);
}

/** Field cases, written by a publisher (the owner) on the phone; members only read (RLS). Meni, 10.12.2026. */
export interface NewFieldCase {
  id: string; codes: string[]; unit_label: string; case_date: string; author: string; title_he: string; seen_he: string;
  book_he: string; outside_he: string; checks_he: string; traps_he: string; symptoms: string[];
}
async function must<T>(p: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new NetError(error.message);
  return data;
}
export type CaseText = Partial<Omit<NewFieldCase, 'id' | 'case_date' | 'author'>>;
/** No row back = the server did not change anything (not allowed, or no such case), so it is reported as not saved. */
async function patchCase(id: string, c: CaseText & { outcome_he?: string; resolution_he?: string; status?: 'open' | 'closed' }): Promise<void> {
  const rows = await must(db().from('field_cases').update({ ...c, updated_at: new Date().toISOString() }).eq('id', id).select('id'));
  if (!rows?.length) throw new NetError('not saved');
}
export const fieldCases = {
  /** 23505 = this case is already on the server (the answer to an earlier press was lost). The text may have changed since, so it is written over. */
  add: async (c: NewFieldCase): Promise<void> => {
    const { error } = await db().from('field_cases').insert({ ...c, status: 'open', published: true, sort: Date.now() % 1_000_000_000 });
    if (error?.code === '23505') { const { id, case_date: _d, author: _a, ...text } = c; await patchCase(id, text); return; }
    if (error) throw new NetError(error.message);
  },
  /** Only the fields that were changed, so an edit never brings back old text of the others. */
  update: (id: string, c: CaseText) => patchCase(id, c),
  close: (id: string, outcome: string, resolution: string) => patchCase(id, { outcome_he: outcome, resolution_he: resolution, status: 'closed' }),
  reopen: (id: string) => patchCase(id, { status: 'open' }),
  /** The same check logged twice (the first answer was lost and the button was pressed again) is kept once. */
  addCheck: async (caseId: string, doneOn: string, by: string, check: string, result: string, siteAction: boolean): Promise<void> => {
    const row = { case_id: caseId, done_on: doneOn, done_by: by, check_he: check, result_he: result, site_action: siteAction };
    const same = await must(db().from('field_case_checks').select('id').match(row).limit(1));
    if (!same?.length) await must(db().from('field_case_checks').insert(row));
  },
};

/** History files from the boiler panel's USB stick (S2 §3.6). Owner only: the server checks it (RLS). */
export interface PanelFileRow { id: string; kind: PanelKind; file_name: string; sha256: string; raw_bytes: number; row_count: number; date_from: string | null; date_to: string | null; created_at: string }
export type NewPanelFile = Omit<PanelFileRow, 'id' | 'created_at'> & { content_gz_b64: string };
export interface PanelFilesApi {
  list: () => Promise<PanelFileRow[]>;
  /** 'exists' = the same file is already stored for this unit. */
  add: (f: NewPanelFile) => Promise<'saved' | 'exists'>;
  content: (id: string) => Promise<string>;
  remove: (id: string) => Promise<void>;
}
/** A history file can be a few MB on a weak signal: longer than the 15 s of the other calls. */
const fileSignal = () => AbortSignal.timeout(120_000);
export function panelFiles(siteId: string, unitId: string): PanelFilesApi {
  return {
    list: async () => {
      const page = 1000; const all: PanelFileRow[] = [];
      for (;;) {
        const { data, error } = await db().from('panel_files').select('id,kind,file_name,sha256,raw_bytes,row_count,date_from,date_to,created_at')
          .eq('unit_id', unitId).order('created_at', { ascending: false }).order('id').range(all.length, all.length + page - 1);
        if (error) throw new NetError(error.message);
        all.push(...(data as PanelFileRow[]));
        if (data.length < page) return all;
      }
    },
    add: async (f) => {
      const { error } = await db().from('panel_files').insert({ ...f, site_id: siteId, unit_id: unitId }).abortSignal(fileSignal());
      if (!error) return 'saved';
      if (error.code === '23505') return 'exists';
      throw new NetError(error.message);
    },
    content: async (id) => {
      const { data, error } = await db().from('panel_files').select('content_gz_b64').eq('id', id).abortSignal(fileSignal()).single();
      if (error) throw new NetError(error.message);
      return (data as { content_gz_b64: string }).content_gz_b64;
    },
    remove: async (id) => {
      const { data, error } = await db().from('panel_files').delete().eq('id', id).select('id');
      if (error) throw new NetError(error.message);
      if (!data.length) throw new NetError('not deleted');
    },
  };
}
