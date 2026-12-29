// Owner only (Meni, 8.12.2026): customers and their passwords. Every action is checked again by the server (app_owners).
import { useCallback, useEffect, useRef, useState } from 'react';
import { admin, cleanEmail, emailUsername, joinLink, makeCustomerPassword, makeTrialCredentials, trialLink, type CustomerRow } from '../data/api';
import { Btn, Card, Tag } from '../ui/parts';
import { OwnerPasswordForm } from './OwnerPassword';

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' }) : 'עדיין לא נכנס');
const errHe = (e: unknown) => {
  const m = String(e);
  return /email already used/i.test(m) ? 'המייל הזה כבר ברשימה. ללקוח קיים לחץ "קישור חדש".'
    : /valid email/i.test(m) ? 'המייל לא נראה תקין.'
    : /admin_add_email_customer/i.test(m) ? 'השרת עדיין לא עודכן להוספה לפי מייל.'
    : /already used/i.test(m) ? 'שם המשתמש הזה כבר קיים. בחר שם אחר.'
    : /username/i.test(m) ? 'שם משתמש: 2 עד 30 אותיות באנגלית או ספרות, בלי רווחים.'
    : /6 to 72/i.test(m) ? 'הסיסמה צריכה להיות בין 6 ל־72 תווים (בעברית: עד 36 אותיות).'
    : /8 to 72/i.test(m) ? 'סיסמת העל צריכה להיות בין 8 ל־72 תווים (בעברית: עד 36 אותיות).'
    : /admin_set_master_password|admin_master_status/i.test(m) ? 'השרת עדיין לא עודכן לסיסמת על. הרץ את קובץ השרת מהמחשב.'
    : /admin_add_trial|could not find the function/i.test(m) ? 'השרת עדיין לא עודכן לקישורי ניסיון.'
    : 'הפעולה לא נשמרה. בדוק חיבור ונסה שוב.';
};
const input = 'w-full h-11 rounded-xl bg-card2 border border-line px-3 outline-none focus:border-accent';

