// Live mode: sign-in → site membership → unit → catalog from Supabase → the same screens as the prototype.
import { useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import App, { type AppEnv } from './App';
import { supabase } from './data/client';
import { askAssistant, claimDevice, isAppOwner, loadCatalog, loadEvents, loadHmi, loadUnits, saveEvent, sessionEnded, signOut, type DeviceState } from './data/api';
import { AdminFieldCases } from './screens/AdminFieldCases';
import { AdminCustomers } from './screens/AdminCustomers';
import { loadHmiImages } from './hmi/images';
import { unitToProfile, type UnitRow } from './data/mappers';
import type { CatalogSnapshot } from './engine';
import type { HmiCatalog } from './hmi/types';
import { Login } from './screens/Login';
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

export default function Live() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [device, setDevice] = useState<{ uid: string; s: DeviceState } | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  // Customer device lock: checked by the server on every entry before the app opens.
  const uid = session?.user.id;
  useEffect(() => {
    setDevice(null);
    if (!uid) return;
    let alive = true;
    claimDevice().then((s) => {
      if (!alive) return;
      if (s === 'other_device' || s === 'blocked') {
        setNotice(s === 'blocked' ? 'הגישה של שם המשתמש הזה נחסמה. לפרטים פנה למני מנשס.' : 'שם המשתמש הזה כבר פעיל בטלפון אחר. כל שם משתמש עובד בטלפון אחד. כדי לעבור לטלפון הזה, בקש ממני מנשס לשחרר את המכשיר. שים לב: באייפון, הדפדפן Safari והאפליקציה שהותקנה במסך הבית נחשבים שני מכשירים, וכך גם אחרי ניקוי נתוני הדפדפן.');
        void signOut();
      } else { setNotice(''); setDevice({ uid, s }); }
    });
    return () => { alive = false; };
  }, [uid]);

  if (session === undefined) return <Shell title="טוען…"><Card><p className="text-mute">בודק כניסה…</p></Card></Shell>;
  if (!session) return <Login notice={notice} />;
  if (!device || device.uid !== session.user.id) return <Shell title="בודק מכשיר…"><Card><p className="text-mute">בודק שהכניסה מהטלפון הזה מורשית…</p></Card></Shell>;
  // key = user id: a new sign-in starts with empty state, so nothing of the previous user (unit, lists) is ever shown.
  return <SignedIn key={session.user.id} session={session} onEnded={(why) => setNotice(why)} />;
}

const cachedAt = (iso: string) => new Date(iso).toLocaleString('he-IL');

function SignedIn({ session, onEnded }: { session: Session; onEnded: (why: string) => void }) {
  const uid = session.user.id;
  const [units, setUnits] = useState<Load<{ list: UnitRow[]; fromCache: string | null }>>({ s: 'loading' });
  const [unit, setUnit] = useState<UnitRow | null>(null);
  const [cat, setCat] = useState<Load<{ catalog: CatalogSnapshot; fromCache: string | null }>>({ s: 'loading' });
  const [retry, setRetry] = useState(0);
  // HMI failing to load must not block the burner module: an empty HMI catalog shows its own empty state.
  const [hmi, setHmi] = useState<{ hmi: HmiCatalog; rwf: HmiCatalog; mmt: HmiCatalog; fromCache: string | null }>({ hmi: { contentVersion: '', items: [], gaps: [] }, rwf: { contentVersion: '', items: [], gaps: [] }, mmt: { contentVersion: '', items: [], gaps: [] }, fromCache: null });

  useEffect(() => {
    let alive = true;   // answers from an older run (before a retry) are ignored
    setUnits({ s: 'loading' }); setCat({ s: 'loading' }); setUnit(null);
    loadUnits(uid).then(({ units: list, fromCache }) => { if (!alive) return; setUnits({ s: 'ok', v: { list, fromCache } }); if (list.length === 1) setUnit(list[0]!); })
      .catch(() => { if (alive) setUnits({ s: 'error', msg: 'לא ניתן לטעון את רשימת היחידות.' }); });
    loadHmi(uid).then((v) => { if (alive) setHmi(v); })
      .catch(() => { if (alive) { const err = { contentVersion: '', items: [], gaps: ['לא ניתן לטעון את התוכן מהשרת. בדוק חיבור ונסה שוב.'] }; setHmi({ hmi: err, rwf: err, mmt: err, fromCache: null }); } });
    loadCatalog(uid).then((v) => { if (alive) setCat({ s: 'ok', v }); })
      .catch(() => { if (alive) setCat({ s: 'error', msg: 'לא ניתן לטעון את רשימת הקודים, ואין עותק שמור במכשיר.' }); });
    return () => { alive = false; };
  }, [uid, retry]);

  const out = () => { setUnit(null); void signOut(); };
  // After the owner saves a field case: read the codes again without resetting the unit or the screens.
  const reloadCatalog = () => { loadCatalog(uid).then((v) => setCat({ s: 'ok', v })).catch(() => { /* the old copy stays on screen */ }); };
  const [owner, setOwner] = useState(false);
  useEffect(() => { isAppOwner().then(setOwner).catch(() => setOwner(false)); }, [uid]);
  // A password change by the owner ends the shared account's sessions: check on start, every 5 minutes and when the app comes back to the screen.
  useEffect(() => {
    const check = () => { sessionEnded().then((ended) => { if (ended) { onEnded('הכניסה נסגרה: הסיסמה הוחלפה, הגישה נחסמה או שהמכשיר שוחרר. היכנס שוב עם הפרטים שקיבלת.'); out(); } }).catch(() => undefined); };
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
      live: true, catalog, hmi: hmi.hmi, rwf: hmi.rwf, mmt: hmi.mmt, unitTag: unit.tag, siteName: unit.sites?.name, sitePhone: unit.sites?.phone ?? undefined, onSignOut: out, loadHmiImages, ask: askAssistant, admin: owner ? <div className="space-y-4"><AdminCustomers /><AdminFieldCases catalog={catalog} onChanged={reloadCatalog} /></div> : undefined,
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
