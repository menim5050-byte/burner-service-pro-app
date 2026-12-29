// "שאל את העוזר" (AI assistant pilot, Meni 8.12.2026). The technician asks in their own words; the server answers by
// pointing at items that are already verified. Every pointed item is rendered HERE from the app's own verified copy
// (text, book picture, page). Only short connecting notes come from the AI, shown apart and labelled.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CAUTIONS, FLAME_CAUTION, REFER_TEXT, cautionsFor, type AskAnswer, type AskBlock, type AskMode } from '../ai/core';
import type { CatalogSnapshot } from '../engine/types';
import { HMI_BOOK, LAM_BOOK, MMT_BOOK, RWF_BOOK, SHOW_WITH, type BookConfig } from '../hmi/screens';
import type { HmiCatalog, HmiImage } from '../hmi/types';
import { Accordion, Btn, Card, Choice, Ltr, SourceChip, Tag, TopBar } from '../ui/parts';
import { BidiText, Book, BookImage, Detail, GuideIntro } from './Hmi';
import { ParamCard } from './Params';
import { BookChecks } from './Result';
import { CaseBody, codeLabels, isolateLatin } from './FieldCases';
import { MAX_IMAGES, photoToImage, videoToStills, type AskImage } from '../ai/media';

type Loader = (from: number, to: number) => Promise<HmiImage[]>;

/** Questions a technician might ask, one from each book. */
const EXAMPLES = ['איך רואים את פעילות המבער?', 'איזה פרמטר קובע את קצב עליית המבער?', 'איך מכיילים את מד המפלס?', 'מופיע H009 בצג', 'איך עוברים להפעלה ידנית בבקר העומס?', 'איך עושים איפוס 72 שעות?'];
type BookTopic = 'mmt' | 'hmi' | 'rwf' | 'lam';
const BOOKS: Record<BookTopic, BookConfig> = { mmt: MMT_BOOK, hmi: HMI_BOOK, rwf: RWF_BOOK, lam: LAM_BOOK };
export type AskBooks = Record<BookTopic, HmiCatalog>;
/** The book module that holds a step or item id. */
function bookOf(books: AskBooks, ref: string): BookTopic | null {
  const [kind, ...rest] = ref.split(':');
  const id = kind === 'step' ? rest.slice(0, -1).join(':') : rest.join(':');
  for (const t of ['hmi', 'rwf', 'mmt', 'lam'] as const) {
    if (kind === 'step' ? books[t].guides?.some((g) => g.id === id) : books[t].items.some((i) => i.id === id)) return t;
  }
  return null;
}

const STATUS: Record<AskAnswer['status'], { label: string; tone: 'ok' | 'mute' | 'accent' | 'steam' }> = {
  answered: { label: 'מתוך ספר היצרן', tone: 'ok' },
  not_in_book: { label: 'לא מופיע בספר', tone: 'mute' },
  out_of_scope: { label: 'מחוץ לתחום', tone: 'mute' },
  refer: { label: 'הפניה לאיש מוסמך', tone: 'accent' },
  error: { label: 'לא הצלחתי לענות', tone: 'steam' },
};

const ERRORS: Record<string, string> = {
  slow: 'התשובה לא הגיעה בזמן. ייתכן שהקליטה חלשה. נסה שוב, וכל המדריכים והקודים זמינים כרגיל.',
  offline: 'העוזר צריך קליטה. כל המדריכים והקודים זמינים גם בלי קליטה, מהמסכים הרגילים.',
  quota: 'הגעת למספר השאלות היומי. אפשר לשאול שוב מחר, וכל המדריכים והקודים זמינים כרגיל.',
  access: 'אין הרשאה לעוזר מהכניסה הזו. נסה לצאת ולהיכנס שוב.',
  busy: 'העוזר לא זמין כרגע. נסה שוב בעוד כמה דקות, או חפש במסכים הרגילים.',
  failed: 'משהו השתבש. נסה שוב.',
};