export function AdminCustomers() {
  const [list, setList] = useState<CustomerRow[] | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(''); const [email, setEmail] = useState('');
  // The personal link just made (shown once: the password is not kept anywhere in readable form).
  const [invite, setInvite] = useState<{ name: string; email: string; password: string; link: string } | null>(null);
  const [inviteCopied, setInviteCopied] = useState(false);
  // The link opens far from the button that made it, so bring it into view (small screens).
  const inviteBox = useRef<HTMLDivElement>(null);
  useEffect(() => { inviteBox.current?.scrollIntoView({ block: 'center' }); }, [invite]);
  const [pwFor, setPwFor] = useState<string | null>(null); const [newPw, setNewPw] = useState('');
  const [trialName, setTrialName] = useState(''); const [trialMin, setTrialMin] = useState(10);
  const [link, setLink] = useState(''); const [copied, setCopied] = useState(false);
  // Super password (Meni, 18.12.2026): set or changed here, kept by the server only as a hash, never shown again.
  const [master, setMaster] = useState<'unknown' | 'missing' | 'old-server' | string>('unknown');
  const [newMaster, setNewMaster] = useState(''); const [showMaster, setShowMaster] = useState(false);
  const loadMaster = useCallback(() => {
    admin.masterStatus().then((t) => setMaster(t ?? 'missing'))
      .catch((e) => setMaster(/admin_master_status|could not find the function/i.test(String(e)) ? 'old-server' : 'unknown'));
  }, []);
  useEffect(loadMaster, [loadMaster]);
  const saveMaster = async () => {
    const ok = await run(() => admin.setMaster(newMaster), 'סיסמת העל נשמרה. מעכשיו כל טלפון חדש של לקוח יצטרך אותה. טלפונים של לקוחות שכבר עובדים לא מושפעים. הסיסמה המשותפת הישנה (שם משתמש ריק) כבר לא פותחת את האפליקציה.');
    if (ok) { setNewMaster(''); setShowMaster(false); loadMaster(); }
  };

  // Trial link (Meni, 14.12.2026): random user name + password, shown once as a link; the clock starts when the customer opens it.
  const makeTrial = async () => {
    const { username, password } = makeTrialCredentials();
    const who = trialName.trim() || 'ניסיון';
    setLink(''); setCopied(false);
    const ok = await run(() => admin.addTrial(who, username, password, trialMin), `נוצר קישור ניסיון ל${who} (${trialMin} דקות מהכניסה הראשונה). שלח אותו עכשיו: הוא לא יוצג שוב.`);
    if (ok) { setLink(trialLink(username, password)); setTrialName(''); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); } catch { setCopied(false); } };
  const waText = () => `https://wa.me/?text=${encodeURIComponent(`קישור לניסיון של העוזר לבקר מבער (פעיל ${trialMin} דקות מהפתיחה, בטלפון אחד):\n${link}`)}`;

  const load = useCallback(() => { setErr(''); admin.list().then(setList).catch(() => setErr('לא ניתן לטעון את רשימת הלקוחות.')); }, []);
  useEffect(load, [load]);

  const run = async (what: () => Promise<unknown>, done: string) => {
    setBusy(true); setErr(''); setMsg('');
    try { await what(); setMsg(done); load(); return true; } catch (e) { setErr(errHe(e)); return false; } finally { setBusy(false); }
  };
  const mail = cleanEmail(email);
  const addOk = name.trim().length > 0 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail);

  const addByEmail = async () => {
    const password = makeCustomerPassword();
    const who = name.trim();
    setInvite(null); setInviteCopied(false);
    const username = await emailUsername(mail);
    const ok = await run(() => admin.addByEmail(who, mail, password), `${who} נוסף. שלח לו את הקישור עכשיו: הוא לא יוצג שוב.`);
    if (ok) { setInvite({ name: who, email: mail, password, link: joinLink(username, password) }); setName(''); setEmail(''); }
  };
  // A new link replaces the password (the old link stops working) and releases the phone, so it also serves a new phone.
  const newLink = async (c: CustomerRow) => {
    if (!c.email || !window.confirm(`ליצור קישור חדש ל${c.name}? הקישור והסיסמה הקודמים יפסיקו לעבוד, והכניסה תינעל לטלפון שיפתח את החדש.`)) return;
    const password = makeCustomerPassword();
    setInvite(null); setInviteCopied(false);
    const username = await emailUsername(c.email);
    const ok = await run(async () => { await admin.setPassword(c.user_id, password); await admin.releaseDevice(c.user_id); }, `נוצר קישור חדש ל${c.name}. שלח אותו עכשיו.`);
    if (ok) setInvite({ name: c.name, email: c.email, password, link: joinLink(username, password) });
  };
  const inviteText = invite ? `שלום ${invite.name}, זה הקישור האישי שלך לעוזר בקר המבער. הוא עובד בטלפון אחד, אל תעביר אותו הלאה:\n${invite.link}\n\nכניסה ידנית, אם צריך:\nמייל: ${invite.email}\nסיסמה: ${invite.password}` : '';
  const copyInvite = async () => { try { await navigator.clipboard.writeText(inviteText); setInviteCopied(true); } catch { setInviteCopied(false); } };

  return (
    <Card className="space-y-4 border border-accent/40">
      <div>
        <div className="font-bold">ניהול · לקוחות וסיסמאות</div>
        <p className="text-sm text-mute">רק אתה רואה את החלון הזה. לכל לקוח כניסה משלו, והיא ננעלת על הטלפון הראשון שנכנס איתה. באייפון, Safari והאפליקציה במסך הבית נחשבים שני מכשירים: אם לקוח נחסם אחרי התקנה, לחץ "שחרר מכשיר". לקוח שהוסר אפשר להוסיף שוב לפי המייל.</p>
      </div>

      <form className="space-y-2 rounded-xl bg-card2 border border-line p-3" onSubmit={(e) => { e.preventDefault(); if (newMaster.length >= 8 && !busy) void saveMaster(); }}>
        <div className="font-bold">סיסמת על</div>
        <p className="text-sm text-mute">
          {master === 'missing' ? 'עדיין לא נקבעה. כל עוד היא לא נקבעה, טלפון חדש של לקוח נפתח בלי אישור שלך. כשתקבע אותה, הסיסמה המשותפת הישנה (שם משתמש ריק) תפסיק לעבוד.'
            : master === 'old-server' ? 'השרת עדיין לא עודכן לסיסמת על. הרץ את קובץ השרת מהמחשב.'
            : master === 'unknown' ? 'בודק מול השרת…'
            : `פעילה, עודכנה ב־${when(master)}. טלפון חדש של לקוח עם שם משתמש נפתח רק אחרי שמקלידים אותה (לקוחות שנוספו לפי מייל פטורים). רק אתה יודע אותה: היא נשמרת מוצפנת ולא מוצגת שוב.`}
        </p>
        <label className="block text-sm" htmlFor="m-pw">{master === 'missing' ? 'סיסמת על חדשה (לפחות 8 תווים)' : 'החלף לסיסמת על חדשה (לפחות 8 תווים)'}</label>
        <div className="relative">
          <input id="m-pw" type={showMaster ? 'text' : 'password'} dir="ltr" autoComplete="new-password" value={newMaster} onChange={(e) => setNewMaster(e.target.value)} className={`${input} pl-20 text-left`} />
          <button type="button" onClick={() => setShowMaster((v) => !v)} className="absolute left-2 top-1/2 -translate-y-1/2 text-sm text-accent px-2 py-1">{showMaster ? 'הסתר' : 'הצג'}</button>
        </div>
        <Btn type="submit" className="w-full" disabled={busy || newMaster.length < 8 || master === 'old-server'}>שמור סיסמת על</Btn>
      </form>

      <OwnerPasswordBox />

      {list === null && !err && <div className="h-5 w-2/3 rounded bg-card2 animate-pulse" />}
      {list && list.length === 0 && <p className="text-sm text-mute">אין עדיין לקוחות.</p>}
      <ul className="space-y-3">
        {list?.map((c) => (
          <li key={c.user_id} className="rounded-xl bg-card2 border border-line p-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-bold">{c.name}</div>
                <div className="text-sm text-mute break-all">{c.email ? <>מייל: <bdi dir="ltr">{c.email}</bdi></> : <>שם משתמש: {c.username ? <bdi dir="ltr">{c.username}</bdi> : 'ריק (סיסמה משותפת)'}</>}</div>
              </div>
              {c.blocked ? <Tag tone="warn">חסום</Tag>
                : c.trial_minutes ? (c.trial_ends_at && new Date(c.trial_ends_at).getTime() <= Date.now() ? <Tag tone="warn">ניסיון הסתיים</Tag> : <Tag tone="ok">ניסיון · {c.trial_minutes} דק׳</Tag>)
                : <Tag tone="ok">פעיל</Tag>}
            </div>
            <div className="text-sm text-mute">כניסה אחרונה: {when(c.last_sign_in_at)}</div>
            {c.trial_minutes ? <div className="text-sm text-mute">{c.trial_ends_at ? <>הניסיון {new Date(c.trial_ends_at).getTime() <= Date.now() ? 'הסתיים' : 'פעיל עד'} {when(c.trial_ends_at)}</> : 'הקישור עוד לא נפתח'}</div> : null}
            <div className="text-sm text-mute">
              {!c.device_lock ? 'בלי נעילה למכשיר (כמה טלפונים)' : c.has_device ? <>נעול לטלפון אחד מאז {when(c.device_bound_at)}</> : 'עדיין לא ננעל לטלפון'}
            </div>
            <div className="flex flex-wrap gap-2">
              {c.email
                ? <Btn kind="soft" disabled={busy} onClick={() => void newLink(c)}>קישור חדש</Btn>
                : <Btn kind="soft" disabled={busy} onClick={() => { setPwFor(pwFor === c.user_id ? null : c.user_id); setNewPw(''); }}>החלף סיסמה</Btn>}
              {c.device_lock && c.has_device && <Btn kind="soft" disabled={busy} onClick={() => void run(() => admin.releaseDevice(c.user_id), `המכשיר של ${c.name} שוחרר. הכניסה הבאה תינעל לטלפון שממנו ייכנס.`)}>שחרר מכשיר</Btn>}
              <Btn kind="soft" disabled={busy} onClick={() => void run(() => admin.block(c.user_id, !c.blocked), c.blocked ? `${c.name} שוחרר מחסימה.` : `${c.name} נחסם.`)}>{c.blocked ? 'בטל חסימה' : 'חסום'}</Btn>
              {c.username && <Btn kind="soft" disabled={busy} onClick={() => { if (window.confirm(`להסיר את ${c.name}? הוא לא יוכל להיכנס יותר. רשומות היומן שלו נשמרות.`)) void run(() => admin.remove(c.user_id), `${c.name} הוסר.`); }}>הסר</Btn>}
            </div>
            {pwFor === c.user_id && (
              <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void run(() => admin.setPassword(c.user_id, newPw), `הסיסמה של ${c.name} הוחלפה. מי שנכנס עם הישנה יוצא.`).then((ok) => { if (ok) setPwFor(null); }); }}>
                <label className="block text-sm" htmlFor={`pw-${c.user_id}`}>סיסמה חדשה ל{c.name}</label>
                <input id={`pw-${c.user_id}`} dir="ltr" autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} className={`${input} text-left`} />
                <Btn type="submit" className="w-full" disabled={busy || newPw.length < 6}>שמור סיסמה חדשה</Btn>
              </form>
            )}
          </li>
        ))}
      </ul>

      <form className="space-y-2 border-t border-line pt-3" onSubmit={(e) => { e.preventDefault(); if (addOk && !busy) void addByEmail(); }}>
        <div className="font-bold">הוספת לקוח</div>
        <p className="text-sm text-mute">מקלידים שם ומייל, ומקבלים קישור אישי לשליחה. האפליקציה לא שולחת מיילים בעצמה. לקוח שנוסף כך לא מתבקש לסיסמת על: מי שפותח את הקישור ראשון תופס את הגישה.</p>
        <label className="block text-sm" htmlFor="c-name">שם הלקוח</label>
        <input id="c-name" value={name} onChange={(e) => setName(e.target.value)} className={input} placeholder="ישראל ישראלי" />
        <label className="block text-sm" htmlFor="c-mail">מייל הלקוח</label>
        <input id="c-mail" type="email" dir="ltr" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => setEmail(e.target.value)} className={`${input} text-left`} placeholder="name@example.com" />
        <Btn type="submit" className="w-full" disabled={busy || !addOk}>הוסף לקוח וצור קישור</Btn>
      </form>

      {invite && (
        <div ref={inviteBox} className="space-y-2 rounded-xl bg-card2 border border-accent/50 p-3">
          <div className="font-bold">הקישור של {invite.name}</div>
          <div dir="ltr" className="text-left text-xs break-all select-all">{invite.link}</div>
          <div className="text-sm text-mute">סיסמה לכניסה ידנית: <bdi dir="ltr" className="select-all">{invite.password}</bdi></div>
          <p className="text-sm text-steam">אל תפתח את הקישור בטלפון שלך: הוא יינעל אליו.</p>
          <div className="flex flex-wrap gap-2">
            <Btn kind="soft" onClick={() => void copyInvite()}>{inviteCopied ? 'הועתק ✓' : 'העתק הודעה'}</Btn>
            <a href={`https://wa.me/?text=${encodeURIComponent(inviteText)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center h-11 px-4 rounded-xl bg-ok/20 text-ok font-bold">שלח ב־WhatsApp</a>
            <a href={`mailto:${encodeURIComponent(invite.email).replace('%40', '@')}?subject=${encodeURIComponent('קישור לעוזר בקר המבער')}&body=${encodeURIComponent(inviteText)}`} className="inline-flex items-center h-11 px-4 rounded-xl bg-accent/20 text-accent font-bold">שלח במייל</a>
          </div>
        </div>
      )}

      <div className="space-y-2 border-t border-line pt-3">
        <div className="font-bold">קישור ניסיון ללקוח</div>
        <p className="text-sm text-mute">הלקוח לוחץ על הקישור ונכנס בלי סיסמה. הזמן נספר מהכניסה הראשונה, הקישור עובד בטלפון אחד, ובסוף הזמן הכניסה נסגרת והשרת לא מחזיר יותר נתונים.</p>
        <label className="block text-sm" htmlFor="t-name">שם הלקוח (לא חובה)</label>
        <input id="t-name" value={trialName} onChange={(e) => setTrialName(e.target.value)} className={input} placeholder="מפעל לדוגמה" />
        <div className="flex gap-2" role="group" aria-label="משך הניסיון">
          {[10, 30, 60].map((m) => <Btn key={m} kind={trialMin === m ? undefined : 'soft'} disabled={busy} onClick={() => setTrialMin(m)}>{m} דקות</Btn>)}
        </div>
        <Btn className="w-full" disabled={busy} onClick={() => void makeTrial()}>צור קישור ניסיון</Btn>
        {link && (
          <div className="space-y-2 rounded-xl bg-card2 border border-accent/50 p-3">
            <div dir="ltr" className="text-left text-xs break-all select-all">{link}</div>
            <div className="flex flex-wrap gap-2">
              <Btn kind="soft" onClick={() => void copy()}>{copied ? 'הועתק ✓' : 'העתק קישור'}</Btn>
              <a href={waText()} target="_blank" rel="noopener noreferrer" className="inline-flex items-center h-11 px-4 rounded-xl bg-ok/20 text-ok font-bold">שלח ב־WhatsApp</a>
            </div>
          </div>
        )}
      </div>

      {msg && <p role="status" className="text-sm text-ok">{msg}</p>}
      {err && <p role="alert" className="text-sm text-red-300">{err}</p>}
    </Card>
  );
}

/** The owner's own sign-in password (Meni 18.12): change it here; "שכחתי סיסמה" on the admin sign-in screen sends a reset e-mail. */
function OwnerPasswordBox() {
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);
  return (
    <div className="space-y-2 rounded-xl bg-card2 border border-line p-3">
      <div className="font-bold">סיסמת מנהל (הכניסה שלך)</div>
      <p className="text-sm text-mute">הסיסמה שאיתה אתה נכנס ב"כניסת מנהל" עם המייל שלך. היא לא סיסמת העל. שכחת אותה? במסך הכניסה יש "שכחתי סיסמה".</p>
      {saved && <p role="status" className="text-sm text-green-300">סיסמת המנהל עודכנה. מהכניסה הבאה משתמשים בה.</p>}
      {open
        ? <OwnerPasswordForm label="שמור סיסמת מנהל" onSaved={() => { setSaved(true); setOpen(false); }} />
        : <Btn kind="ghost" className="w-full" onClick={() => { setSaved(false); setOpen(true); }}>שנה סיסמת מנהל</Btn>}
    </div>
  );
}
