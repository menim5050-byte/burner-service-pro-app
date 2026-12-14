// Owner only (Meni, 8.12.2026): customers and their passwords. Every action is checked again by the server (app_owners).
import { useCallback, useEffect, useState } from 'react';
import { admin, makeTrialCredentials, trialLink, type CustomerRow } from '../data/api';
import { Btn, Card, Tag } from '../ui/parts';

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' }) : 'עדיין לא נכנס');
const errHe = (e: unknown) => {
  const m = String(e);
  return /already used/i.test(m) ? 'שם המשתמש הזה כבר קיים. בחר שם אחר.'
    : /username/i.test(m) ? 'שם משתמש: 2 עד 30 אותיות באנגלית או ספרות, בלי רווחים.'
    : /6 to 72/i.test(m) ? 'הסיסמה צריכה להיות בין 6 ל־72 תווים (בעברית: עד 36 אותיות).'
    : /admin_add_trial|could not find the function/i.test(m) ? 'השרת עדיין לא עודכן לקישורי ניסיון.'
    : 'הפעולה לא נשמרה. בדוק חיבור ונסה שוב.';
};
const input = 'w-full h-11 rounded-xl bg-card2 border border-line px-3 outline-none focus:border-accent';

export function AdminCustomers() {
  const [list, setList] = useState<CustomerRow[] | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(''); const [user, setUser] = useState(''); const [pw, setPw] = useState('');
  const [pwFor, setPwFor] = useState<string | null>(null); const [newPw, setNewPw] = useState('');
  const [trialName, setTrialName] = useState(''); const [trialMin, setTrialMin] = useState(10);
  const [link, setLink] = useState(''); const [copied, setCopied] = useState(false);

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
  const addOk = name.trim().length > 0 && /^[a-z0-9][a-z0-9._-]{1,29}$/.test(user.trim().toLowerCase()) && pw.length >= 6;

  return (
    <Card className="space-y-4 border border-accent/40">
      <div>
        <div className="font-bold">ניהול · לקוחות וסיסמאות</div>
        <p className="text-sm text-mute">רק אתה רואה את החלון הזה. לכל לקוח שם משתמש וסיסמה משלו, והסיסמה ננעלת על הטלפון הראשון שנכנס איתה. באייפון, Safari והאפליקציה במסך הבית נחשבים שני מכשירים: אם לקוח נחסם אחרי התקנה, לחץ "שחרר מכשיר". שם משתמש של לקוח שהוסר לא חוזר לשימוש.</p>
      </div>

      {list === null && !err && <div className="h-5 w-2/3 rounded bg-card2 animate-pulse" />}
      {list && list.length === 0 && <p className="text-sm text-mute">אין עדיין לקוחות.</p>}
      <ul className="space-y-3">
        {list?.map((c) => (
          <li key={c.user_id} className="rounded-xl bg-card2 border border-line p-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-bold">{c.name}</div>
                <div className="text-sm text-mute">שם משתמש: {c.username ? <bdi dir="ltr">{c.username}</bdi> : 'ריק (סיסמה משותפת)'}</div>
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
              <Btn kind="soft" disabled={busy} onClick={() => { setPwFor(pwFor === c.user_id ? null : c.user_id); setNewPw(''); }}>החלף סיסמה</Btn>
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

      <form className="space-y-2 border-t border-line pt-3" onSubmit={(e) => { e.preventDefault(); if (addOk) void run(() => admin.add(name, user, pw), `${name.trim()} נוסף. שלח לו: שם משתמש ${user.trim().toLowerCase()} והסיסמה.`).then((ok) => { if (ok) { setName(''); setUser(''); setPw(''); } }); }}>
        <div className="font-bold">הוספת לקוח</div>
        <label className="block text-sm" htmlFor="c-name">שם הלקוח (בעברית)</label>
        <input id="c-name" value={name} onChange={(e) => setName(e.target.value)} className={input} placeholder="שחר אליסין" />
        <label className="block text-sm" htmlFor="c-user">שם משתמש (באנגלית, בלי רווחים)</label>
        <input id="c-user" dir="ltr" autoCapitalize="none" spellCheck={false} value={user} onChange={(e) => setUser(e.target.value)} className={`${input} text-left`} placeholder="shahar" />
        <label className="block text-sm" htmlFor="c-pw">סיסמה (לפחות 6 תווים)</label>
        <input id="c-pw" dir="ltr" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className={`${input} text-left`} />
        <Btn type="submit" className="w-full" disabled={busy || !addOk}>הוסף לקוח</Btn>
      </form>

      {msg && <p role="status" className="text-sm text-ok">{msg}</p>}
      {err && <p role="alert" className="text-sm text-red-300">{err}</p>}
    </Card>
  );
}