type WebState = { s: 'idle' } | { s: 'busy' } | { s: 'error'; msg: string } | { s: 'ok'; a: AskAnswer };
/** Question, answer and photos. Kept by the app and not by this screen, so opening a code card or the home screen and
 *  coming back does not lose a paid answer, also one that arrives in the meantime. `n` = number of the question. */
export interface AskState {
  q: string; asked: string; fromSearch: boolean; n: number; pics: AskImage[]; web: WebState;
  st: { s: 'idle' } | { s: 'busy' } | { s: 'error'; msg: string } | { s: 'ok'; a: AskAnswer; q: string; pics: number };
}
export const freshAsk = (q = '', n = 0): AskState => ({ q, asked: '', fromSearch: !!q, n, pics: [], web: { s: 'idle' }, st: { s: 'idle' } });

export function Ask({ ask, catalog, books, loadImages, onBack, onCode, onHome, state, setState, onSaveCase }: {
  ask: (topic: AskMode, question: string, images?: AskImage[]) => Promise<AskAnswer>;
  catalog: CatalogSnapshot; books: AskBooks; loadImages?: Loader | undefined; onBack: () => void; onCode: (code: string) => void; onHome: () => void;
  state: AskState; setState: (f: (s: AskState) => AskState) => void;
  /** Owner only: opens a new field case with the question as its text. The assistant itself saves nothing. */
  onSaveCase?: ((text: string) => void) | undefined;
}) {
  const { q, st, web, pics } = state;
  const patch = (p: Partial<AskState>) => setState((x) => ({ ...x, ...p }));
  const setQ = (v: string) => patch({ q: v });
  // Stage 4: photos / video stills, shrunk on the phone before sending; never stored.
  const setPics = (v: AskImage[]) => patch({ pics: v });
  const [picMsg, setPicMsg] = useState<string>('');
  const fileRef = useRef<HTMLInputElement>(null);
  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setPicMsg('מכין את התמונות…');
    let next = [...pics];
    try {
      for (const f of Array.from(files)) {
        const room = MAX_IMAGES - next.length;
        if (room <= 0) break;
        if (f.type.startsWith('video/')) next = [...next, ...await videoToStills(f, Math.min(room, MAX_IMAGES), (t) => `סרטון, שנייה ${t}`)];
        else if (f.type.startsWith('image/')) next = [...next, await photoToImage(f, `תמונה ${next.length + 1}`)];
        else throw new Error('type');
      }
      setPics(next); setPicMsg(next.length >= MAX_IMAGES ? `אפשר עד ${MAX_IMAGES} תמונות לשאלה.` : '');
    } catch { setPics(next); setPicMsg('לא הצלחתי לקרוא את הקובץ. נסה תמונה, או סרטון קצר יותר.'); }
    if (fileRef.current) fileRef.current.value = '';
  };
  // An answer that arrives after a new question was sent is dropped (it belongs to the old question).
  const askWeb = (question: string) => {
    const n = state.n;
    const setWeb = (v: WebState) => setState((x) => (x.n === n ? { ...x, web: v } : x));
    setWeb({ s: 'busy' });
    ask('web', question)
      .then((a) => setWeb({ s: 'ok', a }))
      .catch((e: unknown) => { const k = e instanceof Error ? e.message : ''; setWeb({ s: 'error', msg: k === 'quota' ? 'הגעת למספר החיפושים ברשת להיום. אפשר לחפש שוב מחר.' : k === 'busy' ? 'החיפוש ברשת עוד לא פעיל בשרת, או לא זמין כרגע. נסה שוב מאוחר יותר.' : ERRORS[k] ?? ERRORS.failed! }); });
  };
  const result = useRef<HTMLDivElement>(null);
  // The answer opens below the form: bring it into view when it arrives.
  useEffect(() => { if (st.s !== 'idle') result.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [st.s]);

  const send = (question: string) => {
    if (!question.trim()) return;
    const n = state.n + 1; const sent = pics; setPicMsg('');
    setState((x) => ({ ...x, q: question, asked: question, n, pics: [], web: { s: 'idle' }, st: { s: 'busy' } }));
    const done = (p: Partial<AskState>) => setState((x) => (x.n === n ? { ...x, ...p } : x));
    ask('all', question.trim(), sent.length ? sent : undefined)
      .then((a) => done({ st: { s: 'ok', a, q: question.trim(), pics: sent.length } }))
      .catch((e: unknown) => {
        const k = e instanceof Error ? e.message : '';
        // The pictures stay, so the technician can try again.
        done({ pics: sent, st: { s: 'error', msg: sent.length && k === 'quota' ? 'הגעת למספר השאלות עם תמונות להיום (5). אפשר עדיין לשאול בלי תמונה.' : sent.length && k === 'busy' ? 'שאלה עם תמונות לא זמינה כרגע. נסה שוב מאוחר יותר, או שאל בלי תמונה.' : ERRORS[k] ?? ERRORS.failed! } });
      });
  };

  return (
    <div className="enter">
      <TopBar title="שאל את העוזר" onBack={onBack} />
      <div className="px-4 pt-4 space-y-4">
        <Card className="space-y-1">
          <p className="leading-relaxed">כתוב שאלה במילים שלך. העוזר מחפש בעצמו בכל ארבעת הספרים (לוח הדוד, בקר העומס, בקר המבער ומד המפלס), עונה קודם <b>מתוך ספרי היצרן</b> (כל צעד כמו בספר, עם התמונה ומספר העמוד), ואחר כך, בחלקים נפרדים ומסומנים: מקרי שטח שתועדו, והערכת העוזר (מה כדאי לבדוק, לא מהספר).</p>
          <p className="text-sm text-mute">פיילוט · צריך קליטה · עד 20 שאלות ביום</p>
          {state.fromSearch && <p className="text-sm text-accent">זה נראה כמו שאלה, אז העברנו אותה לעוזר. אם זה קוד מהצג, אפשר לחזור ולכתוב רק את הקוד.</p>}
        </Card>

        {(
          <form onSubmit={(e) => { e.preventDefault(); send(q); }} className="space-y-2">
            <textarea value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} rows={3} placeholder="למשל: איך מכיילים את מד המפלס?"
              className="w-full bg-card border border-line rounded-2xl p-3 outline-none focus:border-accent placeholder:text-slate-500" aria-label="השאלה" />
            <div className="flex flex-wrap gap-2">
              {EXAMPLES.map((ex) => (
                <button key={ex} type="button" disabled={st.s === 'busy'} onClick={() => send(ex)} className="min-h-11 px-3 rounded-full border border-line bg-card2 text-sm text-start">
                  <BidiText text={ex} />
                </button>
              ))}
            </div>
            <input ref={fileRef} type="file" accept="image/*,video/*" multiple className="hidden" aria-label="בחירת תמונה או סרטון" onChange={(e) => { void addFiles(e.target.files); }} />
            <Btn type="button" kind="soft" className="w-full" disabled={pics.length >= MAX_IMAGES} onClick={() => fileRef.current?.click()}>צרף תמונה או סרטון של הצג, הנוריות או הברז</Btn>
            {pics.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {pics.map((p, i) => (
                  <div key={i} className="relative">
                    <img src={`data:${p.media_type};base64,${p.data}`} alt={p.label} className="h-20 w-20 object-cover rounded-xl border border-line" />
                    <button type="button" aria-label={`הסר ${p.label}`} onClick={() => setPics(pics.filter((_, k) => k !== i))} className="absolute -top-2 -start-2 w-7 h-7 rounded-full bg-card2 border border-line text-sm">✕</button>
                    <div className="text-[0.7rem] text-mute text-center w-20 truncate">{p.label}</div>
                  </div>
                ))}
              </div>
            )}
            {picMsg && <p className="text-sm text-mute">{picMsg}</p>}
            {pics.length > 0 && <p className="text-xs text-mute">שאלה עם תמונות נספרת במכסה הנוספת (עד 5 ביום). התמונות נשלחות רק לשאלה הזו ולא נשמרות.</p>}
            <Btn type="submit" className="w-full" disabled={!q.trim() || st.s === 'busy'}>{st.s === 'busy' ? 'מחפש בספר…' : pics.length === 1 ? 'שאל (עם תמונה אחת)' : pics.length ? `שאל (עם ${pics.length} תמונות)` : 'שאל'}</Btn>
          </form>
        )}

        <div ref={result} className="scroll-mt-16" />
        {/* Emergencies come from the question itself: at once, also with no signal, no questions left or no answer. */}
        {st.s !== 'idle' && cautionsFor(state.asked).filter((t) => t !== FLAME_CAUTION || (st.s === 'ok' && st.a.status !== 'out_of_scope')).map((t) => (
          <Card key={t} className={t === FLAME_CAUTION ? 'border-warn/60' : 'border-2 border-warn bg-warn/10'}><p className="text-xs text-mute mb-1">הנחיית בטיחות כללית (לא מהספר)</p><p className="leading-relaxed">{t}</p></Card>
        ))}
        {st.s === 'busy' && <Card><div className="h-5 w-2/3 rounded bg-card2 animate-pulse" /><div className="h-5 w-1/2 rounded bg-card2 animate-pulse mt-3" /><p className="text-sm text-mute mt-3">מחפש בספר. זה לוקח בערך 10 עד 40 שניות. אפשר לעבור למסך אחר ולחזור, התשובה תחכה כאן.</p></Card>}
        {st.s === 'error' && <Card className="border-steam/40"><p>{st.msg}</p></Card>}
        {st.s === 'ok' && st.pics > 0 && <p className="text-sm text-mute">השאלה נשלחה עם <Ltr>{st.pics}</Ltr> תמונות.</p>}
        {st.s === 'ok' && <AnswerView a={st.a} q={st.q} extra={st.pics > 0} catalog={catalog} books={books} loadImages={loadImages} onCode={onCode} onHome={onHome} />}
        {st.s === 'ok' && onSaveCase && (
          <div data-noread className="space-y-1">
            <Btn kind="soft" className="w-full" onClick={() => onSaveCase(st.q)}>שמור את מה שכתבתי כמקרה שטח</Btn>
            <p className="text-xs text-mute">העוזר עונה ולא שומר. הכפתור פותח מקרה חדש עם הטקסט שלך, ושם שומרים.</p>
          </div>
        )}
        {st.s === 'ok' && st.a.status !== 'refer' && st.a.status !== 'out_of_scope' && (
          <div className="space-y-3">
            {web.s === 'idle' && <Btn kind="soft" className="w-full" onClick={() => askWeb(st.q)}>חפש גם באתרי היצרנים (מקור ברשת)</Btn>}
            {web.s === 'idle' && <p className="text-xs text-mute">רק באתרים הרשמיים של יצרני הציוד בדוד. חיפוש ברשת נספר בנפרד: עד 5 ביום.</p>}
            {web.s === 'busy' && <Card><div className="h-5 w-2/3 rounded bg-card2 animate-pulse" /><p className="text-sm text-mute mt-3">מחפש באתרי היצרנים. זה לוקח בערך 20 עד 60 שניות.</p></Card>}
            {web.s === 'error' && <Card className="border-steam/40"><p>{web.msg}</p></Card>}
            {web.s === 'ok' && <WebView a={web.a} />}
          </div>
        )}
      </div>
    </div>
  );
}

