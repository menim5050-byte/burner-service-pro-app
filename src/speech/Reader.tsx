// "הקראה" (Meni, 28.12.2026): the phone's own voice reads everything written on the screen, part by part.
// No server and no cost. The written text decides; the voice only reads it.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { readBlocks, type Block } from './blocks';
import { chunks, pickVoice, placeAfterChange } from './text';

type Problem = 'unsupported' | 'novoice' | 'failed' | 'empty';
export type ReaderState = { s: 'off' } | { s: 'playing' | 'paused'; i: number; n: number } | { s: 'problem'; p: Problem };

const RATES = [0.8, 1, 1.25] as const;
const RATE_NAME: Record<number, string> = { 0.8: 'איטי', 1: 'רגיל', 1.25: 'מהיר' };
const RATE_KEY = 'bsp-read-rate';
const HL = 'bsp-reading';
const loadRate = () => { try { const r = Number(localStorage.getItem(RATE_KEY)); return RATES.some((x) => x === r) ? r : 1; } catch { return 1; } };
const synth = () => (typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window ? window.speechSynthesis : null);

function show(b: Block | undefined) {
  if ('highlights' in CSS) { if (b) CSS.highlights.set(HL, new Highlight(b.range)); else CSS.highlights.delete(HL); }
  if (!b) return;
  const r = b.range.getBoundingClientRect();
  // Keep the read line between the top bar and the player.
  if (r.top < 80 || r.bottom > window.innerHeight - 220) window.scrollBy({ top: r.top - 120, behavior: 'smooth' });
}

export function useReader(root: RefObject<HTMLElement | null>, screen: string) {
  const [state, setState] = useState<ReaderState>({ s: 'off' });
  const [rate, setRateState] = useState(loadRate);
  const rateRef = useRef(rate);
  const blocks = useRef<Block[]>([]);
  const at = useRef(0);
  const mode = useRef<'off' | 'playing' | 'paused'>('off');
  // Every start or stop gets a new number: a late event of an older reading is ignored.
  const run = useRef(0);
  const timer = useRef(0);
  const watch = useRef(0);
  const current = useRef<SpeechSynthesisUtterance | null>(null);   // Chrome drops an utterance nobody holds, and its end event with it

  const silence = useCallback(() => {
    run.current++; window.clearTimeout(timer.current); window.clearInterval(watch.current);
    // Some phones do not report "speaking" right after the start, so our own note counts too.
    const s = synth(); const busy = !!s && (!!current.current || s.speaking || s.pending);
    current.current = null; if (busy) s.cancel();
    return busy;
  }, []);
  const stop = useCallback(() => {
    silence(); mode.current = 'off'; show(undefined); setState((x) => (x.s === 'off' ? x : { s: 'off' }));
  }, [silence]);
  const fail = useCallback((p: Problem) => { silence(); mode.current = 'off'; show(undefined); setState({ s: 'problem', p }); }, [silence]);

  // Pause is stop + remember the place: the browser's own pause does not work on Android.
  const pause = useCallback(() => { silence(); mode.current = 'paused'; setState({ s: 'paused', i: at.current, n: blocks.current.length }); }, [silence]);

  const play = useCallback((from: number) => {
    const s = synth(); if (!s) { fail('unsupported'); return; }
    const wasSpeaking = silence(); const id = run.current;
    mode.current = 'playing'; at.current = from;
    const speakBlock = (i: number) => {
      const b = blocks.current[i];
      if (!b) { stop(); return; }
      at.current = i; setState({ s: 'playing', i, n: blocks.current.length }); show(b);
      const parts = chunks(b.text, b.lang === 'en' && pickVoice(s.getVoices(), 'en') ? 'en' : 'he'); let k = 0;
      const next = () => {
        if (id !== run.current) return;
        window.clearInterval(watch.current);
        const part = parts[k++];
        if (part === undefined) { current.current = null; speakBlock(at.current + 1); return; }
        const voices = s.getVoices(); const he = pickVoice(voices, 'he');
        // An empty list only means the phone has not told us its voices yet; then the language alone is given.
        if (voices.length && !he) { fail('novoice'); return; }
        const en = b.lang === 'en' ? pickVoice(voices, 'en') : undefined;
        const u = new SpeechSynthesisUtterance(part);
        const v = en ?? he; if (v) u.voice = v;
        u.lang = v ? v.lang.replace('_', '-') : 'he-IL'; u.rate = rateRef.current;
        u.onend = next;
        u.onerror = (e) => { if (id !== run.current) return;
          // Stopped from outside (a call, another app): keep the place.
          if (e.error === 'interrupted' || e.error === 'canceled') { pause(); return; }
          fail(e.error === 'language-unavailable' || e.error === 'voice-unavailable' ? 'novoice' : 'failed'); };
        let started = false; let quiet = 0;
        u.onstart = () => { started = true; };
        current.current = u; s.speak(u);
        // Some phones stay silent, or stop when the screen locks, without any event.
        watch.current = window.setInterval(() => {
          quiet = s.speaking ? 0 : quiet + 1;
          if (quiet >= 4) { if (started) pause(); else fail('failed'); }
        }, 2000);
      };
      next();
    };
    // Right after a cancel some browsers swallow the next text. The first start must stay inside the tap (iPhone).
    if (wasSpeaking) timer.current = window.setTimeout(() => { if (id === run.current) speakBlock(from); }, 120); else speakBlock(from);
  }, [fail, pause, silence, stop]);

  const start = () => {
    if (!root.current) return;
    blocks.current = readBlocks(root.current);
    if (!blocks.current.length) { fail('empty'); return; }
    play(0);
  };
  const move = (d: number) => {
    const i = Math.min(Math.max(at.current + d, 0), blocks.current.length - 1);
    if (mode.current === 'playing') play(i); else { at.current = i; show(blocks.current[i]); setState({ s: 'paused', i, n: blocks.current.length }); }
  };
  const setRate = () => {
    const r = RATES[(RATES.findIndex((x) => x === rateRef.current) + 1) % RATES.length]!;
    rateRef.current = r; setRateState(r);
    try { localStorage.setItem(RATE_KEY, String(r)); } catch { /* storage unavailable: this visit only */ }
    if (mode.current === 'playing') play(at.current);
  };

  useEffect(() => { synth()?.getVoices(); }, []);   // asks for the voice list early, so it is there at the first tap
  useEffect(() => stop, [screen, stop]);
  useEffect(() => { window.addEventListener('pagehide', stop); return () => window.removeEventListener('pagehide', stop); }, [stop]);
  // The text changed under the reading (next step, opened window): go on only if everything read so far is still there.
  const active = state.s === 'playing' || state.s === 'paused';
  useEffect(() => {
    const el = root.current; if (!active || !el) return;
    const ob = new MutationObserver(() => {
      const fresh = readBlocks(el);
      const best = placeAfterChange(blocks.current.slice(0, at.current + 1).map((b) => b.text), fresh.map((b) => b.text));
      if (best < 0) { stop(); return; }
      blocks.current = fresh; at.current = best;
      if ('highlights' in CSS) CSS.highlights.set(HL, new Highlight(fresh[best]!.range));
      setState((x) => (x.s === 'playing' || x.s === 'paused' ? { ...x, i: best, n: fresh.length } : x));
    });
    ob.observe(el, { childList: true, characterData: true, subtree: true });
    return () => ob.disconnect();
  }, [active, root, stop]);

  return { state, rate, start, pause, resume: () => play(at.current), stop, move, setRate };
}

