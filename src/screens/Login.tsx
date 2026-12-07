import { useState } from 'react';
import { sendCode, verifyCode } from '../data/api';
import { Btn, Card, Ltr, SafetyNote } from '../ui/parts';

/** Sign-in with a one-time code sent by e-mail. No passwords, no open link entry. */
export function Login() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const okEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const okCode = /^\d{6,10}$/.test(code.trim());

  const send = async () => {
    setBusy(true); setErr('');
    try { await sendCode(email); setStep('code'); }
    catch (e) { setErr(/rate|seconds/i.test(String(e)) ? 'נשלחו יותר מדי קודים. חכה דקה ונסה שוב.' : 'לא הצלחנו לשלוח קוד. בדוק את כתובת המייל והחיבור.'); }
    finally { setBusy(false); }
  };
  const verify = async () => {
    setBusy(true); setErr('');
    try { await verifyCode(email, code); }
    catch { setErr('הקוד שגוי או שפג תוקפו. אפשר לבקש קוד חדש.'); }
    finally { setBusy(false); }
  };

  return (
    <div className="enter min-h-dvh max-w-[520px] mx-auto px-4 pt-10 space-y-5">
      <div>
        <div className="text-[13px] text-mute">Burner Service Pro</div>
        <h1 className="text-2xl font-extrabold">כניסה לעוזר בקר מבער</h1>
      </div>
      <Card className="space-y-3">
        {step === 'email' ? (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (okEmail && !busy) void send(); }}>
            <label className="block font-bold" htmlFor="email">כתובת מייל</label>
            <input id="email" type="email" dir="ltr" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)}
              className="w-full h-12 px-3 rounded-xl bg-card2 border border-line outline-none focus:border-accent text-left" placeholder="name@example.com" />
            <p className="text-sm text-mute">נשלח אליך קוד חד־פעמי. רק מי שהוזמן לאתר יראה את נתוני האתר.</p>
            <Btn type="submit" className="w-full" disabled={!okEmail || busy}>{busy ? 'שולח…' : 'שלח קוד'}</Btn>
          </form>
        ) : (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (okCode && !busy) void verify(); }}>
            <label className="block font-bold" htmlFor="code">הקוד שקיבלת במייל</label>
            <input id="code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              className="w-full h-14 px-3 rounded-xl bg-card2 border border-line outline-none focus:border-accent text-center text-2xl tracking-[0.3em]" />
            <p className="text-sm text-mute">נשלח אל <Ltr>{email.trim()}</Ltr>. אם במייל יש קישור במקום קוד, אפשר ללחוץ עליו מהטלפון הזה.</p>
            <Btn type="submit" className="w-full" disabled={!okCode || busy}>{busy ? 'בודק…' : 'כניסה'}</Btn>
            <Btn kind="ghost" className="w-full" onClick={() => { setStep('email'); setCode(''); setErr(''); }}>שינוי מייל או קוד חדש</Btn>
          </form>
        )}
        {err && <p role="alert" className="text-red-300 text-sm">{err}</p>}
      </Card>
      <SafetyNote />
    </div>
  );
}
