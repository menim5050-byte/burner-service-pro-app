import { Fragment, createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { HmiCatalog, HmiGuide, HmiImage, HmiItem, HmiKind } from '../hmi/types';
import { imagePages, searchHmi, showHebrew } from '../hmi/logic';
import { HMI_BOOK, SCREEN_NAMES, SHOW_WITH, type BookConfig } from '../hmi/screens';
import { Accordion, Btn, Card, Ltr, SafetyNote, SourceChip, Tag, TopBar } from '../ui/parts';

type Tab = HmiKind | 'guide';
const tabs = (b: BookConfig): [Tab, string][] => [['guide', 'איך עושים'], ['alarm', b.alarmTab], ['parameter', b.parameterTab ?? 'פרמטרים'], ['page', b.doc === 'S2' ? 'מסכים' : 'פרקים']];
/** The book this screen shows (boiler panel S2 or Siemens RWF55 S4). */
export const Book = createContext<BookConfig>(HMI_BOOK);
type Loader = (from: number, to: number) => Promise<HmiImage[]>;

/** Hebrew text with English panel words isolated left-to-right, so a line like "the field WORKING WATER LEVEL SETPOINT" keeps its order. */
const LATIN_RUN = /((?<![\d.,A-Za-z])\d+(?:[.,]\d+)?(?:\s?[-–]\s?\d+(?:[.,]\d+)?)?\s?(?:mA|mbar|bar[ag]?|kPa|Pa|kW|°C|Hz|ppm|VAC|VDC|V|mm|%)(?![A-Za-z])|(?:[A-Za-z][\w+\-/()]*(?:\.\d+)?)(?:[ ]+(?:[A-Za-z0-9][\w+\-/()]*(?:\.\d+)?|=[ ][-−]?\d+(?:[.,]\d+)?(?![\w\-.,]*\d|-)|=[ ][A-Za-z]\w*|[+\-−/]))*)/g;
export function BidiText({ text }: { text: string }) {
  return <>{text.split(LATIN_RUN).map((part, k) => {
    if (k % 2 === 0) return part;
    // The bracket that closes a Hebrew "(TSS)" belongs to the Hebrew line; inside the run it would be drawn as "((TSS".
    let end = part.length;
    const opens = (part.match(/\(/g) ?? []).length;
    for (let n = (part.match(/\)/g) ?? []).length; n > opens && part[end - 1] === ')'; n--) end--;
    return <Fragment key={k}><bdi dir="ltr">{part.slice(0, end)}</bdi>{part.slice(end)}</Fragment>;
  })}</>;
}

/** Own words, not the book's: such a line is shown apart from the book text. */
const NOT_BOOK = /^(?:הסבר שלנו|ניסיון שטח) \(לא מהספר\)/;
/** Guide opening: one labelled line per paragraph ("מה זה: …", "למה זה משמש: …"); lines that are not from the book get their own frame. */
export function GuideIntro({ text }: { text: string }) {
  return (
    <div className="space-y-3">
      {text.split('\n').filter((l) => l.trim()).map((l, k) => {
        const m = /^([^:]{2,40}):\s+(.+)$/.exec(l);
        const own = NOT_BOOK.test(l);
        return (
          <div key={k} className={own ? 'rounded-xl border border-steam/50 bg-steam/5 p-3' : ''}>
            {m && <p className={`font-bold ${own ? 'text-steam text-sm' : 'text-blue-300'}`}><BidiText text={m[1]!} /></p>}
            <p className={own ? 'leading-relaxed' : 'text-lg leading-relaxed'}><BidiText text={m ? m[2]! : l} /></p>
          </div>
        );
      })}
    </div>
  );
}

/** One book screenshot by id, with its panel name and page. Tap to enlarge. */
export function BookImage({ id, load }: { id: string; load: Loader }) {
  const book = useContext(Book);
  const [st, setSt] = useState<{ s: 'loading' } | { s: 'error' } | { s: 'ok'; im: HmiImage | null }>({ s: 'loading' });
  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    let alive = true; setSt({ s: 'loading' });
    load(1, 999).then((v) => { if (alive) setSt({ s: 'ok', im: v.find((m) => m.id === id) ?? null }); }).catch(() => { if (alive) setSt({ s: 'error' }); });
    return () => { alive = false; };
  }, [id, load]);
  if (st.s === 'loading') return <div className="aspect-[4/3] rounded-xl bg-card2 animate-pulse" />;
  if (st.s === 'error') return <p className="text-sm text-mute">לא ניתן לטעון את צילום המסך. בדוק חיבור לאינטרנט.</p>;
  if (!st.im) return null;
  const im = st.im;
  return (
    <figure className="space-y-1">
      {SCREEN_NAMES[im.id] && <div className="text-sm font-semibold">{SCREEN_NAMES[im.id]}</div>}
      <button type="button" onClick={() => setZoom(true)} className="block w-full rounded-xl overflow-hidden border border-line bg-white" aria-label="הגדלת התמונה">
        <img src={im.src} width={im.width} height={im.height} alt={`צילום מסך מהספר, עמוד ${im.printedPage}`} className="w-full h-auto" />
      </button>
      <figcaption data-noread className="text-sm text-mute">מתוך הספר (<Ltr>{book.doc}</Ltr>), עמוד <Ltr>{im.printedPage}</Ltr>. לחיצה מגדילה.</figcaption>
      {zoom && (
        <div className="fixed inset-0 z-50 bg-black/90 flex flex-col" onClick={() => setZoom(false)} role="dialog" aria-label="תמונה מוגדלת">
          <div className="p-3 text-left"><button type="button" className="text-white text-lg px-3 py-1 rounded-lg bg-white/10">סגור ✕</button></div>
          <div className="flex-1 overflow-auto"><img src={im.src} alt="" className="min-w-[160%] sm:min-w-0 sm:w-full h-auto" /></div>
        </div>
      )}
    </figure>
  );
}

