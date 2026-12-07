import { useMemo, useState } from 'react';
import type { HmiCatalog, HmiItem, HmiKind } from '../hmi/types';
import { searchHmi, showHebrew } from '../hmi/logic';
import { Accordion, Card, Ltr, SafetyNote, SourceChip, Tag, TopBar } from '../ui/parts';

const TABS: [HmiKind, string][] = [['alarm', 'התראות'], ['parameter', 'פרמטרים'], ['page', 'מסכי הפאנל']];

function Title({ i, big }: { i: HmiItem; big?: boolean }) {
  return showHebrew(i)
    ? <span className={big ? 'text-xl font-extrabold' : 'font-bold'}>{i.titleHe}</span>
    : <Ltr className={`${big ? 'text-lg font-extrabold' : 'font-bold'} break-words`}>{i.titleEn}</Ltr>;
}

function StatusTag({ i }: { i: HmiItem }) {
  return i.status === 'verified' ? <Tag tone="ok">אומת</Tag> : <Tag tone="steam">ממתין לאימות</Tag>;
}

function Detail({ i, onBurner }: { i: HmiItem; onBurner: () => void }) {
  const he = showHebrew(i);
  const src = { documentId: i.documentId, section: i.kind === 'alarm' ? '§6' : i.kind === 'page' ? `§${i.section}` : '§4.7', printedPage: i.printedPage, pdfPage: i.pdfPage, kind: 'code_definition' as const };
  return (
    <div className="space-y-3">
      <Card className={i.status === 'verified' ? 'border-ok/40' : 'border-steam/40'}>
        <div className="flex items-start justify-between gap-2 mb-2"><Title i={i} big /><StatusTag i={i} /></div>
        {i.kind === 'parameter' && <div className="mb-2"><Tag tone="accent">{i.access === 'write' ? 'שדה לכתיבה וקריאה' : 'לקריאה בלבד'}</Tag></div>}
        {he && i.bodyHe && <p className="text-lg leading-relaxed">{i.bodyHe}</p>}
        {!he && i.status !== 'verified' && <p className="text-sm text-steam mb-2">ההסבר בעברית עדיין לא אושר. מוצג הנוסח מהספר.</p>}
        {(i.bodyEn || i.kind === 'page') && (
          <div className="rounded-xl bg-bg/60 border border-line p-3 mt-2">
            <div className="text-[13px] text-mute mb-1">הנוסח בספר</div>
            {i.kind === 'page' ? <Ltr className="font-mono text-sm block">{i.section} {i.titleEn}</Ltr> : <p dir="ltr" className="font-mono text-sm text-left">{i.bodyEn}</p>}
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

export function Hmi({ catalog, onBack, onBurner }: { catalog: HmiCatalog; onBack: () => void; onBurner: () => void }) {
  const [tab, setTab] = useState<HmiKind>('alarm');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<HmiItem | null>(null);
  const res = useMemo(() => searchHmi(catalog, q, tab), [catalog, q, tab]);
  const pending = catalog.items.filter((i) => i.status !== 'verified').length;

  if (open) {
    return (
      <div className="enter">
        <TopBar title="בקר HMI" onBack={() => setOpen(null)} />
        <div className="px-4 pt-4 space-y-3"><Detail i={open} onBurner={onBurner} /><SafetyNote /></div>
      </div>
    );
  }

  return (
    <div className="enter">
      <TopBar title="בקר HMI" onBack={onBack} />
      <div className="px-4 pt-4 space-y-3">
        <p className="text-sm text-mute">לוח ההפעלה של הדוד: <Ltr>Weintek MT8090XE</Ltr> + <Ltr>PLC</Ltr>, לפי ספר ההפעלה של <Ltr>UNICAL DE 3 8000</Ltr>.</p>
        {pending > 0 && <p className="text-[13px] text-steam">{pending} פריטים ממתינים לאימות. עד האימות מוצג הנוסח האנגלי מהספר עם מספר העמוד.</p>}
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
