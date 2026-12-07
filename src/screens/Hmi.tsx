import { useEffect, useMemo, useState } from 'react';
import type { HmiCatalog, HmiImage, HmiItem, HmiKind } from '../hmi/types';
import { imagePages, searchHmi, showHebrew } from '../hmi/logic';
import { Accordion, Card, Ltr, SafetyNote, SourceChip, Tag, TopBar } from '../ui/parts';

const TABS: [HmiKind, string][] = [['alarm', 'התראות'], ['parameter', 'פרמטרים'], ['page', 'מסכי הפאנל']];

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
  const range = imagePages(cat, i);
  const [st, setSt] = useState<{ s: 'loading' } | { s: 'error' } | { s: 'ok'; v: HmiImage[] }>({ s: 'loading' });
  const [zoom, setZoom] = useState<HmiImage | null>(null);
  useEffect(() => {
    if (!range) return;
    let alive = true; setSt({ s: 'loading' });
    load(range.from, range.to).then((v) => { if (alive) setSt({ s: 'ok', v: range.pick === 'last' ? v.slice(-1) : v }); }).catch(() => { if (alive) setSt({ s: 'error' }); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i.id]);
  if (!range) return null;
  if (st.s === 'loading') return <Card><div className="aspect-[4/3] rounded-xl bg-card2 animate-pulse" /><p className="text-sm text-mute mt-2">טוען צילום מסך מהספר…</p></Card>;
  if (st.s === 'error') return <Card><p className="text-sm text-mute">לא ניתן לטעון את צילום המסך. בדוק חיבור לאינטרנט.</p></Card>;
  if (st.v.length === 0) return null;
  return (
    <Card className="space-y-3">
      <div className="font-bold">{i.kind === 'parameter' ? 'המסך בפאנל שבו נמצא השדה' : i.kind === 'alarm' ? 'מסך ההתראות בפאנל, שבו מופיעה ההתראה' : 'כך זה נראה בפאנל'}</div>
      {st.v.map((im) => (
        <figure key={im.id} className="space-y-1">
          <button type="button" onClick={() => setZoom(im)} className="block w-full rounded-xl overflow-hidden border border-line bg-white" aria-label="הגדלת התמונה">
            <img src={im.src} width={im.width} height={im.height} alt={`צילום מסך מהספר, עמוד ${im.printedPage}`} className="w-full h-auto" loading="lazy" />
          </button>
          <figcaption className="text-[13px] text-mute">מתוך ספר ההפעלה (<Ltr>S2</Ltr>), עמוד מודפס {im.printedPage} / <Ltr>PDF</Ltr> {im.pdfPage}. לחיצה מגדילה.</figcaption>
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

function Detail({ i, onBurner, cat, loadImages }: { i: HmiItem; onBurner: () => void; cat: HmiCatalog; loadImages?: ((from: number, to: number) => Promise<HmiImage[]>) | undefined }) {
  const he = showHebrew(i);
  const src = { documentId: i.documentId, section: i.kind === 'alarm' ? '§6' : i.kind === 'page' ? `§${i.section}` : '§4.7', printedPage: i.printedPage, pdfPage: i.pdfPage, kind: 'code_definition' as const };
  return (
    <div className="space-y-3">
      <Card className={i.status === 'verified' ? 'border-ok/40' : 'border-steam/40'}>
        <div className="flex items-start justify-between gap-2 mb-2"><Title i={i} big /><StatusTag i={i} /></div>
        {i.kind === 'parameter' && <div className="mb-2"><Tag tone="accent">{i.access === 'write' ? 'שדה לכתיבה וקריאה' : 'לקריאה בלבד'}</Tag></div>}
        {he && i.bodyHe && <p className="text-lg leading-relaxed">{i.bodyHe}</p>}
        {(i.bodyEn || i.kind === 'page') && (
          <div className="rounded-xl bg-bg/60 border border-line p-3 mt-2">
            <div className="text-[13px] text-mute mb-1">הנוסח בספר</div>
            {i.kind === 'page' && <Ltr className="font-mono text-sm block font-bold">{i.section} {i.titleEn}</Ltr>}
            {i.bodyEn && <p dir="ltr" className="font-mono text-sm text-left">{i.bodyEn}</p>}
          </div>
        )}
        {i.kind === 'alarm' && (
          <div className="mt-3">
            <div className="font-bold mb-1">מה המערכת עושה</div>
            {he && i.effectHe ? <p>{i.effectHe}</p> : <p dir="ltr" className="font-mono text-sm text-left">{i.effectEn}</p>}
          </div>
        )}
        <div className="mt-3"><SourceChip s={src} /></div>
      </Card>
      {loadImages && <Screens cat={cat} i={i} load={loadImages} />}
      {i.id === 'HMI-AL-21' && (
        <button onClick={onBurner} className="w-full text-start rounded-2xl p-4 bg-card border border-accent/50 hover:border-accent">
          <div className="font-bold">יש קוד בצג של בקר המבער?</div>
          <div className="text-sm text-mute">חפש אותו במודול בקר המבער (<Ltr>LAMTEC</Ltr>).</div>
        </button>
      )}
      {i.kind === 'alarm' && (
        <Card className="border-warn/40">
          <p className="text-sm">ספר הדוד כולל גם הוראות טיפול ושחרור התראה. הן לא מוצגות כאן. כל טיפול בציוד נעשה לפי נוהל האתר ועל ידי איש מוסמך.</p>
        </Card>
      )}
      {i.kind === 'parameter' && i.access === 'write' && (
        <Card className="border-warn/40"><p className="text-sm">האפליקציה לא ממליצה על ערכים. שינוי הגדרה בפאנל נעשה רק על ידי איש מוסמך לפי נוהל האתר.</p></Card>
      )}
    </div>
  );
}

export function Hmi({ catalog, onBack, onBurner, loadImages }: { catalog: HmiCatalog; onBack: () => void; onBurner: () => void; loadImages?: ((from: number, to: number) => Promise<HmiImage[]>) | undefined }) {
  const [tab, setTab] = useState<HmiKind>('alarm');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<HmiItem | null>(null);
  const res = useMemo(() => searchHmi(catalog, q, tab), [catalog, q, tab]);
  const pending = catalog.items.filter((i) => i.status !== 'verified').length;

  if (open) {
    return (
      <div className="enter">
        <TopBar title="בקר HMI" onBack={() => setOpen(null)} />
        <div className="px-4 pt-4 space-y-3"><Detail i={open} onBurner={onBurner} cat={catalog} loadImages={loadImages} /><SafetyNote /></div>
      </div>
    );
  }

  return (
    <div className="enter">
      <TopBar title="בקר HMI" onBack={onBack} />
      <div className="px-4 pt-4 space-y-3">
        <p className="text-sm text-mute">לוח ההפעלה של הדוד: <Ltr>Weintek MT8090XE</Ltr> + <Ltr>PLC</Ltr>, לפי ספר ההפעלה של <Ltr>UNICAL DE 3 8000</Ltr>.</p>
        {pending > 0 && <p className="text-[13px] text-steam">{pending} תרגומים עדיין לא אושרו על ידי מני, ומסומנים כך. הנוסח מהספר מופיע מתחת לכל הסבר.</p>}
        <div role="tablist" className="grid grid-cols-3 gap-1 bg-card border border-line rounded-2xl p-1">
          {TABS.map(([k, label]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
              className={`min-h-11 rounded-xl text-sm font-bold ${tab === k ? 'bg-accent text-white' : 'text-mute'}`}>{label}</button>
          ))}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="חיפוש ב־HMI"
          placeholder={tab === 'alarm' ? 'מילה מההודעה בפאנל, למשל WATER LEVEL' : 'חיפוש לפי שם'}
          className="w-full h-12 px-4 rounded-xl bg-card border border-line outline-none focus:border-accent" />
        {res.kind === 'refer' ? (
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
                  <div className="text-[13px] text-mute mt-1">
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
