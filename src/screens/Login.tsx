import { useState } from 'react';
import { sendOwnerReset, signInCustomer, signInPassword } from '../data/api';
import { Btn, Card, Footer, SafetyNote } from '../ui/parts';

const errText = (e: unknown) => {
  const m = String(e);
  return /invalid login|invalid_credentials/i.test(m) ? 'שם המשתמש או הסיסמה שגויים.'
    : /rate|too many/i.test(m) ? 'יותר מדי ניסיונות. חכה דקה ונסה שוב.'
    : 'לא הצלחנו להתחבר. בדוק את החיבור לאינטרנט ונסה שוב.';
};

/** Customer entry: user name + password (empty user name = the old shared password). Admin entry: e-mail + password.
 *  notice = why the last session was closed (other device, blocked, password changed). */
export function Login({ notice, onSubmit }: { notice?: string; onSubmit?: () => void }) {
  const [user, setUser] = useState('');
  const [admin, setAdmin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const ok = password.length > 0 && (!admin || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()));

  const enter = async () => {
    onSubmit?.(); setBusy(true); setErr(''); setInfo('');
    try { await (admin ? signInPassword(email, password) : signInCustomer(user, password)); }
    catch (e) { setErr(admin && /invalid/i.test(String(e)) ? 'המייל או הסיסמה שגויים.' : errText(e)); }
    finally { setBusy(false); }
  };

  // Owner "forgot password" (Meni 18.12): an e-mail with a one-time link that opens a "new password" screen here.
  const forgot = async () => {
    setErr(''); setInfo('');
    if (!emailOk) { setErr('הקלד קודם את המייל שלך בתיבה "מייל מנהל", ואז לחץ שוב על "שכחתי סיסמה".'); return; }
    setBusy(true);
    try { await sendOwnerReset(email); setInfo('אם זה המייל של המנהל, נשלח אליו מייל מ-Supabase Auth. פתח אותו בטלפון הזה ולחץ על הקישור. הקישור טוב לפעם אחת ולזמן קצר.'); }
    catch (e) {
      const m = String(e);
      setErr(/not_owner_email/.test(m) ? 'איפוס במייל הוא רק למנהל. לקוח מקבל סיסמה חדשה ממני מנשס.'
        : /rate|seconds|too many|429/i.test(m) ? 'כבר נשלח מייל לפני רגע. חכה דקה ונסה שוב.'
        : 'לא הצלחנו לשלוח את המייל. בדוק את החיבור לאינטרנט ונסה שוב.');
    } finally { setBusy(false); }
  };

  return (
    <div className="enter min-h-dvh max-w-[520px] mx-auto px-4 pt-10 space-y-5">
      <div>
        <div className="text-sm text-mute">Burner Service Pro</div>
        <h1 className="text-2xl font-extrabold">כניסה לעוזר בקר מבער</h1>
      </div>
      {notice && <Card className="border border-steam/40"><p role="status" className="text-steam text-sm">{notice}</p></Card>}
      <Card className="space-y-3">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (ok && !busy) void enter(); }}>
          {!admin && (
            <>
              <label className="block font-bold" htmlFor="user">שם משתמש או מייל</label>
              <input id="user" dir="ltr" autoComplete="username" autoCapitalize="none" spellCheck={false} value={user} onChange={(e) => setUser(e.target.value)}
                className="w-full h-12 px-3 rounded-xl bg-card2 border border-line outline-none focus:border-accent text-left" />
            </>
          )}
          {admin && (
            <>
              <label className="block font-bold" htmlFor="email">מייל מנהל</label>
              <input id="email" type="email" dir="ltr" autoComplete="username" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)}
                className="w-full h-12 px-3 rounded-xl bg-card2 border border-line outline-none focus:border-accent text-left" placeholder="name@example.com" />
            </>
          )}
          <label className="block font-bold" htmlFor="password">סיסמה</label>
          <div className="relative">
            <input id="password" type={show ? 'text' : 'password'} dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}
              className="w-full h-12 pl-20 pr-3 rounded-xl bg-card2 border border-line outline-none focus:border-accent text-left" />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute left-2 top-1/2 -translate-y-1/2 text-sm text-accent px-2 py-1">{show ? 'הסתר' : 'הצג'}</button>
          </div>
          {!admin && <p className="text-sm text-mute">את המייל (או שם המשתמש) והסיסמה מקבלים ממני מנשס. הסיסמה עובדת בטלפון אחד בלבד. מי שקיבל רק סיסמה משותפת משאיר את שם המשתמש ריק.</p>}
          <Btn type="submit" className="w-full" disabled={!ok || busy}>{busy ? 'מתחבר…' : 'כניסה'}</Btn>
        </form>
        {admin && (
          <button type="button" className="w-full py-3 text-accent underline" disabled={busy} onClick={() => void forgot()}>שכחתי סיסמה</button>
        )}
        {info && <p role="status" className="text-green-300 text-sm">{info}</p>}
        {err && <p role="alert" className="text-red-300 text-sm">{err}</p>}
      </Card>
      <button type="button" className="w-full text-sm text-mute underline" onClick={() => { setAdmin((a) => !a); setErr(''); setInfo(''); }}>
        {admin ? 'חזרה לכניסה בסיסמה' : 'כניסת מנהל'}
      </button>
      <SafetyNote />
      <Footer />
    </div>
  );
}