function AnswerView({ a, q, extra = false, catalog, books, loadImages, onCode, onHome }: {
  a: AskAnswer; q: string; extra?: boolean; catalog: CatalogSnapshot; books: AskBooks; loadImages?: Loader | undefined; onCode: (code: string) => void; onHome: () => void;
}) {
  const s = STATUS[a.status];
  const isCaution = (b: AskBlock) => b.kind === 'note' && CAUTIONS.includes(b.text);   // shown above the answer, from the question
  const hasNote = a.blocks.some((b) => b.kind === 'note' && !isCaution(b));
  // What the function is and what it is for, and the guide's warning: once, before the first of its steps in this answer.
  const warned = new Set<string>();
  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <p className="font-bold"><BidiText text={q} /></p>
        <Tag tone={s.tone}>{s.label}</Tag>
      </div>
      {a.status === 'not_in_book' && !hasNote && <Note text="התשובה לא מופיעה בספרים שבאפליקציה. זה נעשה רק לפי נוהל האתר ועל ידי איש מוסמך." />}
      {a.status === 'error' && <Card><p>לא הצלחתי לענות על השאלה הזו. נסה לנסח אחרת, או חפש במסכים הרגילים.</p></Card>}
      {a.status === 'refer' && <Card className="border-accent/50"><p className="font-bold">{REFER_TEXT}</p></Card>}
      {orderBlocks(a.blocks.filter((b) => !isCaution(b))).map((b, k) => {
        if (b.kind === 'note' && b.text === REFER_TEXT) return null;
        const t = b.kind === 'ref' ? bookOf(books, b.ref) : null;
        const view = <BlockView key={k} b={b} catalog={catalog} book={t ? books[t] : books.mmt} loadImages={loadImages} onCode={onCode} onHome={onHome} />;
        const gid = t && b.kind === 'ref' && b.ref.startsWith('step:') ? b.ref.split(':').slice(1, -1).join(':') : '';
        const opening = t && gid && !warned.has(gid) ? books[t].guides?.find((g) => g.id === gid) : undefined;
        const warning = opening?.warningHe;
        warned.add(gid);
        return t ? <Book.Provider key={k} value={BOOKS[t]}>
          {opening?.introHe && <Card><p className="font-bold mb-2">{opening.titleHe}</p><GuideIntro text={opening.introHe} /></Card>}
          {warning && <Card className="border-warn/50"><p className="font-bold mb-1">לפני שמתחילים</p><p className="text-sm leading-relaxed"><BidiText text={warning} /></p></Card>}
          {view}
        </Book.Provider> : view;
      })}
      {a.cut && <p className="text-sm text-mute">חלק מההסבר של העוזר הוסר, כי הוא לא עבר את בדיקת הבטיחות של האפליקציה. מה שמוצג מהספר מלא.</p>}
      {(a.status === 'answered' || a.status === 'refer') && (
        <Card className="border-warn/50"><p className="text-sm leading-relaxed">כל עבודה על הדוד, המבער והבקרים נעשית רק על ידי בעל מקצוע מוסמך, לפי נוהל האתר והיצרן.</p></Card>
      )}
      {a.left !== undefined && a.left >= 0 && <p className="text-sm text-mute">נותרו היום <Ltr>{a.left}</Ltr> {extra ? 'שאלות עם תמונות' : 'שאלות'}.</p>}
    </div>
  );
}

