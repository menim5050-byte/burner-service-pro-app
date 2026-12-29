// Live mode: sign-in → site membership → unit → catalog from Supabase → the same screens as the prototype.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import App, { type AppEnv } from './App';
import { openedFromRecovery, openedWithLinkError, supabase } from './data/client';
import { askAssistant, claimDevice, clearCaches, isLeavingHere, signInId, isAppOwner, panelFiles, loadCatalog, loadEvents, loadHmi, loadUnits, clearLinkFromUrl, clearTrialOver, isTrialEmail, markTrialOver, myTrialEnd, readLinkFromUrl, savedTrialEnd, saveEvent, savedSession, saveTrialEnd, sessionEnded, signInCustomer, signOutHere, trialGate, trialOverMarked, type DeviceState, type TrialOver, type TrialEndLookup } from './data/api';
import { AdminFieldCases } from './screens/AdminFieldCases';
import { AdminCustomers } from './screens/AdminCustomers';
import { loadHmiImages } from './hmi/images';
import { unitToProfile, type UnitRow } from './data/mappers';
import type { CatalogSnapshot } from './engine';
import type { HmiCatalog } from './hmi/types';
import { Login } from './screens/Login';
import { MasterGate } from './screens/MasterGate';
import { NewOwnerPassword } from './screens/OwnerPassword';
import { TrialEnded } from './screens/TrialEnded';
import { Btn, Card, Choice } from './ui/parts';

type Load<T> = { s: 'loading' } | { s: 'error'; msg: string } | { s: 'ok'; v: T };

function Shell({ title, children, onSignOut }: { title: string; children: React.ReactNode; onSignOut?: () => void }) {
  return (
    <div className="enter min-h-dvh max-w-[520px] mx-auto px-4 pt-10 space-y-4">
      <div className="text-sm text-mute">Burner Service Pro</div>
      <h1 className="text-2xl font-extrabold">{title}</h1>
      {children}
      {onSignOut && <Btn kind="ghost" className="w-full" onClick={onSignOut}>יציאה מהחשבון</Btn>}
    </div>
  );
}

const TRIAL_UNKNOWN = 'לא הצלחנו לבדוק מול השרת כמה זמן נשאר לניסיון, ולכן הוא לא נפתח. בדוק את החיבור לאינטרנט ופתח את קישור הניסיון שוב.';
const LINK_EXPIRED = 'הקישור מהמייל לא תקף או שכבר השתמשו בו. במסך "כניסת מנהל" הקלד את המייל ולחץ "שכחתי סיסמה" כדי לקבל קישור חדש.';
const TRIAL_OVER = 'זמן הניסיון הסתיים. תודה שניסית את העוזר לבקר מבער. לגישה מלאה פנה למני מנשס, 0528280234.';

/** Trial countdown (Meni, 14.12.2026). The server closes the data at the same moment; this strip only shows it and signs out. */
function TrialBar({ end, onEnd }: { end: Date; onEnd: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, []);
  const left = Math.max(0, end.getTime() - now);
  useEffect(() => { if (left === 0) onEnd(); }, [left === 0]);   // eslint-disable-line react-hooks/exhaustive-deps
  const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);
  return (
    <div role="timer" className="sticky top-0 z-50 bg-steam/20 text-steam text-sm text-center py-1.5 px-3 border-b border-steam/40 font-bold">
      גרסת ניסיון · נשארו <bdi dir="ltr">{String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}</bdi> דקות
    </div>
  );
}

const CLOSED_REMOTELY = 'הכניסה בטלפון הזה נסגרה. זה קורה אחרי החלפת סיסמה, חסימה, שחרור מכשיר או יציאה בחלון אחר. היכנס שוב עם הסיסמה העדכנית.';

