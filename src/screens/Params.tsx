import { useRef, useState } from 'react';
import { numbersIn, rankParams } from '../engine/param-search';
import { shortParam } from '../engine/query';
import type { BookParam, CatalogRecord } from '../engine/types';
import { isolateLatin } from './FieldCases';
import { Accordion, Card, Ltr, SafetyNote, SourceChip, TopBar } from '../ui/parts';

/** Pictures of the LAMTEC book (S3), by printed page. Each parameter shows only the figure its own times or settings appear in. */
export const FIGURES: Record<number, { title: string; w: number; h: number; /** Printed page, when one page has two figures. */ page?: number }> = {
  43: { title: 'עקומת הגבולות של O2: תחומי הניטור', w: 1119, h: 819 },
  49: { title: 'תרשים 7-6: תיקון מסוג 1', w: 846, h: 618 },
  53: { title: 'תרשים 7-8: הגדרות מפעל', w: 828, h: 534 },
  58: { title: 'תרשים 8-1: ויסות לפי תנאי מזג האוויר', w: 806, h: 482 },
  60: { title: 'תרשים 8-2: רצף ההתנעה', w: 990, h: 560 },
  63: { title: 'תרשים 8-3: תחום הוויסות', w: 1151, h: 428 },
  651: { title: 'תרשים 9-1: פעולת הבקר כשרכיב P גבוה מדי', w: 909, h: 351, page: 65 },
  652: { title: 'תרשים 9-2: פעולת הבקר כשרכיב I גבוה מדי', w: 909, h: 351, page: 65 },
  100: { title: 'תרשים 10-3: רצף הפעולה בגז, עם מבער הצתה', w: 1726, h: 1025 },
  101: { title: 'תרשים 10-4: רצף הפעולה בגז, בלי מבער הצתה', w: 1723, h: 1108 },
  102: { title: 'תרשים 10-5: רצף הפעולה בשמן, עם מבער הצתה', w: 1717, h: 1102 },
  103: { title: 'תרשים 10-6: רצף הפעולה בשמן, בלי מבער הצתה', w: 1720, h: 1168 },
};
export const PARAM_FIGURES: Record<string, number[]> = {
  437: [49], 517: [49], 802: [63], 803: [63], 804: [63], 805: [651], 806: [652], 901: [53], 902: [53], 917: [53], 918: [53],
  923: [43], 924: [43], 925: [43], 926: [43], 927: [43], 928: [43], 929: [43], 930: [43], 931: [43], 932: [43], 933: [43], 934: [43],
  774: [103, 102], 775: [101, 100], 778: [102], 779: [103, 102], 780: [100], 781: [101, 100], 782: [103, 102, 101, 100], 783: [100], 766: [101, 100],
  785: [101, 100], 786: [101, 100], 788: [101, 100], 789: [101, 100], 791: [60], 792: [60], 793: [60],
  796: [63, 58], 797: [58, 63], 798: [63, 58], 799: [58, 63], 800: [58], 801: [58],
};

/** Names the technician's software shows for parameters the book never mentions. */
const NOT_IN_BOOK: [string, string][] = [['794', 'Ext. output limit'], ['795', 'Soft-stop time -> burner run-on']];

/** No table row in the book: their name is the one the technician's software shows (Meni's photos, 28.12.2026). */
const FROM_SOFTWARE = new Set(['776', '777', '778', '779', '780', '781', '782', '783', '784', '786', '789', '797', '799']);

/** How many parameters the book explains. A shorter list (an older offline copy) must not be read as "not in the book". */
export const BOOK_PARAM_COUNT = 121;

/** "P783", "p 783", "פרמטר 783": a parameter, not a display code (791 to 793 exist as both). */
export const isParamQuery = (raw: string) => /^\s*(?:p|פרמטר)\s*[.-]?\s*\d{1,3}\s*$/i.test(raw);

/** The number, when only a number was typed ("783", "P783"); a name with a digit ("נקודת עבודה 1") is searched as words. */
const paramNumber = (q: string) => /^\s*(?:p|פרמטר)?\s*[.-]?\s*(\d+)\s*$/i.exec(q)?.[1]?.replace(/^0+(?=\d)/, '');

/** Known numbers that differ from the typed one in a single digit (172: 772), to catch a typing slip. */
export const similarNumbers = (no: string, known: string[]) =>
  known.filter((k) => k.length === no.length && no.length > 1 && [...k].filter((d, i) => d !== no[i]).length === 1);

