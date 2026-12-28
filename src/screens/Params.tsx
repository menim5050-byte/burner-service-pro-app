import { useState } from 'react';
import type { BookParam } from '../engine/types';
import { isolateLatin } from './FieldCases';
import { Accordion, Card, Ltr, SafetyNote, SourceChip, TopBar } from '../ui/parts';

/** Pictures of the LAMTEC book (S3), by printed page. Each parameter shows only the figure its own times or settings appear in. */
export const FIGURES: Record<number, { title: string; w: number; h: number }> = {
  58: { title: 'תרשים 8-1: ויסות לפי תנאי מזג האוויר', w: 806, h: 482 },
  60: { title: 'תרשים 8-2: רצף ההתנעה', w: 990, h: 560 },
  63: { title: 'תרשים 8-3: תחום הוויסות', w: 1151, h: 428 },
  100: { title: 'תרשים 10-3: רצף הפעולה בגז, עם מבער הצתה', w: 1726, h: 1025 },
  101: { title: 'תרשים 10-4: רצף הפעולה בגז, בלי מבער הצתה', w: 1723, h: 1108 },
  102: { title: 'תרשים 10-5: רצף הפעולה בשמן, עם מבער הצתה', w: 1717, h: 1102 },
  103: { title: 'תרשים 10-6: רצף הפעולה בשמן, בלי מבער הצתה', w: 1720, h: 1168 },
};
export const PARAM_FIGURES: Record<string, number[]> = {
  774: [103, 102], 775: [101, 100], 778: [102], 779: [103, 102], 780: [100], 781: [101, 100], 782: [103, 102, 101, 100], 783: [100],
  785: [101, 100], 786: [101, 100], 788: [101, 100], 789: [101, 100], 791: [60], 792: [60], 793: [60],
  796: [63, 58], 797: [58, 63], 798: [63, 58], 799: [58, 63], 800: [58], 801: [58],
};

/** Names the technician's software shows for parameters the book never mentions. */
const NOT_IN_BOOK: [string, string][] = [['794', 'Ext. output limit'], ['795', 'Soft-stop time -> burner run-on']];

/** "P783", "p 783", "פרמטר 783": a parameter, not a display code (791 to 793 exist as both). */
export const isParamQuery = (raw: string) => /^\s*(?:p|פרמטר)\s*\.?\s*\d{1,3}\s*$/i.test(raw);

/** The number, when only a number was typed ("783", "P783"); a name with a digit ("נקודת עבודה 1") is searched as words. */
const paramNumber = (q: string) => /^\s*(?:p|פרמטר)?\s*\.?\s*(\d+)\s*$/i.exec(q)?.[1];

/** By number when a number was typed, otherwise by words of the name (Hebrew or English). */
export function searchParams(params: BookParam[], q: string): BookParam[] {
  const digits = paramNumber(q);
  if (digits) return params.filter((p) => p.no.startsWith(digits));
  const ws = q.toLowerCase().split(/\s+/).filter(Boolean);
  return params.filter((p) => { const hay = `${p.book?.titleHe ?? ''} ${p.book?.titleEn ?? ''} ${p.book?.he ?? ''}`.toLowerCase(); return ws.every((w) => hay.includes(w)); });
}

function Figure({ page }: { page: number }) {
  const [zoom, setZoom] = useState(false);
  const f = FIGURES[page]!;
  const src = `${import.meta.env.BASE_URL ?? './'}lamtec-images/S3-p${String(page).padStart(3, '0')}.webp`;
  return (
    <figure className="space-y-1 rounded-xl border border-line bg-bg/60 p-2">
      <button type="button" onClick={() => setZoom(true)} className="block w-full rounded-lg overflow-hidden bg-white" aria-label={`הגדלת ${f.title}`}>
        <img src={src} width={f.w} height={f.h} alt={f.title} className="w-full h-auto" loading="lazy" />
      </button>
      <figcaption className="text-mute">{f.title} (עמוד <Ltr>{page}</Ltr>). לחיצה מגדילה.</figcaption>
      {zoom && (
        <div className="fixed inset-0 z-50 bg-black/90 flex flex-col" onClick={() => setZoom(false)} role="dialog" aria-label="תרשים מוגדל">
          <div className="p-3 text-left"><button type="button" className="text-white text-lg px-3 py-1 rounded-lg bg-white/10">סגור ✕</button></div>
          <div dir="ltr" className="flex-1 overflow-auto"><img src={src} alt="" className="min-w-[260%] sm:min-w-0 sm:w-full h-auto bg-white" /></div>
        </div>
      )}
    </figure>
  );
}

