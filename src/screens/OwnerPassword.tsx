// Owner password (Meni, 18.12.2026): after a "forgot password" e-mail link, and in the admin window.
// The password goes straight to Supabase Auth (updateUser); it is never kept or shown by the app.
import { useState } from 'react';
import { setMyPassword } from '../data/api';
import { Btn, Card } from '../ui/parts';

const MIN = 8, MAX = 72;

export const ownerPwError = (e: unknown) => {
  const m = String(e);
  return /same_password|should be different/i.test(m) ? 'זו הסיסמה הקודמת. בחר סיסמה אחרת.'
    : /weak_password|at least/i.test(m) ? 'השרת דחה את הסיסמה כחלשה מדי. נסה סיסמה ארוכה יותר.'
    : /reauthentication|session.*missing|not authenticated|jwt/i.test(m) ? 'השרת מבקש אימות נוסף לפני שינוי הסיסמה. צא מהאפליקציה והשתמש ב"שכחתי סיסמה" במסך כניסת מנהל.'
    : 'לא הצלחנו לשמור. בדוק את החיבור לאינטרנט ונסה שוב.';
};

/** Two boxes (new + again) and a save button. Calls onSaved after the server accepted the password. */
export function OwnerPasswordForm({ onSaved, label }: { onSaved: () => void; label: string }) {
  const [pw, setPw] = useState('');
  const [again, setAgain] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const tooShort = pw.length > 0 && pw.length < MIN;
  const tooLong = pw.length > MAX;
  const differ = again.length > 0 && again !== pw;
  const ok = pw.length >= MIN && !tooLong && again === pw;

  const save = async () => {
    setBusy(true); setErr('');
    try { await setMyPassword(pw); setPw(''); setAgain(''); onSaved(); }
    catch (e) { setErr(ownerPwError(e)); }
    finally { setBusy(false); }
  };

  const box = 'w-full h-12 pl-20 pr-3 rounded-xl bg-card2 border border-line outline-none focus:border-accent text-left';
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (ok && !busy) void save(); }}>
      <label className="block font-bold" htmlFor="own-pw">סיסמת מנהל חדשה (לפחות {MIN} תווים)</label>
      <div className="relative">
        <input id="own-pw" type={show ? 'text' : 'password'} dir="ltr" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className={box} />
        <button type="button" onClick={() => setShow((v) => !v)} className="absolute left-2 top-1/2 -translate-y-1/2 text-sm text-accent px-2 py-1">{show ? 'הסתר' : 'הצג'}</button>
      </div>
      <label className="block font-bold" htmlFor="own-pw2">שוב, לאימות</label>
      <input id="own-pw2" type={show ? 'text' : 'password'} dir="ltr" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} className={box} />
      {tooShort && <p className="text-sm text-mute">לפחות {MIN} תווים.</p>}
      {tooLong && <p className="text-sm text-red-300">עד {MAX} תווים.</p>}
      {differ && <p className="text-sm text-red-300">שתי הסיסמאות לא זהות.</p>}
      <p className="text-sm text-mute">הסיסמה החדשה מנתקת את הטלפונים האחרים שלך. בכל אחד מהם נכנסים שוב ב"כניסת מנהל" עם הסיסמה החדשה.</p>
      <Btn type="submit" className="w-full" disabled={!ok || busy}>{busy ? 'שומר…' : label}</Btn>
      {err && <p role="alert" className="text-red-300 text-sm">{err}</p>}
    </form>
  );
}

/** Full screen shown after the owner opened the reset link from the e-mail. */
export function NewOwnerPassword({ onDone, onSignOut }: { onDone: () => void; onSignOut: () => void }) {
  return (
    <div className="enter min-h-dvh max-w-[520px] mx-auto px-4 pt-10 space-y-5">
      <div>
        <div className="text-sm text-mute">Burner Service Pro</div>
        <h1 className="text-2xl font-extrabold">סיסמת מנהל חדשה</h1>
      </div>
      <Card className="space-y-3">
        <p className="text-sm">נכנסת מהקישור במייל. בחר עכשיו סיסמת מנהל חדשה. מהפעם הבאה נכנסים איתה ב"כניסת מנהל" עם המייל שלך. זו לא סיסמת העל.</p>
        <OwnerPasswordForm label="שמור והיכנס" onSaved={onDone} />
      </Card>
      <button type="button" className="w-full text-sm text-mute underline" onClick={onSignOut}>יציאה</button>
    </div>
  );
}