/** By number when a number was typed, otherwise by words of the name (Hebrew or English). */
export function searchParams(params: BookParam[], q: string): BookParam[] {
  const digits = paramNumber(q);
  if (digits) return params.filter((p) => p.no.startsWith(digits));
  const ws = q.toLowerCase().split(/\s+/).filter(Boolean);
  return params.filter((p) => { const hay = `${p.book?.titleHe ?? ''} ${p.book?.titleEn ?? ''} ${p.book?.he ?? ''}`.toLowerCase(); return ws.every((w) => hay.includes(w)); });
}

/** A sentence in the technician's own words, when no name holds all of its words: the closest parameters, best first. */
export function closestParams(params: BookParam[], q: string): BookParam[] {
  if (paramNumber(q) || q.trim().length < 3) return [];
  return rankParams(params.map((p) => ({ no: p.no, title: `${p.book?.titleHe ?? ''} ${p.book?.titleEn ?? ''}`, text: p.book?.he ?? '' })), q)
    .map((no) => params.find((p) => p.no === no)!);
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
      <figcaption className="text-mute">{f.title} (עמוד <Ltr>{f.page ?? page}</Ltr>). לחיצה מגדילה.</figcaption>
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
export function ParamCard({ p, defaultOpen }: { p: BookParam; defaultOpen?: boolean }) {
  const b = p.book!;
  const range = [b.min !== null && `מינימום ${b.min}`, b.max !== null && `מקסימום ${b.max}`, b.def !== null && `ברירת מחדל ${b.def}`].filter(Boolean).join(' · ');
  return (
    <Accordion title={`פרמטר ${p.no}${b.titleHe ? ` – ${b.titleHe}` : ''}`} defaultOpen={defaultOpen}>
      {range ? <div className="text-mute">ערכים לפי הספר: <bdi>{range}</bdi></div>
        : <p className="text-steam">חסר בספר: אין לפרמטר הזה שורה משלו עם טווח וברירת מחדל.{b.titleHe && (FROM_SOFTWARE.has(p.no) ? ' השם לקוח מתוכנת הטכנאי.' : ' השם לקוח מהטקסט שבספר.')} זה מה שהספר כותב בנושא:</p>}
      <ul className="space-y-2">
        {b.he.split(/\r?\n/).map((l, i) => <li key={i} className="leading-relaxed">{isolateLatin(l)}</li>)}
      </ul>
      {p.no === '729' && <p className="text-steam">הערה שלנו, לא מהספר: זה לא <Ltr>Pb1</Ltr>. <Ltr>Pb1</Ltr> נמצא בבקר העומס <Ltr>RWF55</Ltr> ומשפיע על כמה חזק הוא מבקש הספק כשהלחץ רחוק מנקודת העבודה. <Ltr>P 729</Ltr> נמצא בבקר המבער <Ltr>LAMTEC</Ltr> וקובע כמה זמן, לפחות, לוקח למבער לעבור בין הספק הבסיס להספק הגבוה. הספר לא כותב שהוא משפיע על ההצתה או על ברז הגז הראשי. זה גם לא קוד תקלה <Ltr>729</Ltr>.</p>}
      {p.no === '787' && <p className="text-steam">הערה שלנו, לא מהספר: בשורת הערך 0 כתוב בספר <Ltr>"maintenance mode on"</Ltr>, אבל בעמוד <Ltr>99</Ltr> כתוב להחזיר ל־0 בסיום הכיוון. הספר לא מיישב את הסתירה, ולכן צריך לברר את המשמעות עם שירות מורשה. במצב תחזוקה יש ניסיונות הצתה בלי שטיפה ובלי בדיקת אטימות (עמוד <Ltr>26</Ltr>), ולכן רק טכנאי מוסמך מפעיל אותו.</p>}
      {p.no === '779' && <p className="text-steam">הערה שלנו, לא מהספר: בעמוד <Ltr>151</Ltr> כתוב 4 שניות, ובמקרא בעמוד <Ltr>104</Ltr> כתוב 5 שניות (עם מבער הצתה). הספר לא מסביר את ההבדל.</p>}
      {p.no === '780' && <p className="text-steam">הערה שלנו, לא מהספר: בעמוד <Ltr>151</Ltr> כתוב 3 שניות לגז, אבל <Ltr>t7</Ltr> שבתרשים הגז (עמוד <Ltr>100</Ltr>) הוא 4 שניות לפי המקרא בעמוד <Ltr>104</Ltr>. הספר לא מסביר את ההבדל, ואין להסיק ממנו שמותר להאריך את הזמן.</p>}
      {p.no === '786' && <p className="text-steam">הערה שלנו, לא מהספר: בעמודים <Ltr>67</Ltr> ו־<Ltr>104</Ltr> כתוב 30 שניות, ובעמוד <Ltr>69</Ltr> ברירת המחדל היא 20 שניות. הספר לא מסביר את ההבדל.</p>}
      {p.no === '902' && <p className="text-steam">הערה שלנו, לא מהספר: בספר כתוב כאן <Ltr>"Fuel 1"</Ltr>, אבל השם הקצר הוא <Ltr>O2NeutrB</Ltr>, כלומר כנראה דלק <Ltr>B</Ltr>.</p>}
      {['901', '902'].includes(p.no) && <p className="text-steam">הערה שלנו, לא מהספר: הטווח 1 עד <Ltr>65535</Ltr> לא מתאים למקסימום <Ltr>1000</Ltr> של הפרמטר הזה. הספר לא מסביר לאיזה פרמטר הוא שייך.</p>}
      {p.no === '802' && <p className="text-steam">הערה שלנו, לא מהספר: בטבלה כתוב מינימום <Ltr>999</Ltr>, אבל הטקסט מאפשר ערכים שליליים עד <Ltr>-999</Ltr>. גם המספר <Ltr>94537</Ltr> לא מתאים לנוסחה שבספר (<Ltr>65536 - 999 = 64537</Ltr>). כנראה טעויות דפוס.</p>}
      {['32', '33', '34', '35', '36', '42', '43', '44', '45', '46'].includes(p.no) && <p className="text-steam">הערה שלנו, לא מהספר: בטבלה בעמוד <Ltr>148</Ltr> המספרים של התחום המת (<Ltr>32/34</Ltr>, <Ltr>34/35</Ltr>) לא מתאימים לחלוקה שבעמוד <Ltr>147</Ltr> (<Ltr>32-36</Ltr>, <Ltr>42-46</Ltr>). כנראה טעות דפוס (<Ltr>32/42</Ltr>, <Ltr>34/44</Ltr>). יש לאמת מול <Ltr>LAMTEC</Ltr>.</p>}
      {['708', '709', '710', '711', '712'].includes(p.no) && <p className="text-steam">הערה שלנו, לא מהספר: בעמוד <Ltr>147</Ltr> כתוב שהזזת התחום היא <Ltr>P 709</Ltr> עד <Ltr>P 712</Ltr>, ובטבלה בעמוד <Ltr>148</Ltr> היא מתחילה ב־<Ltr>708</Ltr>. הספר לא מסביר את ההבדל.</p>}
      {p.no === '897' && <p className="text-steam">הערה שלנו, לא מהספר: ברירת המחדל בטבלה היא <Ltr>0</Ltr> (המבער לא נכבה), ובעמוד <Ltr>40</Ltr> כתוב לקבוע <Ltr>1</Ltr>. את הערך הנכון למתקן קובע טכנאי מוסמך.</p>}
      {p.no === '824' && <p className="text-steam">הערה שלנו, לא מהספר: בטקסט כתוב שהרגיל הוא <Ltr>even (0)</Ltr>, אבל בטבלה ברירת המחדל היא <Ltr>1 (none)</Ltr>. הספר לא מסביר את ההבדל.</p>}
      {['901', '902', '917', '918'].includes(p.no) && <p className="text-steam">הערה שלנו, לא מהספר: ברירת המחדל בטבלה (עמוד <Ltr>54</Ltr>) שונה מהגדרת המפעל שבעמוד <Ltr>53</Ltr>. הספר לא מסביר את ההבדל. הערך הקובע הוא זה שרשום בבקר.</p>}
      <SourceChip s={b.source} />
      {(PARAM_FIGURES[p.no] ?? []).map((n) => <Figure key={n} page={n} />)}
      <p className="text-mute">איפה רואים אותו, לפי הספר (עמוד <Ltr>16</Ltr>): בתוכנת המחשב של <Ltr>LAMTEC</Ltr>, או ביחידת התכנות: אחרי הסיסמה מגיעים ל־<Ltr>PARM</Ltr> ובוחרים את הפרמטר במקשים <Ltr>6</Ltr> או <Ltr>7</Ltr>. זהירות: שינוי לא דורש אישור, הוא נשמר מיד.</p>
      <p className="text-red-300">לטכנאי מוסמך בלבד, לפי נוהל האתר. האפליקציה לא ממליצה לשנות פרמטר.</p>
      <Accordion title="הנוסח בספר (אנגלית)">
        <div dir="ltr" className="font-mono text-left whitespace-pre-line">{b.titleEn ? `P ${p.no}: ${b.titleEn}\n` : ''}{b.en.replace(/\r/g, '')}</div>
      </Accordion>
    </Accordion>
  );
}

/** What the app knows about a number that has no parameter card. */
export interface ParamHints { /** Parameter numbers the book only names, with the fault codes it names them under. */ namedUnder: Record<string, string[]>; faultCode: (no: string) => string | undefined; /** `typed` = the number in the field, to come back to. */ onFault: (code: string, typed: string) => void }

export function catalogParamHints(records: CatalogRecord[]): Omit<ParamHints, 'onFault'> {
  const namedUnder: Record<string, string[]> = {};
  for (const r of records) for (const p of r.bookChecks?.params ?? []) if (!p.book) (namedUnder[p.no] ??= []).push(r.canonicalCode);
  return { namedUnder, faultCode: (no) => records.find((r) => r.codeSpace === 'main_controller' && r.canonicalCode.replace(/^\D+/, '') === no.padStart(3, '0'))?.canonicalCode };
}

/** The LAMTEC parameters as the technician's PC software lists them, explained from the book (Meni, 28.12.2026). */
export function ParamsScreen({ params, initialQuery, hints, onBack }: { params: BookParam[]; initialQuery: string; hints?: ParamHints; onBack: () => void }) {
  const [q, setQ] = useState(initialQuery);
  /** The number whose card the button opened; cleared when the text changes. */
  const [shown, setShown] = useState<string | undefined>(paramNumber(initialQuery));
  const field = useRef<HTMLInputElement>(null);
  const digits = paramNumber(q);
  const exact = shown !== undefined && shown === digits ? params.filter((p) => p.no === shown) : [];
  const exactGap = shown !== undefined && shown === digits && NOT_IN_BOOK.some(([no]) => no === shown);
  const found = exactGap ? [] : exact.length ? exact : searchParams(params, q);
  /** Free words that no parameter holds word for word. */
  const closest = found.length ? [] : closestParams(params, q);
  const hits = found.length ? found : closest;
  const gaps = exact.length ? [] : NOT_IN_BOOK.filter(([no, name]) => !q.trim() || (digits ? no.startsWith(digits) : name.toLowerCase().includes(q.trim().toLowerCase())));
  const open = (no: string) => { setQ(no); setShown(no); };
  const similar = digits ? similarNumbers(digits, params.map((p) => p.no)).slice(0, 6) : [];
  /** "P1": the LAMTEC list has no such number; the load controller has Pb1 and SP1 (Meni wrote P1 for Pb1, 29.12.2026). */
  const p1 = shortParam(q);
  const codes = digits && !p1 ? hints?.namedUnder[digits] : undefined;
  const fault = digits && !p1 ? hints?.faultCode(digits) : undefined;
  /** The button was pressed for a number that is not a parameter here: say so first, also when longer numbers start with it (37: 370). */
  const missing = shown !== undefined && shown === digits && !exact.length && !exactGap;
  const linkButton = 'min-h-12 px-4 rounded-xl border border-line bg-bg/60 text-accent font-medium';
  return (
    <div className="enter">
      <TopBar title="פרמטרים של בקר הלהבה" onBack={onBack} />
      <div className="px-4 pt-4 space-y-3">
        <p className="text-slate-300">המספרים שרואים בתוכנת הטכנאי של <Ltr>LAMTEC ETAMATIC</Ltr>, עם ההסבר מהספר. לקריאה והבנה בלבד.</p>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); field.current?.blur(); setShown(digits); }}>
          <input ref={field} value={q} onChange={(e) => { setQ(e.target.value); setShown(undefined); }} aria-label="חיפוש פרמטר" placeholder="מספר, שם או מילים שלך" enterKeyHint="search"
            className="flex-1 min-w-0 h-12 px-4 rounded-xl bg-card border border-line outline-none focus:border-accent placeholder:text-slate-500" />
          <button type="submit" disabled={!q.trim()} className="h-12 px-4 rounded-xl bg-accent text-white font-bold whitespace-nowrap disabled:opacity-50">הצג פרמטר</button>
        </form>
        {(missing || hits.length + gaps.length === 0) && (
          <Card className="space-y-3">
            {digits && params.length < BOOK_PARAM_COUNT ? <div className="space-y-2"><p>פרמטר <Ltr>{digits}</Ltr> לא נמצא ברשימה ששמורה במכשיר, והרשימה הזאת לא מלאה. כשיש אינטרנט, טוענים את הרשימה מחדש ומחפשים שוב.</p><button type="button" className={linkButton} onClick={() => window.location.reload()}>טעינת הרשימה מחדש</button></div>
              : p1 ? <p>כתבת <Ltr>{q.trim()}</Ltr>. ברשימת הפרמטרים של <Ltr>LAMTEC</Ltr> אין פרמטר <Ltr>{p1}</Ltr>. אולי הכוונה לבקר העומס <Ltr>RWF55</Ltr>: <Ltr>Pb1</Ltr> (עוצמת התגובה, עמוד <Ltr>45</Ltr>) או <Ltr>SP1</Ltr> (נקודת העבודה, עמוד <Ltr>39</Ltr>). כדאי לבדוק מה כתוב בדיוק ובאיזה בקר. ההסבר נמצא במודול של <Ltr>RWF55</Ltr>.</p>
              : digits ? <p><b>חסר בספר: אין בספר הסבר לפרמטר <Ltr>{digits}</Ltr>.</b> בתוכנת הטכנאי יש גם פרמטרים שהספר לא מסביר.</p> : <p>לא נמצא פרמטר בשם הזה. אפשר לחפש לפי המספר שמופיע בתוכנת הטכנאי.</p>}
            {codes && params.length >= BOOK_PARAM_COUNT && <p>הספר רק מזכיר את המספר הזה, ליד קוד תקלה <Ltr>{codes.join(', ')}</Ltr>.</p>}
            {similar.length > 0 && <div className="space-y-2"><p>אולי התכוונת לפרמטר:</p><div className="flex flex-wrap gap-2">{similar.map((no) => <button key={no} type="button" className={linkButton} onClick={() => open(no)}><Ltr>{no}</Ltr></button>)}</div></div>}
            {fault && <div className="space-y-2"><p>המספר <Ltr>{digits}</Ltr> קיים {codes || params.length < BOOK_PARAM_COUNT ? 'גם כקוד תקלה.' : 'בספר כקוד תקלה, לא כפרמטר.'}</p><button type="button" className={linkButton} onClick={() => hints!.onFault(fault, digits!)}>הצג קוד תקלה <Ltr>{fault}</Ltr></button></div>}
          </Card>
        )}
        {missing && hits.length + gaps.length > 0 && <p className="text-mute">פרמטרים שהמספר שלהם מתחיל ב־<Ltr>{digits}</Ltr>:</p>}
        {closest.length > 0 && <p className="text-mute">{numbersIn(q, (no) => closest.some((p) => p.no === no), true).length ? 'הפרמטר שכתבת, לפי הספר:' : 'אין פרמטר בשם הזה בדיוק. אלה הפרמטרים הקרובים למה שכתבת:'}</p>}
        {[...hits.map((p) => ({ no: p.no, el: <ParamCard key={`${p.no}${exact.length ? '-open' : closest[0] === p ? '-first' : ''}`} p={p} defaultOpen={exact.length > 0 || closest[0] === p} /> })),
          ...gaps.map(([no, name]) => ({ no, el: <Card key={no} className="text-sm"><b>פרמטר <Ltr>{no}</Ltr></b> – <Ltr>{name}</Ltr><div className="text-steam">חסר בספר: הפרמטר הזה לא מופיע בספר. השם לקוח מתוכנת הטכנאי.</div></Card> })),
        ].sort((x, y) => (closest.length ? 0 : Number(x.no) - Number(y.no))).map((x) => x.el)}
        <SafetyNote />
      </div>
    </div>
  );
}
