import { useState } from 'react';
import { signInPassword } from '../data/api';
import { Btn, Card, SafetyNote } from '../ui/parts';

/** Sign-in with e-mail and password. Accounts are opened by the site owner; no sign-up and no open-link entry. */
export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && password.length > 0;

  const enter = async () => {
    setBusy(true); setErr('');
    try { await signInPassword(email, password); }
    catch (e) {
      const m = String(e);
      setErr(/invalid login|invalid_credentials/i.test(m) ? 'המייל או הסיסמה שגויים.'
        : /not confirmed/i.test(m) ? 'החשבון עדיין לא אושר. פנה למנהל האתר.'
        : /rate|too many/i.test(m) ? 'יותר מדי ניסיונות. חכה דקה ונסה שוב.'
        : 'לא הצלחנו להתחבר. בדוק את החיבור לאינטרנט ונסה שוב.');
    } finally { setBusy(false); }
  };

  return (
    <div className="enter min-h-dvh max-w-[520px] mx-auto px-4 pt-10 space-y-5">
      <div>
        <div className="text-[13px] text-mute">Burner Service Pro</div>
        <h1 className="text-2xl font-extrabold">כניסה לעוזר בקר מבער</h1>
      </div>
      <Card className="space-y-3">
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (ok && !busy) void enter(); }}>
          <label className="block font-bold" htmlFor="email">כתובת מייל</label>
          <input id="email" type="email" dir="ltr" autoComplete="username" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)}
            className="w-full h-12 px-3 rounded-xl bg-card2 border border-line outline-none focus:border-accent text-left" placeholder="name@example.com" />
          <label className="block font-bold" htmlFor="password">סיסמה</label>
          <div className="relative">
            <input id="password" type={show ? 'text' : 'password'} dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)}
              className="w-full h-12 pl-20 pr-3 rounded-xl bg-card2 border border-line outline-none focus:border-accent text-left" />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute left-2 top-1/2 -translate-y-1/2 text-sm text-accent px-2 py-1">{show ? 'הסתר' : 'הצג'}</button>
          </div>
          <p className="text-sm text-mute">את החשבון פותח מנהל האתר. שכחת סיסמה? פנה אליו.</p>
          <Btn type="submit" className="w-full" disabled={!ok || busy}>{busy ? 'מתחבר…' : 'כניסה'}</Btn>
        </form>
        {err && <p role="alert" className="text-red-300 text-sm">{err}</p>}
      </Card>
      <SafetyNote />
    </div>
  );
}