/** The whole book page as a picture (with every small picture and key on it). Arrows flip through the book. Tap to enlarge. */
function BookPage({ page }: { page: number }) {
  const book = useContext(Book);
  const [p, setP] = useState(page);
  const [zoom, setZoom] = useState(false);
  useEffect(() => { setP(page); }, [page]);
  const src = `${import.meta.env.BASE_URL ?? './'}${book.pageFile(p)}`;
  return (
    <figure data-noread className="space-y-2 rounded-xl border border-line bg-bg/60 p-2">
      <div className="flex items-center justify-between gap-2">
        {!book.singlePages && <button type="button" disabled={p <= (book.firstPage ?? 1)} onClick={() => setP(p - 1)} className="px-3 py-1 rounded-lg bg-card2 disabled:opacity-40" aria-label="העמוד הקודם בספר">→</button>}
        <div className="text-sm font-semibold text-center">העמוד בספר: עמוד <Ltr>{p}</Ltr>{p !== page && <span className="text-mute"> (הצעד מפנה לעמוד <Ltr>{page}</Ltr>)</span>}</div>
        {!book.singlePages && <button type="button" disabled={p >= book.pages} onClick={() => setP(p + 1)} className="px-3 py-1 rounded-lg bg-card2 disabled:opacity-40" aria-label="העמוד הבא בספר">←</button>}
      </div>
      <button type="button" onClick={() => setZoom(true)} className="block w-full rounded-lg overflow-hidden bg-white" aria-label="הגדלת עמוד הספר">
        <img src={src} width={1000} height={1414} alt={`עמוד ${p} בספר ${book.doc}`} className="w-full h-auto" loading="lazy" />
      </button>
      <figcaption data-noread className="text-sm text-mute">כל העמוד מהספר (<Ltr>{book.doc}</Ltr>), עם כל התמונות והמקשים שבו. לחיצה מגדילה{book.singlePages ? '.' : ', החצים מדפדפים.'}</figcaption>
      {zoom && (
        <div className="fixed inset-0 z-50 bg-black/90 flex flex-col" onClick={() => setZoom(false)} role="dialog" aria-label="עמוד מוגדל">
          <div className="p-3 text-left"><button type="button" className="text-white text-lg px-3 py-1 rounded-lg bg-white/10">סגור ✕</button></div>
          <div className="flex-1 overflow-auto"><img src={src} alt="" className="min-w-[180%] sm:min-w-0 sm:w-full h-auto" /></div>
        </div>
      )}
    </figure>
  );
}