/** One parameter from the book, with its page and its figure. Used under the fault codes and on the parameters screen. */
export function ParamCard({ p }: { p: BookParam }) {
  const b = p.book!;
  const range = [b.min !== null && `מינימום ${b.min}`, b.max !== null && `מקסימום ${b.max}`, b.def !== null && `ברירת מחדל ${b.def}`].filter(Boolean).join(' · ');
  return (
    <Accordion title={`פרמטר ${p.no}${b.titleHe ? ` – ${b.titleHe}` : ''}`}>
      {range ? <div className="text-mute">ערכים לפי הספר: <bdi>{range}</bdi></div>
        : <p className="text-steam">חסר בספר: אין לפרמטר הזה שורה משלו עם טווח וברירת מחדל.{b.titleHe && ' השם לקוח מתוכנת הטכנאי.'} זה מה שהספר כותב בנושא:</p>}
      <ul className="space-y-2">
        {b.he.split(/\r?\n/).map((l, i) => <li key={i} className="leading-relaxed">{isolateLatin(l)}</li>)}
      </ul>
      {p.no === '787' && <p className="text-steam">הערה שלנו, לא מהספר: בשורת הערך 0 כתוב בספר <Ltr>"maintenance mode on"</Ltr>, אבל בעמוד <Ltr>99</Ltr> כתוב להחזיר ל־0 בסיום הכיוון. הספר לא מיישב את הסתירה, ולכן צריך לברר את המשמעות עם שירות מורשה.</p>}
      {p.no === '779' && <p className="text-steam">הערה שלנו, לא מהספר: בעמוד <Ltr>151</Ltr> כתוב 4 שניות, ובמקרא בעמוד <Ltr>104</Ltr> כתוב 5 שניות (עם מבער הצתה). הספר לא מסביר את ההבדל.</p>}
      {p.no === '780' && <p className="text-steam">הערה שלנו, לא מהספר: בעמוד <Ltr>151</Ltr> כתוב 3 שניות לגז, ובמקרא בעמוד <Ltr>104</Ltr> כתוב 4 שניות בלי לציין דלק. הספר לא מסביר את ההבדל.</p>}
      <SourceChip s={b.source} />
      {(PARAM_FIGURES[p.no] ?? []).map((n) => <Figure key={n} page={n} />)}
      <p className="text-red-300">לטכנאי מוסמך בלבד, לפי נוהל האתר. האפליקציה לא ממליצה לשנות פרמטר.</p>
      <Accordion title="הנוסח בספר (אנגלית)">
        <div dir="ltr" className="font-mono text-left whitespace-pre-line">{b.titleEn ? `P ${p.no}: ${b.titleEn}\n` : ''}{b.en.replace(/\r/g, '')}</div>
      </Accordion>
    </Accordion>
  );
}

/** The LAMTEC parameters as the technician's PC software lists them, explained from the book (Meni, 28.12.2026). */
export function ParamsScreen({ params, initialQuery, onBack }: { params: BookParam[]; initialQuery: string; onBack: () => void }) {
  const [q, setQ] = useState(initialQuery);
  const hits = searchParams(params, q);
  const digits = paramNumber(q);
  const gaps = NOT_IN_BOOK.filter(([no, name]) => !q.trim() || (digits ? no.startsWith(digits) : name.toLowerCase().includes(q.trim().toLowerCase())));
  return (
    <div className="enter">
      <TopBar title="פרמטרים של בקר הלהבה" onBack={onBack} />
      <div className="px-4 pt-4 space-y-3">
        <p className="text-slate-300">המספרים שרואים בתוכנת הטכנאי של <Ltr>LAMTEC ETAMATIC</Ltr>, עם ההסבר מהספר. לקריאה והבנה בלבד.</p>
        <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="חיפוש פרמטר" placeholder="מספר או שם, למשל 783"
          className="w-full h-12 px-4 rounded-xl bg-card border border-line outline-none focus:border-accent placeholder:text-slate-500" />
        {[...hits.map((p) => ({ no: p.no, el: <ParamCard key={p.no} p={p} /> })),
          ...gaps.map(([no, name]) => ({ no, el: <Card key={no} className="text-sm"><b>פרמטר <Ltr>{no}</Ltr></b> – <Ltr>{name}</Ltr><div className="text-steam">חסר בספר: הפרמטר הזה לא מופיע בספר. השם לקוח מתוכנת הטכנאי.</div></Card> })),
        ].sort((x, y) => Number(x.no) - Number(y.no)).map((x) => x.el)}
        {hits.length + gaps.length === 0 && <Card>הפרמטר לא נמצא ברשימה. עדיין לא כל הפרמטרים של הבקר נמצאים באפליקציה.</Card>}
        <SafetyNote />
      </div>
    </div>
  );
}
