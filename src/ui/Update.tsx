// New versions reach the user without a new link (Meni, 24.12.2026): a bar when a version arrives while the app is
// open, and a refresh button at the bottom of every screen. Never reloads by itself: typed text would be lost.
import { useEffect, useState } from 'react';
import { checkUpdate, type UpdateState } from '../data/update';

export function UpdateBar() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let last = 0;
    const check = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 60_000) return;
      last = Date.now();
      void checkUpdate().then((s) => { if (s === 'new') setReady(true); });
    };
    check();
    const t = window.setInterval(check, 10 * 60_000);
    document.addEventListener('visibilitychange', check);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', check); };
  }, []);
  if (!ready) return null;
  return (
    <div role="status" className="fixed bottom-20 inset-x-0 z-10 px-4">
      <div className="max-w-[488px] mx-auto rounded-2xl bg-accent text-white shadow-lg ps-4 pe-2 py-2 flex items-center justify-between gap-3">
        <span><span className="block font-bold">יש גרסה חדשה</span><span className="block text-sm">טקסט שלא נשמר יימחק</span></span>
        <button type="button" onClick={() => location.reload()} className="min-h-11 px-4 rounded-xl bg-white text-blue-700 font-bold">עדכן עכשיו</button>
      </div>
    </div>
  );
}

export function RefreshButton() {
  const [state, setState] = useState<UpdateState | 'idle' | 'busy'>('idle');
  const run = async () => {
    setState('busy');
    setState(await checkUpdate());
  };
  return (
    <div>
      {state === 'new' ? (
        <div className="space-y-1 text-slate-100">
          <p><b>יש גרסה חדשה.</b> טקסט שלא נשמר יימחק.</p>
          <button type="button" onClick={() => location.reload()} className="min-h-11 px-4 rounded-xl bg-accent text-white font-bold">טען את הגרסה החדשה</button>
        </div>
      ) : <button type="button" disabled={state === 'busy'} onClick={() => void run()} className="min-h-11 px-4 rounded-xl border border-line bg-card text-slate-100 font-bold disabled:opacity-60">{state === 'busy' ? 'בודק…' : 'רענון האפליקציה'}</button>}
      <div role="status">{state === 'same' && <p className="text-ok pt-1">יש לך את הגרסה האחרונה.</p>}{state === 'unknown' && <p className="text-red-300 pt-1">לא הצלחתי לבדוק. בדוק חיבור ונסה שוב.</p>}</div>
    </div>
  );
}