/** Step-by-step guide: intro and warning, then one step per screen with its book screenshot. */
function GuideView({ g, load, onClose }: { g: HmiGuide; load?: Loader | undefined; onClose: () => void }) {
  const [n, setN] = useState(-1); // -1 = intro
  const total = g.steps.length;
  const go = (k: number) => { setN(k); window.scrollTo(0, 0); };
  const src = (page: number) => ({ documentId: g.documentId, section: `§${g.section}`, printedPage: page, pdfPage: page + (g.pdfPage - g.printedPage), kind: 'code_definition' as const });
  if (n < 0) {
    return (
      <div className="space-y-3">
        <Card className={g.status === 'verified' ? 'border-ok/40' : 'border-steam/40'}>
          <div className="flex items-start justify-between gap-2 mb-2">
            <span className="text-xl font-extrabold">{g.titleHe}</span>
            {g.status === 'verified' ? <Tag tone="ok">אומת</Tag> : <Tag tone="steam">מדריך חדש, טרם נבדק</Tag>}
          </div>
          <GuideIntro text={g.introHe} />
          <p className="text-sm text-mute mt-2">בספר: <Ltr>§{g.section} {g.titleEn}</Ltr></p>
          <div className="mt-3"><SourceChip s={src(g.printedPage)} /></div>
        </Card>
        {g.warningHe && <Card className="border-warn/50"><p className="font-bold mb-1">לפני שמתחילים</p><p className="text-sm leading-relaxed"><BidiText text={g.warningHe} /></p></Card>}
        <Btn onClick={() => go(0)} className="w-full">התחל: {total} צעדים</Btn>
      </div>
    );
  }
  if (n >= total) {
    return (
      <div className="space-y-3">
        <Card className="border-ok/40"><p className="text-xl font-extrabold mb-1">סיימת את המדריך</p><p>{g.titleHe}</p></Card>
        <Btn onClick={() => go(0)} kind="soft" className="w-full">חזרה לצעד הראשון</Btn>
        <Btn onClick={onClose} className="w-full">חזרה לרשימת המדריכים</Btn>
      </div>
    );
  }
  const st = g.steps[n]!;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm"><span className="font-bold">{g.titleHe}</span><span className="text-mute">צעד {n + 1} מתוך {total}</span></div>
      <div className="h-1.5 rounded-full bg-card2 overflow-hidden"><div className="h-full bg-accent" style={{ width: `${((n + 1) / total) * 100}%` }} /></div>
      <Card className={`space-y-3 ${st.field ? 'border-steam/60' : ''}`}>
        {st.field && <div><Tag tone="steam">מניסיון השטח, לא מהספר</Tag></div>}
        <div className="flex gap-3 items-start">
          <span className={`shrink-0 w-9 h-9 rounded-full ${st.field ? 'bg-steam' : 'bg-accent'} text-white font-extrabold grid place-items-center`}>{n + 1}</span>
          <p className="text-lg leading-relaxed"><BidiText text={st.he} /></p>
        </div>
        {st.en && (
          <div data-noread className="rounded-xl bg-bg/60 border border-line p-3">
            <div className="text-sm text-mute mb-1">הנוסח בספר</div>
            <p dir="ltr" className="font-mono text-sm text-left">{st.en}</p>
          </div>
        )}
        {st.image && load && SHOW_WITH[st.image] && <BookImage id={SHOW_WITH[st.image]!} load={load} />}
        {st.image && load && <BookImage id={st.image} load={load} />}
        {st.field
          ? <p className="text-sm text-mute">ניסיון שטח של מני מהדוד. הספר לא מתאר את הצעד הזה.</p>
          : <><BookPage page={st.page} /><SourceChip s={src(st.page)} /></>}
      </Card>
      <div className="grid grid-cols-2 gap-2">
        <Btn onClick={() => go(n - 1)} kind="soft">הקודם</Btn>
        <Btn onClick={() => go(n + 1)}>{n + 1 === total ? 'סיום' : 'הבא'}</Btn>
      </div>
    </div>
  );
}

function Title({ i, big }: { i: HmiItem; big?: boolean }) {
  return showHebrew(i)
    ? <span className={big ? 'text-xl font-extrabold' : 'font-bold'}>{i.titleHe}</span>
    : <Ltr className={`${big ? 'text-lg font-extrabold' : 'font-bold'} break-words`}>{i.titleEn}</Ltr>;
}

function StatusTag({ i }: { i: HmiItem }) {
  return i.status === 'verified' ? <Tag tone="ok">אומת</Tag> : <Tag tone="steam">תרגום, טרם אושר</Tag>;
}

