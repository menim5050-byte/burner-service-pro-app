// "שאל את העוזר" (AI assistant pilot, Meni 8.12.2026). The technician asks in their own words; the server answers by
// pointing at items that are already verified. Every pointed item is rendered HERE from the app's own verified copy
// (text, book picture, page). Only short connecting notes come from the AI, shown apart and labelled.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { REFER_TEXT, type AskAnswer, type AskBlock, type AskTopic } from '../ai/core';
import type { CatalogSnapshot } from '../engine/types';
import { HMI_BOOK, MMT_BOOK, RWF_BOOK, SHOW_WITH, type BookConfig } from '../hmi/screens';
import type { HmiCatalog, HmiImage } from '../hmi/types';
import { Accordion, Btn, Card, Choice, Ltr, SourceChip, Tag, TopBar } from '../ui/parts';
import { BidiText, Book, BookImage, Detail } from './Hmi';
import { BookChecks } from './Result';
import { CaseBody, codeLabels, isolateLatin } from './FieldCases';

type Loader = (from: number, to: number) => Promise<HmiImage[]>;

/** Questions a technician might ask, one from each book. */
const EXAMPLES = ['איך רואים את פעילות המבער?', 'איך מכיילים את מד המפלס?', 'מופיע H009 בצג', 'איך עוברים להפעלה ידנית בבקר העומס?', 'איך עושים איפוס 72 שעות?'];
type BookTopic = 'mmt' | 'hmi' | 'rwf';
const BOOKS: Record<BookTopic, BookConfig> = { mmt: MMT_BOOK, hmi: HMI_BOOK, rwf: RWF_BOOK };
export type AskBooks = Record<BookTopic, HmiCatalog>;
/** The book module that holds a step or item id. */
function bookOf(books: AskBooks, ref: string): BookTopic | null {
  const [kind, ...rest] = ref.split(':');
  const id = kind === 'step' ? rest.slice(0, -1).join(':') : rest.join(':');
  for (const t of ['hmi', 'rwf', 'mmt'] as const) {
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
  offline: 'העוזר צריך קליטה. כל המדריכים והקודים זמינים גם בלי קליטה, מהמסכים הרגילים.',
  quota: 'הגעת למספר השאלות היומי. אפשר לשאול שוב מחר, וכל המדריכים והקודים זמינים כרגיל.',
  access: 'אין הרשאה לעוזר מהכניסה הזו. נסה לצאת ולהיכנס שוב.',
  busy: 'העוזר לא זמין כרגע. נסה שוב בעוד כמה דקות, או חפש במסכים הרגילים.',
  failed: 'משהו השתבש. נסה שוב.',
};

export function Ask({ ask, catalog, books, loadImages, onBack, onCode, onHome, initialQuestion = '' }: {
  ask: (topic: AskTopic, question: string) => Promise<AskAnswer>;
  catalog: CatalogSnapshot; books: AskBooks; loadImages?: Loader | undefined; onBack: () => void; onCode: (code: string) => void; onHome: () => void; initialQuestion?: string;
}) {
  const [q, setQ] = useState(initialQuestion);
  const [st, setSt] = useState<{ s: 'idle' } | { s: 'busy' } | { s: 'error'; msg: string } | { s: 'ok'; a: AskAnswer; q: string }>({ s: 'idle' });
  const result = useRef<HTMLDivElement>(null);
  // The answer opens below the form: bring it into view when it arrives.
  useEffect(() => { if (st.s !== 'idle') result.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [st.s]);

  const send = (question: string) => {
    if (!question.trim()) return;
    setSt({ s: 'busy' });
    ask('all', question.trim())
      .then((a) => setSt({ s: 'ok', a, q: question.trim() }))
      .catch((e: unknown) => setSt({ s: 'error', msg: ERRORS[e instanceof Error ? e.message : ''] ?? ERRORS.failed! }));
  };

  return (
    <div className="enter">
      <TopBar title="שאל את העוזר" onBack={onBack} />
      <div className="px-4 pt-4 space-y-4">
        <Card className="space-y-1">
          <p className="leading-relaxed">כתוב שאלה במילים שלך. העוזר מחפש בעצמו בכל ארבעת הספרים (לוח הדוד, בקר העומס, בקר המבער ומד המפלס), עונה קודם <b>מתוך ספרי היצרן</b> (כל צעד כמו בספר, עם התמונה ומספר העמוד), ואחר כך, בחלקים נפרדים ומסומנים: מקרי שטח שתועדו, והערכת העוזר (מה כדאי לבדוק, לא מהספר).</p>
          <p className="text-sm text-mute">פיילוט · צריך קליטה · עד 20 שאלות ביום</p>
          {initialQuestion && <p className="text-sm text-accent">מה שכתבת בחיפוש הוא שאלה, לא קוד, אז העברנו אותה לעוזר.</p>}
        </Card>

        {(
          <form onSubmit={(e) => { e.preventDefault(); send(q); }} className="space-y-2">
            <textarea value={q} onChange={(e) => setQ(e.target.value)} maxLength={500} rows={3} placeholder="למשל: איך מכיילים את מד המפלס?"
              className="w-full bg-card border border-line rounded-2xl p-3 outline-none focus:border-accent placeholder:text-slate-500" aria-label="השאלה" />
            <div className="flex flex-wrap gap-2">
              {EXAMPLES.map((ex) => (
                <button key={ex} type="button" onClick={() => { setQ(ex); send(ex); }} className="min-h-11 px-3 rounded-full border border-line bg-card2 text-sm text-start">
                  <BidiText text={ex} />
                </button>
              ))}
            </div>
            <Btn type="submit" className="w-full" disabled={!q.trim() || st.s === 'busy'}>{st.s === 'busy' ? 'מחפש בספר…' : 'שאל'}</Btn>
          </form>
        )}

        <div ref={result} className="scroll-mt-16" />
        {st.s === 'busy' && <Card><div className="h-5 w-2/3 rounded bg-card2 animate-pulse" /><div className="h-5 w-1/2 rounded bg-card2 animate-pulse mt-3" /><p className="text-sm text-mute mt-3">מחפש בספר. זה לוקח בערך 5 עד 20 שניות.</p></Card>}
        {st.s === 'error' && <Card className="border-steam/40"><p>{st.msg}</p></Card>}
        {st.s === 'ok' && <AnswerView a={st.a} q={st.q} catalog={catalog} books={books} loadImages={loadImages} onCode={onCode} onHome={onHome} />}
      </div>
    </div>
  );
}

function AnswerView({ a, q, catalog, books, loadImages, onCode, onHome }: {
  a: AskAnswer; q: string; catalog: CatalogSnapshot; books: AskBooks; loadImages?: Loader | undefined; onCode: (code: string) => void; onHome: () => void;
}) {
  const s = STATUS[a.status];
  const hasNote = a.blocks.some((b) => b.kind === 'note');
  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <p className="font-bold"><BidiText text={q} /></p>
        <Tag tone={s.tone}>{s.label}</Tag>
      </div>
      {a.status === 'not_in_book' && !hasNote && <Note text="התשובה לא מופיעה בספרים שבאפליקציה. זה נעשה רק לפי נוהל האתר ועל ידי איש מוסמך." />}
      {a.status === 'error' && <Card><p>לא הצלחתי לענות על השאלה הזו. נסה לנסח אחרת, או חפש במסכים הרגילים.</p></Card>}
      {a.status === 'refer' && <Card className="border-accent/50"><p className="font-bold">{REFER_TEXT}</p></Card>}
      {orderBlocks(a.blocks).map((b, k) => {
        if (b.kind === 'note' && b.text === REFER_TEXT) return null;
        const t = b.kind === 'ref' ? bookOf(books, b.ref) : null;
        const view = <BlockView key={k} b={b} catalog={catalog} book={t ? books[t] : books.mmt} loadImages={loadImages} onCode={onCode} onHome={onHome} />;
        return t ? <Book.Provider key={k} value={BOOKS[t]}>{view}</Book.Provider> : view;
      })}
      {(a.status === 'answered' || a.status === 'refer') && (
        <Card className="border-warn/50"><p className="text-sm leading-relaxed">כל עבודה על הדוד, המבער והבקרים נעשית רק על ידי בעל מקצוע מוסמך, לפי נוהל האתר והיצרן.</p></Card>
      )}
      {a.left !== undefined && a.left >= 0 && <p className="text-sm text-mute">נותרו היום <Ltr>{a.left}</Ltr> שאלות.</p>}
    </div>
  );
}

/** Book first, then documented field cases, then the assistant's own assessment: the three never mix. */
function orderBlocks(blocks: AskBlock[]): AskBlock[] {
  const rank = (b: AskBlock) => (b.kind === 'assess' ? 2 : b.kind === 'ref' && b.ref.startsWith('case:') ? 1 : 0);
  return blocks.map((b, i) => ({ b, i })).sort((x, y) => rank(x.b) - rank(y.b) || x.i - y.i).map((x) => x.b);
}

function Note({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-line px-4 py-3 bg-bg/40">
      <div className="text-xs text-mute mb-1">הסבר עוזר, לא מהספר</div>
      <p className="text-slate-300 leading-relaxed"><BidiText text={text} /></p>
    </div>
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

function BlockView({ b, catalog, book, loadImages, onCode, onHome }: {
  b: AskBlock; catalog: CatalogSnapshot; book: HmiCatalog; loadImages?: Loader | undefined; onCode: (code: string) => void; onHome: () => void;
}) {
  if (b.kind === 'note') return <Note text={b.text} />;
  if (b.kind === 'assess') return <Assess text={b.text} />;
  const [kind, ...rest] = b.ref.split(':');
  if (kind === 'step') {
    const n = Number(rest[rest.length - 1]); const gid = rest.slice(0, -1).join(':');
    const g = book.guides?.find((x) => x.id === gid); const step = g?.steps[n - 1];
    if (!g || !step) return null;
    return (
      <Card className="space-y-3">
        <div className="flex items-center justify-between text-sm"><span className="font-bold">{g.titleHe}</span><span className="text-mute">צעד {n} מתוך {g.steps.length}</span></div>
        <div className="flex gap-3 items-start">
          <span className="shrink-0 w-9 h-9 rounded-full bg-accent text-white font-extrabold grid place-items-center">{n}</span>
          <p className="text-lg leading-relaxed"><BidiText text={step.he} /></p>
        </div>
        {step.image && loadImages && SHOW_WITH[step.image] && <BookImage id={SHOW_WITH[step.image]!} load={loadImages} />}
        {step.image && loadImages && <BookImage id={step.image} load={loadImages} />}
        <SourceChip s={{ documentId: g.documentId, section: `§${g.section}`, printedPage: step.page, pdfPage: step.page + (g.pdfPage - g.printedPage), kind: 'code_definition' }} />
      </Card>
    );
  }
  if (kind === 'item') {
    const i = book.items.find((x) => x.id === rest.join(':'));
    if (!i) return null;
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
  if (kind === 'code') {
    const r = catalog.records.find((x) => x.recordId === rest.join(':'));
    if (!r) return null;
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
