// All network calls. Each throws a typed error so the screens can show a clear Hebrew message.
import type { CatalogSnapshot, Decision, UserInput } from '../engine/types';
import type { HmiCatalog } from '../hmi/types';
import hmiGaps from '../hmi/gaps.json';
import rwfGaps from '../hmi/gaps-rwf.json';
import mmtGaps from '../hmi/gaps-mmt.json';
import { supabase } from './client';
import { rowsToCatalog, rowsToGuides, rowsToHmi, type HmiGuideRow, type HmiRow, type FaultCodeRow, type SourceDocRow, type UnitRow } from './mappers';

export class NetError extends Error {}
const db = () => { if (!supabase) throw new NetError('demo'); return supabase; };
const online = () => { if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new NetError('offline'); };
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
 *  The password is checked by Supabase Auth on the server; it is never in this code. Meni changes it in the dashboard. */
export const SHARED_LOGIN_EMAIL = 'field.technician@example.com';
export const signInShared = (password: string) => signInPassword(SHARED_LOGIN_EMAIL, password);

/** Sign-in with e-mail and password (admin entry). Accounts are created by the site owner in Supabase; there is no sign-up in the app. */
export async function signInPassword(email: string, password: string): Promise<void> {
  const { error } = await db().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  if (error) throw new NetError(error.message);
}

export async function signOut(): Promise<void> { clearCaches(); await db().auth.signOut(); }

/** Claims e-mail invitations, then returns the units the user may see (RLS decides). */
export async function loadUnits(uid: string): Promise<{ units: UnitRow[]; fromCache: string | null }> {
  try {
    online();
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

export interface CachedCatalog { savedAt: string; rows: FaultCodeRow[]; docs: SourceDocRow[] }

export async function loadCatalog(uid: string): Promise<{ catalog: CatalogSnapshot; fromCache: string | null }> {
  try {
    online();
    const c = db();
    const [codes, docs] = await Promise.all([
      c.from('fault_codes').select('*').eq('published', true).in('status', VISIBLE).order('canonical_code').abortSignal(readSignal()),
      c.from('source_documents').select('id,title,publication_no,pdf_page_offset').abortSignal(readSignal()),
    ]);
    if (codes.error) throw new NetError(codes.error.message);
    if (docs.error) throw new NetError(docs.error.message);
    const rows = codes.data as FaultCodeRow[]; const d = docs.data as SourceDocRow[];
    const catalog = rowsToCatalog(rows, d);
    writeCache(uid, 'catalog', { savedAt: new Date().toISOString(), rows, docs: d } satisfies CachedCatalog);
    return { catalog, fromCache: null };
  } catch (e) {
    const cached = isNetworkFailure(e) ? readCache<CachedCatalog>(uid, 'catalog') : null;
    if (!cached) throw e;
    return { catalog: rowsToCatalog(cached.rows, cached.docs), fromCache: cached.savedAt };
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
function splitBooks(r: HmiRow[], d: SourceDocRow[], g: HmiGuideRow[], gaps: string[]): { hmi: HmiCatalog; rwf: HmiCatalog; mmt: HmiCatalog } {
  const of = (doc: string, gp: string[]) => ({ ...rowsToHmi(r.filter((x) => x.source_document_id === doc), d, gp), guides: rowsToGuides(g.filter((x) => x.source_document_id === doc), d) });
  return { hmi: of('S2', gaps), rwf: of('S4', rwfGaps as string[]), mmt: of('S5', mmtGaps as string[]) };
}

export async function loadHmi(uid: string): Promise<{ hmi: HmiCatalog; rwf: HmiCatalog; mmt: HmiCatalog; fromCache: string | null }> {
  const gaps = hmiGaps as string[];
  try {
    online();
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

