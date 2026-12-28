import { useState } from 'react';
import { DemoBanner, Ltr, SafetyNote } from '../ui/parts';
import type { LogEntry } from './Log';
import { STATE_HE } from './Result';

export function Home({ unitTag = 'DEMO-UNIT-01', onUnit, onFault, onLearn, onSearch, recent, onLog, onHmi, onRwf, onMmt, onAsk, onCases, onParams, onPanelData }: {
  unitTag?: string; unitLabel: string; onUnit: () => void; onFault: () => void; onLearn: () => void;
  onSearch: (q: string) => void; recent: LogEntry[]; onLog: () => void; onHmi: () => void; onRwf?: () => void; onMmt?: (() => void) | undefined; onAsk?: (() => void) | undefined; onCases?: (() => void) | undefined; onParams?: (() => void) | undefined; onPanelData?: (() => void) | undefined;
}) {
  const [q, setQ] = useState('');
  return (
    <div className="enter">
      <DemoBanner />
      <div className="px-4 pt-5 space-y-5">
        <div className="rounded-2xl bg-[#E8E8F8] px-4 py-2.5 flex items-center justify-start gap-3">
          <img src={`${import.meta.env.BASE_URL ?? './'}brand/schuster.webp`} width={600} height={91} alt="schuster" className="h-6 w-auto min-w-0" />
        </div>
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm text-mute">Burner Service Pro</div>
            <div className="text-2xl font-extrabold leading-tight">עוזר בקר מבער</div>
          </div>
          <button onClick={onUnit} className="min-h-11 max-w-[60%] rounded-full border border-line bg-card px-3 text-sm text-start">
            {/* Meni, 14.12.2026: no company branding; the app is signed as his operating guide. */}
            <span className="block truncate text-sm font-bold text-accent">מדריך לתפעול</span>
            <span className="block text-xs text-mute">יחידה <bdi>{unitTag}</bdi></span>
            <span className="block truncate font-medium">מאת מני <bdi dir="ltr">0528280234</bdi></span>
          </button>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) onSearch(q); }}
          className="flex items-center gap-2 bg-card border border-line rounded-2xl ps-4 pe-1.5 h-14 focus-within:border-accent">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-mute shrink-0"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חפש קוד מהצג, למשל H009"
            className="flex-1 min-w-0 bg-transparent outline-none placeholder:text-slate-500" aria-label="חיפוש קוד" />
          <button className="shrink-0 h-11 px-4 rounded-xl bg-accent font-bold disabled:opacity-40" disabled={!q.trim()}>חפש</button>
        </form>

        {onAsk && (
          <button onClick={onAsk} className="w-full text-start rounded-2xl px-4 py-3 bg-card border border-accent/40 hover:border-accent flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-accent/15 grid place-items-center text-accent shrink-0">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 5h16v11H9l-5 4z" /><path d="M9 9.5a3 3 0 115 2c-.8.5-1 1-1 1.8M13 15h.01" /></svg>
            </div>
            <div>
              <div className="font-extrabold">שאל את העוזר <span className="text-xs font-medium text-mute">(פיילוט)</span></div>
              <div className="text-sm text-slate-300">שאלה במילים שלך, תשובה מתוך ספר היצרן עם עמוד ותמונה</div>
            </div>
          </button>
        )}

        <button onClick={onFault}
          className="w-full text-start rounded-3xl p-5 bg-gradient-to-bl from-steam/25 to-card border border-steam/40 hover:border-steam">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-steam/20 grid place-items-center text-steam shrink-0">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3s5 5 5 10a5 5 0 01-10 0c0-2 1-4 2-5 0 2 1 3 2 3 0-3 1-6 1-8z" /></svg>
            </div>
            <div>
              <div className="text-sm font-bold text-steam">בקר להבה · <bdi dir="ltr">LAMTEC ETAMATIC</bdi></div>
              <div className="text-xl font-extrabold">יש תקלה</div>
              <div className="text-sm text-slate-300">הקלד את הקוד מהצג, תעד מה ראית וקבל סיכום לטכנאי</div>
            </div>
          </div>
        </button>

        {onParams && (
          <button onClick={onParams} className="w-full text-start rounded-2xl px-4 py-3 bg-card border border-line hover:border-accent flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-accent/15 grid place-items-center text-accent shrink-0">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></svg>
            </div>
            <div>
              <div className="font-extrabold">פרמטרים של בקר הלהבה</div>
              <div className="text-sm text-slate-300">מה אומר כל מספר בתוכנת הטכנאי, לפי הספר</div>
            </div>
          </button>
        )}

        {onCases && (
          <button onClick={onCases} className="w-full text-start rounded-2xl px-4 py-3 bg-card border border-line hover:border-accent flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-accent/15 grid place-items-center text-accent shrink-0">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h12l4 4v12H4z" /><path d="M8 10h8M8 14h8M8 18h5" /></svg>
            </div>
            <div>
              <div className="font-extrabold">מקרי שטח</div>
              <div className="text-sm text-slate-300">תקלות שקרו: מה נבדק ומה עזר. חיפוש לפי סימפטום</div>
            </div>
          </button>
        )}

        <button onClick={onLearn} className="w-full text-start rounded-3xl p-5 bg-card border border-line hover:border-accent">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-accent/15 grid place-items-center text-accent shrink-0">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="12" rx="2" /><path d="M7 10h6M7 13h10M9 21h6" /></svg>
            </div>
            <div>
              <div className="text-xl font-extrabold">איך מבינים את הצג</div>
              <div className="text-sm text-slate-300">שורת התקלה, ההיסטוריה, מוני השעות וקיצורי המצב</div>
            </div>
          </div>
        </button>

        <button onClick={onHmi} className="w-full text-start rounded-3xl p-5 bg-card border border-line hover:border-accent">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-accent/15 grid place-items-center text-accent shrink-0">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4M7 8h4M7 11h7" /></svg>
            </div>
            <div>
              <div className="text-xl font-extrabold">בקר <span dir="ltr">HMI</span></div>
              <div className="text-sm text-slate-300">לוח ההפעלה של הדוד: התראות, פרמטרים ומסכי הפאנל</div>
            </div>
          </div>
        </button>

        {onPanelData && (
          <button onClick={onPanelData} className="w-full text-start rounded-2xl px-4 py-3 bg-card border border-line hover:border-accent flex items-center gap-3">
            <div className="h-11 w-11 rounded-xl bg-accent/15 grid place-items-center text-accent shrink-0">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 3h8v6H8zM6 9h12v8a4 4 0 01-4 4h-4a4 4 0 01-4-4zM12 12v5M9.5 14.5L12 17l2.5-2.5" /></svg>
            </div>
            <div>
              <div className="font-extrabold">נתוני הפאנל <span dir="ltr">(USB)</span></div>
              <div className="text-sm text-slate-300">העברת ההיסטוריה של הדוד מהפאנל לאפליקציה. רק אתה רואה</div>
            </div>
          </button>
        )}

        {onRwf && (
          <button onClick={onRwf} className="w-full text-start rounded-3xl p-5 bg-card border border-line hover:border-accent">
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-2xl bg-steam/15 grid place-items-center text-steam shrink-0">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="7" y="2" width="10" height="20" rx="1.5" /><path d="M9.5 6h5M9.5 9h5M10 15.5h.01M14 15.5h.01M10 18.5h.01M14 18.5h.01" /></svg>
              </div>
              <div>
                <div className="text-sm font-bold text-steam">בקר עומס · <bdi dir="ltr">Siemens RWF55</bdi></div>
                <div className="text-xl font-extrabold">בקר עומס <span dir="ltr">RWF55</span></div>
                <div className="text-sm text-slate-300">הצג, המקשים, נקודת עבודה, הפעלה ידנית, פרמטרים והודעות</div>
              </div>
            </div>
          </button>
        )}

        {onMmt && (
          <button onClick={onMmt} className="w-full text-start rounded-3xl p-5 bg-card border border-line hover:border-accent">
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 rounded-2xl bg-accent/15 grid place-items-center text-accent shrink-0">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 2v14" /><circle cx="12" cy="18" r="3" /><path d="M4 12h3M17 12h3M4 16h2M18 16h2" /></svg>
              </div>
              <div>
                <div className="text-sm font-bold text-accent">מד מפלס קיבולי · <bdi dir="ltr">MMT 452</bdi></div>
                <div className="text-xl font-extrabold">כיול מד המפלס</div>
                <div className="text-sm text-slate-300">כיול צעד אחרי צעד: ריק, מלא, כיול, ומה אומר כל צבע של הנורית</div>
              </div>
            </div>
          </button>
        )}

        {recent.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-bold">תיעודים אחרונים</h2>
              <button onClick={onLog} className="text-sm text-accent min-h-11 px-2">הכול</button>
            </div>
            <ul className="space-y-2">
              {recent.map((e) => (
                <li key={e.id} className="flex items-center justify-between bg-card border border-line rounded-xl px-4 py-3">
                  <Ltr className="font-bold">{e.decision.rawInput || '—'}</Ltr>
                  <span className="text-sm text-mute">{STATE_HE[e.decision.state]?.label ?? 'מצב לא מוכר'} · {e.at}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <SafetyNote />
      </div>
    </div>
  );
}