export default function Live() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [device, setDevice] = useState<{ uid: string; s: DeviceState; trialEnd: Date | null } | null>(null);
  const [notice, setNotice] = useState(openedWithLinkError ? LINK_EXPIRED : '');
  // Opened from the owner's "forgot password" e-mail: ask for a new password before the app opens (Meni 18.12).
  const [recovery, setRecovery] = useState(openedFromRecovery);
  // The "new password" screen is only for the app owner (code-doctor 18.12): checked by the server before it shows.
  const [recoveryOwner, setRecoveryOwner] = useState(false);
  // A closed trial stays closed on screen even if the sign-out cannot reach the server (no internet): code-doctor review 18.12.
  const [closed, setClosed] = useState('');
  const closedUid = useRef<string | null>(null);
  const closeTrial = (why: string) => {
    closedUid.current = session?.user.id ?? null; setClosed(why); setDevice(null);
    if (why === TRIAL_OVER) { markTrialOver(); setTrialOver('over'); }
    void signOutHere();
  };
  /** Signs out also with no signal: the screen returns to the sign-in even if the server was not reached. */
  const leave = async () => {
    const old = signInId(session?.access_token);
    await signOutHere();
    setSession((cur) => (cur && old && signInId(cur.access_token) !== old ? cur : null));   // a new sign-in made meanwhile stays
  };
  // A trial link (#trial=...) or a personal link (#join=...) signs in by itself, after closing any other account on this phone.
  const [linkEntry, setLinkEntry] = useState(() => readLinkFromUrl());
  // After a trial ends, the "about" window stays on this phone, also after a reload (Meni 18.12). A new trial link starts fresh.
  const [trialOver, setTrialOver] = useState<TrialOver>(() => (linkEntry ? '' : trialOverMarked()));

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    const { data } = supabase.auth.onAuthStateChange((e, s) => { if (!alive) return; if (e === 'PASSWORD_RECOVERY') setRecovery(true);
      // Closed by the server, not on this phone: say why and remove the copy kept for work with no signal (29.12.2026).
      if (e === 'SIGNED_OUT' && !isLeavingHere()) { clearCaches(); setNotice(CLOSED_REMOTELY); }
      if (e === 'SIGNED_IN' && s?.user.id !== closedUid.current) { closedUid.current = null; setClosed(''); } setSession(s ?? (e === 'INITIAL_SESSION' ? savedSession() : null)); });
    if (linkEntry) { clearLinkFromUrl(); clearTrialOver(); }   // the user name and password are in state now; keep them out of the address bar
    (async () => {
      if (linkEntry) {
        const { data: cur } = await supabase.auth.getSession();
        if (cur.session && cur.session.user.email !== `${linkEntry.username}@customers.example.com`) await signOutHere();
        try { await signInCustomer(linkEntry.username, linkEntry.password); setNotice(''); }
        catch (e) {
          const invalid = /invalid/i.test(String(e));
          if (invalid && linkEntry.kind === 'trial') { markTrialOver('invalid'); if (alive) setTrialOver('invalid'); }
          else if (invalid) setNotice('הקישור כבר לא פעיל. בקש ממני מנשס קישור חדש: 0528280234.');
          else setNotice('לא הצלחנו לפתוח את הקישור. בדוק את החיבור לאינטרנט ופתח את הקישור שוב.');
        }
        if (alive) setLinkEntry(null);
      }
      const read = supabase.auth.getSession();
      // Renewing an old sign-in with no signal takes the client up to 45 s: after 3 s open the copy on the phone meanwhile.
      const saved = savedSession();
      if (saved && await Promise.race([read.then(() => false), new Promise<boolean>((r) => { setTimeout(() => r(true), 3_000); })]) && alive) setSession(saved);
      const { data: d } = await read;
      // No signal to renew an old sign-in: open the copy on the phone instead of the sign-in screen (29.12.2026).
      if (alive) setSession(d.session ?? savedSession());
    })();
    return () => { alive = false; data.subscription.unsubscribe(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A reset link that did not sign anyone in (expired, used twice): drop the "new password" step and say why.
  useEffect(() => { if (recovery && session === null) { setRecovery(false); setNotice(LINK_EXPIRED); } }, [recovery, session]);
  useEffect(() => {
    if (!recovery || !session) return;
    let alive = true;
    isAppOwner().then((o) => { if (!alive) return; if (o) setRecoveryOwner(true); else setRecovery(false); }).catch(() => { if (alive) setRecovery(false); });
    return () => { alive = false; };
  }, [recovery, session?.user.id]);   // eslint-disable-line react-hooks/exhaustive-deps
  // An expired link leaves its error in the address bar; remove it so a reload does not show the notice again.
  useEffect(() => { if (openedWithLinkError) window.history.replaceState(null, '', window.location.pathname + window.location.search); }, []);

  // A real account seen on this phone ends the trial-ended screen here, so a later sign-out shows the normal sign-in (code-doctor 18.12).
  useEffect(() => { if (session && !isTrialEmail(session.user.email) && trialOver) { clearTrialOver(); setTrialOver(''); } }, [session, trialOver]);

  // Customer device lock: checked by the server on every entry before the app opens.
  const uid = session?.user.id;
  const email = session?.user.email;
  useEffect(() => {
    setDevice(null);
    if (!uid) return;
    let alive = true;
    (async () => {
      const s = await claimDevice();
      if (!alive) return;
      if (s === 'other_device' || s === 'blocked') {
        setNotice(s === 'blocked' ? 'הגישה של שם המשתמש הזה נחסמה. לפרטים פנה למני מנשס.' : 'שם המשתמש הזה כבר פעיל בטלפון אחר. כל שם משתמש עובד בטלפון אחד. כדי לעבור לטלפון הזה, בקש ממני מנשס לשחרר את המכשיר. שים לב: באייפון, הדפדפן Safari והאפליקציה שהותקנה במסך הבית נחשבים שני מכשירים, וכך גם אחרי ניקוי נתוני הדפדפן.');
        void leave();
        return;
      }
      // A new phone of a regular customer waits for Meni's super password (server answer 'needs_master'): nothing is bound yet.
      if (s === 'needs_master') { setNotice(''); setDevice({ uid, s, trialEnd: null }); return; }
      // A trial: the end time comes from the server (asked twice); if it does not answer, the copy kept on this phone decides.
      // A trial account with no known end never opens: fail closed (Codex review 14.12).
      let lookup: TrialEndLookup | null = null;
      if (s === 'ok') {
        lookup = await myTrialEnd();
        if (!lookup.ok) { await new Promise((r) => window.setTimeout(r, 1500)); if (!alive) return; lookup = await myTrialEnd(); }
        if (lookup.ok && lookup.end) saveTrialEnd(uid, lookup.end);
      }
      if (!alive) return;
      const gate = trialGate(s, lookup, savedTrialEnd(uid), isTrialEmail(email), Date.now());
      if (gate.kind === 'over') { closeTrial(TRIAL_OVER); return; }
      if (gate.kind === 'unknown') { closeTrial(TRIAL_UNKNOWN); return; }
      setNotice(''); setDevice({ uid, s, trialEnd: gate.end });
    })();
    return () => { alive = false; };
  }, [uid]);

  if (linkEntry) return <Shell title={linkEntry.kind === 'trial' ? 'פותח גרסת ניסיון…' : 'פותח את האפליקציה…'}><Card><p className="text-mute">מכין לך את העוזר לבקר מבער…</p></Card></Shell>;
  // Only over no session (once known) or a trial account: a real account signed in on this phone is never covered by it.
  if (trialOver && (session === null || (session && isTrialEmail(session.user.email)))) {
    return <TrialEnded invalidLink={trialOver === 'invalid'} onLogin={() => { clearTrialOver(); setTrialOver(''); }} />;
  }
  // A sign-in the person makes on this screen may reopen the same account (it is checked again from the start): Codex review 18.12.
  if (closed) return <Login notice={closed} onSubmit={() => { closedUid.current = null; }} />;
  if (session === undefined) return <Shell title="טוען…"><Card><p className="text-mute">בודק כניסה…</p></Card></Shell>;
  if (!session) return <Login notice={notice} />;
  if (recovery && !recoveryOwner) return <Shell title="בודק…"><Card><p className="text-mute">בודק את הקישור מהמייל…</p></Card></Shell>;
  if (recovery) return <NewOwnerPassword onDone={() => { setRecovery(false); setRecoveryOwner(false); }} onSignOut={() => { setRecovery(false); setRecoveryOwner(false); void signOutHere(); }} />;
  if (!device || device.uid !== session.user.id) return <Shell title="בודק מכשיר…"><Card><p className="text-mute">בודק שהכניסה מהטלפון הזה מורשית…</p></Card></Shell>;
  if (device.s === 'needs_master') {
    return <MasterGate onSignOut={() => void leave()} onDone={(a) => {
      if (a === 'ok') { setDevice({ uid: device.uid, s: 'ok', trialEnd: null }); return; }
      setNotice(a === 'blocked' ? 'הגישה של שם המשתמש הזה נחסמה. לפרטים פנה למני מנשס.' : 'שם המשתמש הזה כבר פעיל בטלפון אחר. כדי לעבור לטלפון הזה, בקש ממני מנשס לשחרר את המכשיר.');
      void leave();
    }} />;
  }
  // key = user id: a new sign-in starts with empty state, so nothing of the previous user (unit, lists) is ever shown.
  const app = <SignedIn key={session.user.id} session={session} onEnded={(why) => setNotice(why)} onLeave={() => void leave()} />;
  return device.trialEnd ? <>{<TrialBar end={device.trialEnd} onEnd={() => closeTrial(TRIAL_OVER)} />}{app}</> : app;
}

const cachedAt = (iso: string) => new Date(iso).toLocaleString('he-IL');

function SignedIn({ session, onEnded, onLeave }: { session: Session; onEnded: (why: string) => void; onLeave: () => void }) {
  const uid = session.user.id;
  const [units, setUnits] = useState<Load<{ list: UnitRow[]; fromCache: string | null }>>({ s: 'loading' });
  const [unit, setUnit] = useState<UnitRow | null>(null);
  const [cat, setCat] = useState<Load<{ catalog: CatalogSnapshot; fromCache: string | null }>>({ s: 'loading' });
  const [retry, setRetry] = useState(0);
  // HMI failing to load must not block the burner module: an empty HMI catalog shows its own empty state.
  const [hmi, setHmi] = useState<{ hmi: HmiCatalog; rwf: HmiCatalog; mmt: HmiCatalog; lam: HmiCatalog; fromCache: string | null }>({ lam: { contentVersion: '', items: [], gaps: [] }, hmi: { contentVersion: '', items: [], gaps: [] }, rwf: { contentVersion: '', items: [], gaps: [] }, mmt: { contentVersion: '', items: [], gaps: [] }, fromCache: null });

  useEffect(() => {
    let alive = true;   // answers from an older run (before a retry) are ignored
    setUnits({ s: 'loading' }); setCat({ s: 'loading' }); setUnit(null);
    loadUnits(uid).then(({ units: list, fromCache }) => { if (!alive) return; setUnits({ s: 'ok', v: { list, fromCache } }); if (list.length === 1) setUnit(list[0]!); })
      .catch(() => { if (alive) setUnits({ s: 'error', msg: 'לא ניתן לטעון את רשימת היחידות.' }); });
    loadHmi(uid).then((v) => { if (alive) setHmi(v); })
      .catch(() => { if (alive) { const err = { contentVersion: '', items: [], gaps: ['לא ניתן לטעון את התוכן מהשרת. בדוק חיבור ונסה שוב.'] }; setHmi({ hmi: err, rwf: err, mmt: err, lam: err, fromCache: null }); } });
    loadCatalog(uid).then((v) => { if (alive) setCat({ s: 'ok', v }); })
      .catch(() => { if (alive) setCat({ s: 'error', msg: 'לא ניתן לטעון את רשימת הקודים, ואין עותק שמור במכשיר.' }); });
    return () => { alive = false; };
  }, [uid, retry]);

  const out = () => { setUnit(null); onLeave(); };
  // After the owner saves a field case: read the codes again without resetting the unit or the screens.
  // true = the cases on screen are the server's; false = the old copy stays on screen.
  const reloadCatalog = () => loadCatalog(uid).then((v) => { setCat({ s: 'ok', v }); return v.casesFresh; }).catch(() => false);
  const [owner, setOwner] = useState(false);
  useEffect(() => { isAppOwner().then(setOwner).catch(() => setOwner(false)); }, [uid]);
  // A password change by the owner ends the shared account's sessions: check on start, every 5 minutes and when the app comes back to the screen.
  useEffect(() => {
    const check = () => { sessionEnded().then((ended) => { if (ended) { onEnded(CLOSED_REMOTELY); out(); } }).catch(() => undefined); };
    check();
    const t = window.setInterval(check, 5 * 60 * 1000);
    const vis = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', vis);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const env: AppEnv | null = useMemo(() => {
    if (!unit || cat.s !== 'ok') return null;
    const { catalog, fromCache } = cat.v;
    return {
      live: true, catalog, hmi: hmi.hmi, rwf: hmi.rwf, mmt: hmi.mmt, lam: hmi.lam, unitTag: unit.tag, siteName: unit.sites?.name, sitePhone: unit.sites?.phone ?? undefined, onSignOut: out, loadHmiImages, ask: askAssistant, onCasesChanged: owner ? reloadCatalog : undefined, panelFiles: owner ? panelFiles(unit.site_id, unit.id) : undefined, admin: owner ? <div className="space-y-4"><AdminCustomers /><AdminFieldCases catalog={catalog} onChanged={reloadCatalog} /></div> : undefined,
      makeProfile: (variant) => unitToProfile(unit, variant),
      saveEvent: (clientRequestId, input, decision) => saveEvent({ clientRequestId, siteId: unit.site_id, unitId: unit.id, input, decision }),
      loadLog: async () => (await loadEvents(unit.id)).map((e) => ({
        id: e.id, at: new Date(e.created_at).toLocaleString('he-IL'),
        decision: { rawInput: e.raw_input, state: e.decision_state, summary: e.summary },
      })),
      banner: (fromCache || hmi.fromCache || (units.s === 'ok' && units.v.fromCache)) ? (
        <div className="bg-steam/15 text-steam text-sm text-center py-1.5 px-3 border-b border-steam/30">
          אין חיבור לשרת · מוצג עותק שנשמר במכשיר{fromCache ? <> (קודים: {cachedAt(fromCache)})</> : null}{hmi.fromCache ? <> (HMI: {cachedAt(hmi.fromCache)})</> : null} · שמירה ביומן תיכשל עד שהחיבור יחזור
        </div>
      ) : undefined,
    };
  }, [unit, cat, hmi, units, owner]);

  const errBox = (msg: string) => (
    <Shell title="משהו לא נטען" onSignOut={out}>
      <Card className="space-y-3"><p className="text-red-300">{msg}</p><p className="text-sm text-mute">בדוק חיבור לאינטרנט ונסה שוב.</p>
        <Btn className="w-full" onClick={() => setRetry((r) => r + 1)}>נסה שוב</Btn></Card>
    </Shell>
  );
  if (units.s === 'loading' || (cat.s === 'loading' && !unit)) return <Shell title="טוען נתוני אתר…"><Card><div className="h-5 w-2/3 rounded bg-card2 animate-pulse" /><div className="h-5 w-1/2 rounded bg-card2 animate-pulse mt-3" /></Card></Shell>;
  if (units.s === 'error') return errBox(units.msg);
  if (units.v.list.length === 0) {
    return (
      <Shell title="אין עדיין הרשאה לאתר" onSignOut={out}>
        <Card className="space-y-2">
          <p>נכנסת בהצלחה, אבל החשבון עדיין לא שויך לאף אתר.</p>
          <p className="text-sm text-mute">החשבון <bdi dir="ltr">{session.user.email}</bdi> עדיין לא שויך לאתר. פנה למנהל האתר, ואז לחץ "בדוק שוב".</p>
          <Btn className="w-full" onClick={() => setRetry((r) => r + 1)}>בדוק שוב</Btn>
        </Card>
      </Shell>
    );
  }
  if (!unit) {
    return (
      <Shell title="בחר יחידה" onSignOut={out}>
        {units.v.fromCache && <p className="text-sm text-steam">אין חיבור לשרת · רשימה שנשמרה במכשיר ב־{cachedAt(units.v.fromCache)}</p>}
        <div className="space-y-2">{units.v.list.map((u) => <Choice key={u.id} label={<bdi>{u.tag}</bdi>} sub={[u.manufacturer, u.family].filter(Boolean).join(' · ')} onClick={() => setUnit(u)} />)}</div>
      </Shell>
    );
  }
  if (cat.s === 'loading') return <Shell title="טוען רשימת קודים…"><Card><div className="h-5 w-2/3 rounded bg-card2 animate-pulse" /></Card></Shell>;
  if (cat.s === 'error') return errBox(cat.msg);
  if (cat.v.catalog.records.length === 0) {
    return <Shell title="אין קודים מאושרים" onSignOut={out}><Card><p>אין עדיין קודים מפורסמים ליחידה הזו. פנה למנהל התוכן.</p></Card></Shell>;
  }
  return env && <App env={env} />;
}