/** Screenshots of the panel from the book, with page. Tap to enlarge. */
function Screens({ cat, i, load }: { cat: HmiCatalog; i: HmiItem; load: (from: number, to: number) => Promise<HmiImage[]> }) {
  const book = useContext(Book);
  const range = imagePages(cat, i);
  const [st, setSt] = useState<{ s: 'loading' } | { s: 'error' } | { s: 'ok'; v: HmiImage[] }>({ s: 'loading' });
  const [zoom, setZoom] = useState<HmiImage | null>(null);
  useEffect(() => {
    if (!range) return;
    let alive = true; setSt({ s: 'loading' });
    load(range.from, range.to).then((v) => { if (alive) setSt({ s: 'ok', v: range.ids ? range.ids.flatMap((id) => v.filter((m) => m.id === id)) : v.filter((m) => m.id.startsWith(`${book.doc}-`)) }); }).catch(() => { if (alive) setSt({ s: 'error' }); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i.id]);
  if (!range) return null;
  if (st.s === 'loading') return <Card><div className="aspect-[4/3] rounded-xl bg-card2 animate-pulse" /><p data-noread className="text-sm text-mute mt-2">טוען צילום מסך מהספר…</p></Card>;
  if (st.s === 'error') return <Card><p className="text-sm text-mute">לא ניתן לטעון את צילום המסך. בדוק חיבור לאינטרנט.</p></Card>;
  if (st.v.length === 0) return null;
  return (
    <Card className="space-y-3">
      <div className="font-bold">{book.doc !== 'S2' ? 'התמונות מהספר לנושא הזה' : i.kind === 'parameter' ? 'המסך בפאנל שבו נמצא השדה' : i.kind === 'alarm' ? 'המסכים בפאנל שקשורים להתראה' : 'כך זה נראה בפאנל'}</div>
      {st.v.map((im) => (
        <figure key={im.id} className="space-y-1">
          {SCREEN_NAMES[im.id] && <div className="text-sm font-semibold">{SCREEN_NAMES[im.id]}</div>}
          <button type="button" onClick={() => setZoom(im)} className="block w-full rounded-xl overflow-hidden border border-line bg-white" aria-label="הגדלת התמונה">
            <img src={im.src} width={im.width} height={im.height} alt={`צילום מסך מהספר, עמוד ${im.printedPage}`} className="w-full h-auto" loading="lazy" />
          </button>
          <figcaption data-noread className="text-sm text-mute">מתוך הספר (<Ltr>{book.doc}</Ltr>), עמוד מודפס {im.printedPage} / <Ltr>PDF</Ltr> {im.printedPage + (book.pdfOffset ?? 0)}. לחיצה מגדילה.</figcaption>
        </figure>
      ))}
      {zoom && (
        <div className="fixed inset-0 z-50 bg-black/90 flex flex-col" onClick={() => setZoom(null)} role="dialog" aria-label="תמונה מוגדלת">
          <div className="p-3 text-left"><button type="button" className="text-white text-lg px-3 py-1 rounded-lg bg-white/10">סגור ✕</button></div>
          <div className="flex-1 overflow-auto"><img src={zoom.src} alt="" className="min-w-[160%] sm:min-w-0 sm:w-full h-auto" /></div>
        </div>
      )}
    </Card>
  );
}

export function Detail({ i, onBurner, cat, loadImages }: { i: HmiItem; onBurner: () => void; cat: HmiCatalog; loadImages?: ((from: number, to: number) => Promise<HmiImage[]>) | undefined }) {
  const book = useContext(Book);
  const he = showHebrew(i);
  const sec = i.kind === 'page' ? `§${i.section}` : book.sectionOf ? book.sectionOf(i) : book.doc === 'S2' ? (i.kind === 'alarm' ? '§6' : '§4.7')
    : i.kind === 'alarm' ? (i.printedPage === 76 ? '§13' : '§6.1') : i.id.startsWith('RWF-PA') ? '§7' : '§8';
  const src = { documentId: i.documentId, section: sec, printedPage: i.printedPage, pdfPage: i.pdfPage, kind: 'code_definition' as const };
  return (
    <div className="space-y-3">
      <Card className={i.status === 'verified' ? 'border-ok/40' : 'border-steam/40'}>
        <div className="flex items-start justify-between gap-2 mb-2"><Title i={i} big /><StatusTag i={i} /></div>
        {i.kind === 'parameter' && <div className="mb-2"><Tag tone="accent">{i.access === 'write' ? 'שדה לכתיבה וקריאה' : 'לקריאה בלבד'}</Tag></div>}
        {he && i.bodyHe && <p className="text-lg leading-relaxed whitespace-pre-line"><BidiText text={i.bodyHe} /></p>}
        {(i.bodyEn || i.kind === 'page') && (i.bodyEn.length > 500 ? (
          // Long book text (e.g. RWF55 §9.1, full chapter): folded so the Hebrew stays readable on the phone.
          <details data-noread={he ? true : undefined} className="rounded-xl bg-bg/60 border border-line p-3 mt-2">
            <summary className="text-sm text-mute cursor-pointer">הנוסח בספר (לחיצה פותחת)</summary>
            {i.kind === 'page' && <Ltr className="font-mono text-sm block font-bold mt-1">{i.section} {i.titleEn}</Ltr>}
            <p dir="ltr" className="font-mono text-sm text-left whitespace-pre-line">{i.bodyEn}</p>
          </details>
        ) : (
          <div data-noread={he ? true : undefined} className="rounded-xl bg-bg/60 border border-line p-3 mt-2">
            <div className="text-sm text-mute mb-1">הנוסח בספר</div>
            {i.kind === 'page' && <Ltr className="font-mono text-sm block font-bold">{i.section} {i.titleEn}</Ltr>}
            {i.bodyEn && <p dir="ltr" className="font-mono text-sm text-left whitespace-pre-line">{i.bodyEn}</p>}
          </div>
        ))}
        {i.kind === 'alarm' && (
          <div className="mt-3">
            <div className="font-bold mb-1">{book.effectLabel}</div>
            {he && i.effectHe ? <p>{i.effectHe}</p> : <p dir="ltr" className="font-mono text-sm text-left">{i.effectEn}</p>}
          </div>
        )}
        <div className="mt-3"><SourceChip s={src} /></div>
      </Card>
      {i.kind === 'page' && he && i.effectHe && (
        <Card className="border-steam/50">
          <div className="font-bold">הסבר מקצועי כללי</div>
          <p className="text-sm text-steam mb-2">לא מהספר ולא של היצרן: הסבר של האפליקציה. מה שכתוב בספר מופיע למעלה.</p>
          <p className="leading-relaxed whitespace-pre-line"><BidiText text={i.effectHe} /></p>
        </Card>
      )}
      {loadImages && <Screens cat={cat} i={i} load={loadImages} />}
      <Card><BookPage page={i.printedPage} /></Card>
      {i.id === 'HMI-AL-21' && (
        <button onClick={onBurner} className="w-full text-start rounded-2xl p-4 bg-card border border-accent/50 hover:border-accent">
          <div className="font-bold">יש קוד בצג של בקר המבער?</div>
          <div className="text-sm text-mute">חפש אותו במודול בקר המבער (<Ltr>LAMTEC</Ltr>).</div>
        </button>
      )}
      {i.kind === 'alarm' && (
        <Card className="border-warn/40">
          <p className="text-sm">{book.alarmNote}</p>
        </Card>
      )}
      {i.kind === 'parameter' && i.access === 'write' && (
        <Card className="border-warn/40"><p className="text-sm">האפליקציה לא ממליצה על ערכים. שינוי הגדרה בציוד נעשה רק על ידי איש מוסמך לפי נוהל האתר.</p></Card>
      )}
    </div>
  );
}

export function Hmi(props: { catalog: HmiCatalog; onBack: () => void; onBurner: () => void; loadImages?: ((from: number, to: number) => Promise<HmiImage[]>) | undefined; book?: BookConfig }) {
  const book = props.book ?? HMI_BOOK;
  return <Book.Provider value={book}><BookModule {...props} book={book} /></Book.Provider>;
}

function BookModule({ catalog, onBack, onBurner, loadImages, book }: { catalog: HmiCatalog; onBack: () => void; onBurner: () => void; loadImages?: ((from: number, to: number) => Promise<HmiImage[]>) | undefined; book: BookConfig }) {
  const guides = catalog.guides ?? [];
  const [tab, setTab] = useState<Tab>(guides.length ? 'guide' : 'alarm');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<HmiItem | null>(null);
  const [guide, setGuide] = useState<HmiGuide | null>(null);
  const res = useMemo(() => searchHmi(catalog, q, tab === 'guide' ? 'alarm' : tab), [catalog, q, tab]);
  const guideHits = useMemo(() => {
    const w = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return guides.filter((g) => w.every((x) => `${g.titleHe} ${g.titleEn} ${g.introHe}`.toLowerCase().includes(x)));
  }, [guides, q]);

  if (guide) {
    return (
      <div className="enter">
        <TopBar title="איך עושים" onBack={() => setGuide(null)} />
        <div className="px-4 pt-4 space-y-3"><GuideView key={guide.id} g={guide} load={loadImages} onClose={() => setGuide(null)} /><SafetyNote /></div>
      </div>
    );
  }
  const pending = catalog.items.filter((i) => i.status !== 'verified').length;

  if (open) {
    return (
      <div className="enter">
        <TopBar title={book.title} onBack={() => setOpen(null)} />
        <div className="px-4 pt-4 space-y-3"><Detail i={open} onBurner={onBurner} cat={catalog} loadImages={loadImages} /><SafetyNote /></div>
      </div>
    );
  }

  return (
    <div className="enter">
      <TopBar title={book.title} onBack={onBack} />
      <div className="px-4 pt-4 space-y-3">
        <p className="text-sm text-mute"><BidiText text={book.intro} /></p>
        {pending > 0 && <p className="text-sm text-steam">{pending} תרגומים עדיין לא אושרו על ידי מני, ומסומנים כך. הנוסח מהספר מופיע מתחת לכל הסבר.</p>}
        <div role="tablist" className="grid grid-cols-4 gap-1 bg-card border border-line rounded-2xl p-1">
          {tabs(book).map(([k, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={`min-h-11 rounded-xl text-sm font-bold ${tab === k ? 'bg-accent text-white' : 'text-mute'}`}>{label}</button>
          ))}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} aria-label={book.searchLabel}
          placeholder={tab === 'guide' ? book.guidePlaceholder : tab === 'alarm' ? book.alarmPlaceholder : 'חיפוש לפי שם'}
          className="w-full h-12 px-4 rounded-xl bg-card border border-line outline-none focus:border-accent" />
        {tab === 'guide' ? (
          guideHits.length === 0 ? <Card><p className="text-mute">לא נמצא מדריך מתאים. נסה מילה אחרת.</p></Card> : (
            <ul className="space-y-2">
              {guideHits.map((g) => (
                <li key={g.id}>
                  <button onClick={() => { setGuide(g); window.scrollTo(0, 0); }} className="w-full text-start bg-card border border-line rounded-xl px-4 py-3 hover:border-accent">
                    <div className="flex items-start justify-between gap-2"><span className="font-bold">{g.titleHe}</span>{g.status === 'verified' ? <Tag tone="ok">אומת</Tag> : <Tag tone="steam">טרם נבדק</Tag>}</div>
                    <div className="text-sm text-mute mt-1">{g.steps.length} צעדים · עמוד <Ltr>{g.printedPage}</Ltr></div>
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : res.kind === 'refer' ? (
          <Card className="border-warn/50 space-y-1">
            <p className="font-bold">בקשה לפעולה בציוד</p>
            <p className="text-sm">האפליקציה לא מנחה לאפס, לגשר או לשנות הגדרות. פנה לאיש מוסמך ופעל לפי נוהל האתר. אפשר לתעד את האירוע ביומן.</p>
          </Card>
        ) : res.items.length === 0 ? (
          <Card><p className="text-mute">לא נמצא פריט מתאים. נסה מילה אחרת מההודעה, כפי שהיא כתובה בפאנל.</p></Card>
        ) : (
          <ul className="space-y-2">
            {res.items.map((i) => (
              <li key={i.id}>
                <button onClick={() => { setOpen(i); window.scrollTo(0, 0); }} className="w-full text-start bg-card border border-line rounded-xl px-4 py-3 hover:border-accent">
                  <div className="flex items-start justify-between gap-2"><Title i={i} /><StatusTag i={i} /></div>
                  <div className="text-sm text-mute mt-1">
                    {i.kind === 'page' && <><Ltr>{i.section}</Ltr> · </>}
                    {i.kind === 'parameter' && (i.access === 'write' ? 'כתיבה וקריאה · ' : 'קריאה בלבד · ')}
                    עמוד <Ltr>{i.printedPage}</Ltr>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
        {catalog.gaps.length > 0 && (
          <Accordion title="פערים בספר">
            <ul className="list-disc ps-5 space-y-1">{catalog.gaps.map((g) => <li key={g}>{g}</li>)}</ul>
          </Accordion>
        )}
        <SafetyNote />
      </div>
    </div>
  );
}