/** Book first, then documented field cases, then the assistant's own assessment: the three never mix. */
function orderBlocks(blocks: AskBlock[]): AskBlock[] {
  const isCase = (b: AskBlock | undefined) => b?.kind === 'ref' && b.ref.startsWith('case:');
  // A note that introduces a field case ("מקרה שטח דומה:") stays with its case.
  const rank = (b: AskBlock, i: number) => (b.kind === 'note' && isCase(blocks[i + 1]) ? 1 : b.kind === 'seen' ? -1 : b.kind === 'explain' ? 0.5 : b.kind === 'assess' ? 2 : isCase(b) ? 1 : 0);
  return blocks.map((b, i) => ({ b, i })).sort((x, y) => rank(x.b, x.i) - rank(y.b, y.i) || x.i - y.i).map((x) => x.b);
}

function Note({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-4 py-3 bg-bg/40">
      <div className="text-xs text-mute mb-1">הסבר עוזר, לא מהספר</div>
      <p className="text-slate-300 leading-relaxed"><BidiText text={text} /></p>
    </div>
  );
}

function WebView({ a }: { a: AskAnswer }) {
  const items = a.blocks.filter((b): b is Extract<AskBlock, { kind: 'web' }> => b.kind === 'web');
  const note = a.blocks.find((b): b is Extract<AskBlock, { kind: 'note' }> => b.kind === 'note');
  return (
    <Card className="space-y-3 border-accent/40">
      <div className="flex items-center justify-between gap-2"><span className="font-bold">מה כתוב באתרי היצרנים</span><Tag tone="accent">מקור ברשת (לא מהספר)</Tag></div>
      {a.status === 'refer' && <p className="font-bold">{REFER_TEXT}</p>}
      {a.status === 'error' && <p>החיפוש ברשת לא הצליח הפעם. אפשר לנסות שוב מאוחר יותר.</p>}
      {!items.length && a.status !== 'refer' && a.status !== 'error' && <p>{note?.text ?? 'לא נמצא מידע מתאים באתרי היצרנים.'}</p>}
      {items.map((b, k) => (
        <div key={k} className="space-y-1">
          <p className="leading-relaxed"><BidiText text={b.text} /></p>
          <div className="flex flex-wrap gap-2">
            {b.sources.map((s) => (
              <a key={s.url} href={s.url} target="_blank" rel="noopener noreferrer" dir="ltr" className="inline-block text-left text-sm text-blue-300 underline break-all">
                {new URL(s.url).hostname.replace(/^www\./, '')} · {s.title}
              </a>
            ))}
          </div>
        </div>
      ))}
      <p className="text-sm text-warn">סיכום ותרגום של העוזר מדף היצרן. לפני כל פעולה פותחים את הקישור ובודקים במקור. כל בדיקה או שינוי רק על ידי טכנאי מוסמך ולפי נוהל האתר.</p>
      {a.left !== undefined && a.left >= 0 && <p className="text-sm text-mute">נותרו היום <Ltr>{a.left}</Ltr> חיפושים ברשת.</p>}
    </Card>
  );
}

