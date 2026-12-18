// Super password (Meni, 18.12.2026): a customer's new phone opens only after Meni's super password is typed on it.
// The password goes straight to the server (claim_device_master); it is never kept on the phone.
import { useState } from 'react';
import { claimDeviceWithMaster, type MasterAnswer } from '../data/api';
import { Btn, Card } from '../ui/parts';

const ANSWER_HE: Record<Exclude<MasterAnswer, 'ok' | 'other_device' | 'blocked'>, string> = {
  wrong: 'סיסמת העל שגויה. בדוק עם מני מנשס ונסה שוב.',
  locked: 'יותר מדי ניסיונות שגויים. אפשר לנסות שוב בעוד 15 דקות.',
  error: 'לא הצלחנו לבדוק מול השרת. בדוק את החיבור לאינטרנט ונסה שוב.',
};

export function MasterGate({ onDone, onSignOut }: { onDone: (a: 'ok' | 'other_device' | 'blocked') => void; onSignOut: () => void }) {
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const send = async () => {
    setBusy(true); setErr('');
    const a = await claimDeviceWithMaster(pw);
    setBusy(false);
    if (a === 'ok' || a === 'other_device' || a === 'blocked') { setPw(''); onDone(a); return; }
    setErr(ANSWER_HE[a]);
  };

  return (
    <div className="enter min-h-dvh max-w-[520px] mx-auto px-4 pt-10 space-y-5">
      <div>
        <div className="text-sm text-mute">Burner Service Pro</div>
        <h1 className="text-2xl font-extrabold">הטלפון הזה עוד לא אושר</h1>
      </div>
      <Card className="space-y-3">
        <p className="text-sm">כדי להשתמש באפליקציה בטלפון חדש צריך את סיסמת העל של מני מנשס. פנה אליו: <bdi dir="ltr">0528280234</bdi>. אחרי האישור הטלפון הזה יעבוד עם שם המשתמש והסיסמה שלך.</p>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (pw && !busy) void send(); }}>
          <label className="block font-bold" htmlFor="master">סיסמת על</label>
          <div className="relative">
            <input id="master" type={show ? 'text' : 'password'} dir="ltr" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)}
              className="w-full h-12 pl-20 pr-3 rounded-xl bg-card2 border border-line outline-none focus:border-accent text-left" />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute left-2 top-1/2 -translate-y-1/2 text-sm text-accent px-2 py-1">{show ? 'הסתר' : 'הצג'}</button>
          </div>
          <Btn type="submit" className="w-full" disabled={!pw || busy}>{busy ? 'בודק…' : 'אשר טלפון'}</Btn>
        </form>
        {err && <p role="alert" className="text-red-300 text-sm">{err}</p>}
      </Card>
      <button type="button" className="w-full text-sm text-mute underline" onClick={onSignOut}>יציאה</button>
    </div>
  );
}