const PROBLEM: Record<Exclude<Problem, 'novoice'>, string> = {
  unsupported: 'הדפדפן הזה לא תומך בהקראה. פתח את האפליקציה ב־Chrome או ב־Safari.',
  failed: 'ההקראה לא הופעלה. בדוק שעוצמת הקול פתוחה ונסה שוב.',
  empty: 'אין במסך הזה טקסט להקראה.',
};

/** Shown above the bottom bar while reading. */
export function ReaderBar({ r }: { r: ReturnType<typeof useReader> }) {
  const { state: st } = r;
  if (st.s === 'off') return null;
  const b = 'min-h-11 rounded-xl border border-line bg-card2 font-bold text-sm disabled:opacity-40';
  return (
    <>
      <div className={st.s === 'problem' ? 'h-72' : 'h-28'} />
      <div role="region" aria-label="הקראה" className="fixed bottom-16 inset-x-0 z-20 px-2 pb-2">
        <div className="max-w-[504px] mx-auto max-h-[60dvh] overflow-auto rounded-2xl bg-card border border-accent/60 shadow-lg p-3 space-y-2">
          {st.s === 'problem' ? (
            <>
              {st.p === 'novoice' ? (
                <div role="status" className="text-sm space-y-2">
                  <p className="font-bold text-base">לא נמצא קול בעברית במכשיר הזה</p>
                  <p>מתקינים אותו פעם אחת. השמות בהגדרות משתנים קצת בין מכשירים:</p>
                  <p><b>אנדרואיד:</b> בהגדרות מחפשים "המרת טקסט לדיבור", בוחרים במנוע של Google ומתקינים את נתוני הקול לעברית.</p>
                  <p><b>אייפון:</b> בהגדרות פותחים "נגישות", מחפשים את הקולות של הקראת תוכן ומורידים קול בעברית.</p>
                  <p>אחר כך סוגרים את האפליקציה ופותחים אותה מחדש.</p>
                </div>
              ) : <p role="status">{PROBLEM[st.p]}</p>}
              <button type="button" onClick={r.stop} className={`${b} w-full`}>סגור</button>
            </>
          ) : (
            <>
              <div className="flex justify-between text-sm"><span className="font-bold">{st.s === 'playing' ? 'מקריא' : 'בהשהיה'}</span><span className="text-mute">קטע {st.i + 1} מתוך {st.n}</span></div>
              <div className="grid grid-cols-[1fr_1.4fr_1fr_1fr] gap-2">
                <button type="button" disabled={st.i === 0} onClick={() => r.move(-1)} className={b}>קטע קודם</button>
                {st.s === 'playing'
                  ? <button type="button" onClick={r.pause} className="min-h-11 rounded-xl bg-accent text-white font-bold">השהה</button>
                  : <button type="button" onClick={r.resume} className="min-h-11 rounded-xl bg-accent text-white font-bold">המשך</button>}
                <button type="button" disabled={st.i + 1 >= st.n} onClick={() => r.move(1)} className={b}>קטע הבא</button>
                <button type="button" onClick={r.setRate} aria-label={`מהירות: ${RATE_NAME[r.rate]}. לחיצה מחליפה`} className={b}>{RATE_NAME[r.rate]}</button>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