function Assess({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-accent/50 px-4 py-3 bg-bg/40">
      <div className="text-xs text-accent mb-1">הערכת העוזר (לא מהספר) · רק מה לבדוק ולמדוד, לא מה לשנות</div>
      <p className="text-slate-300 leading-relaxed"><BidiText text={text} /></p>
    </div>
  );
}

/** The server pointed at an item that this phone does not hold (old copy, or the books did not load): never a silent gap. */
function NotLoaded({ what }: { what: ReactNode }) {
  return <Card className="border-steam/40 space-y-2"><p className="text-sm">{what} מופיע בספר, אבל עוד לא נטען בטלפון.</p><Btn kind="soft" className="w-full" onClick={() => window.location.reload()}>טען מחדש</Btn></Card>;
}

function BlockView({ b, catalog, book, loadImages, onCode, onHome }: {
  b: AskBlock; catalog: CatalogSnapshot; book: HmiCatalog; loadImages?: Loader | undefined; onCode: (code: string) => void; onHome: () => void;
}) {
  if (b.kind === 'note') return <Note text={b.text} />;
  if (b.kind === 'assess') return <Assess text={b.text} />;
  if (b.kind === 'web') return null;
  if (b.kind === 'explain') return (
    <div className="rounded-2xl border border-accent/40 px-4 py-3 bg-accent/5">
      <div className="text-xs text-blue-300 mb-1">הסבר מקצועי של העוזר (לא מהספר) · למה זה קיים ומה זה עושה בפועל</div>
      <p className="leading-relaxed"><BidiText text={b.text} /></p>
    </div>
  );
  if (b.kind === 'seen') return (
    <div className="rounded-2xl border border-dashed border-steam/50 px-4 py-3 bg-bg/40">
      <div className="text-xs text-steam mb-1">מה רואים בתמונה (קריאה של העוזר, לא מהספר)</div>
      <p className="text-slate-300 leading-relaxed"><BidiText text={b.text} /></p>
    </div>
  );
  const [kind, ...rest] = b.ref.split(':');
  if (kind === 'step') {
    const n = Number(rest[rest.length - 1]); const gid = rest.slice(0, -1).join(':');
    const g = book.guides?.find((x) => x.id === gid); const step = g?.steps[n - 1];
    if (!g || !step) return <NotLoaded what="הצעד הזה" />;
    return (
      <Card className={`space-y-3 ${step.field ? 'border-steam/60' : ''}`}>
        <div className="flex items-center justify-between text-sm"><span className="font-bold">{g.titleHe}</span><span className="text-mute">צעד {n} מתוך {g.steps.length}</span></div>
        {step.field && <div><Tag tone="steam">מניסיון השטח, לא מהספר</Tag></div>}
        <div className="flex gap-3 items-start">
          <span className={`shrink-0 w-9 h-9 rounded-full ${step.field ? 'bg-steam' : 'bg-accent'} text-white font-extrabold grid place-items-center`}>{n}</span>
          <p className="text-lg leading-relaxed"><BidiText text={step.he} /></p>
        </div>
        {step.image && loadImages && SHOW_WITH[step.image] && <BookImage id={SHOW_WITH[step.image]!} load={loadImages} />}
        {step.image && loadImages && <BookImage id={step.image} load={loadImages} />}
        {step.field
          ? <p className="text-sm text-mute">ניסיון שטח של מני מהדוד. הספר לא מתאר את הצעד הזה.</p>
          : <SourceChip s={{ documentId: g.documentId, section: `§${g.section}`, printedPage: step.page, pdfPage: step.page + (g.pdfPage - g.printedPage), kind: 'code_definition' }} />}
      </Card>
    );
  }
  if (kind === 'item') {
    const i = book.items.find((x) => x.id === rest.join(':'));
    if (!i) return <NotLoaded what="הפריט הזה" />;
    return <Detail i={i} cat={book} loadImages={loadImages} onBurner={onHome} />;
  }
  if (kind === 'case') {
    const c = catalog.fieldCases?.find((x) => x.id === rest.join(':'));
    if (!c) return <Card className="border-steam/40"><p className="text-sm">יש מקרה שטח שתועד בנושא הזה, אבל הוא עוד לא נטען בטלפון. פתח את מסך "מקרי שטח" כשיש קליטה.</p></Card>;
    return (
      <Card className="space-y-3 border-steam/40">
        <div className="flex items-center justify-between gap-2"><span className="font-bold">{isolateLatin(c.title)}</span><Tag tone="steam">ניסיון שטח (לא מהספר)</Tag></div>
        <CaseBody c={c} labels={codeLabels(catalog)} />
        <p className="text-sm text-warn">מקרה שתועד באתר. זה לא הוראה מהספר: כל בדיקה או שינוי רק על ידי טכנאי מוסמך ולפי נוהל האתר.</p>
      </Card>
    );
  }
  if (kind === 'param') {
    const p = catalog.params?.find((x) => x.no === rest.join(':'));
    if (!p?.book) return <Card className="border-steam/40"><p className="text-sm">ההסבר לפרמטר <Ltr>{rest.join(':')}</Ltr> של בקר המבער עוד לא נטען בטלפון. פתח שוב את האפליקציה כשיש קליטה.</p></Card>;
    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2 text-sm"><span className="text-mute">פרמטר בבקר המבער <Ltr>LAMTEC</Ltr></span><Tag tone="ok">מהספר</Tag></div>
        <ParamCard p={p} defaultOpen />
      </div>
    );
  }
  if (kind === 'code') {
    const r = catalog.records.find((x) => x.recordId === rest.join(':'));
    if (!r) return <NotLoaded what={<>ההסבר לקוד <Ltr>{rest.join(':').replace(/^LAMTEC-ETA-/, 'H')}</Ltr></>} />;
    return (
      <div className="space-y-2">
        <Card className="space-y-2">
          <div className="flex items-center justify-between gap-2"><Ltr className="text-3xl font-extrabold tracking-wider">{r.canonicalCode}</Ltr><Tag tone="ok">מהספר</Tag></div>
          <p className="text-lg leading-relaxed">{r.explanationHe}</p>
          <Accordion title="הנוסח בספר (אנגלית)"><div dir="ltr" className="font-mono text-left text-sm">{r.originalText}</div></Accordion>
          {r.sources[0] && <SourceChip s={r.sources[0]} />}
          <Btn kind="soft" className="w-full" onClick={() => onCode(r.canonicalCode)}>פתח את כרטיס הקוד ותעד</Btn>
        </Card>
        {r.bookChecks && <BookChecks c={r.bookChecks} code={r.canonicalCode} />}
      </div>
    );
  }
  return null;
}
