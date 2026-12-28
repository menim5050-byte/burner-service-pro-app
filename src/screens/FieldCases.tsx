import { useMemo, useState, type ReactNode } from 'react';
import type { CatalogSnapshot, FieldCase } from '../engine/types';
import { Accordion, Card, Ltr, Tag, TopBar } from '../ui/parts';

/** A run of several English/number words ("660 R 0016 V4.3") inside Hebrew is flipped by the RTL layout; isolate it as LTR. */
const TOK = '[A-Za-z0-9](?:[A-Za-z0-9.\\-_/]*[A-Za-z0-9])?';
const LATIN_RUN = new RegExp(`${TOK}(?: ${TOK})+`, 'g');
export function isolateLatin(l: string): string {
  return l.replace(LATIN_RUN, (m) => `⁦${m}⁩`);
}

const dmy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('.');

/** fault_codes.id → the code as the display shows it (LAMTEC-ETA-009 → H009). */
export function codeLabels(catalog: CatalogSnapshot): Map<string, string> {
  return new Map(catalog.records.map((r) => [r.recordId, r.canonicalCode]));
}

// ── Search by symptoms (Meni, 10.12.2026: a year later the same symptoms must find the earlier case) ──────────────
const PREFIX = /^[ובהלמשכ](?=[\u05d0-\u05ea]{3,})/;
const STOP = new Set(['לא', 'יש', 'אין', 'של', 'את', 'עם', 'על', 'גם', 'זה', 'מה', 'רק', 'או', 'אבל', 'כי', 'הוא', 'היא', 'אני', 'כל', 'עוד', 'אחרי', 'לפני', 'מאוד', 'קצת']);
const words = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length >= 2 && !STOP.has(w));
/** Hebrew word forms: "בהצתה" also matches "הצתה"; "הלהבה" also "להבה". */
const forms = (w: string) => { const f = [w]; let x = w; for (let i = 0; i < 2 && PREFIX.test(x); i++) { x = x.replace(/^[ובהלמשכ]/, ''); f.push(x); } return f; };

export function searchCases(cases: FieldCase[], q: string, labels: Map<string, string> = new Map()): FieldCase[] {
  const qs = words(q);
  if (!qs.length) return cases;
  const scored = cases.map((c) => {
    const hay = [c.title, c.unit, c.seen, c.outside, c.symptoms.join(' '), c.outcome ?? '', c.resolution ?? '',
      c.codes.map((x) => labels.get(x) ?? x).join(' '), c.done.map((d) => `${d.check} ${d.result}`).join(' ')].join(' ').toLowerCase();
    const hit = qs.filter((w) => forms(w).some((f) => hay.includes(f))).length;
    return { c, hit };
  }).filter((x) => x.hit > 0 && x.hit >= Math.ceil(qs.length / 2));
  return scored.sort((a, b) => b.hit - a.hit).map((x) => x.c);
}

// ── One case ─────────────────────────────────────────────────────────────────────────────────────────────────────
function Part({ h, children }: { h: string; children: ReactNode }) {
  return <div><h3 className="font-bold text-accent">{h}</h3><div className="mt-0.5">{children}</div></div>;
}

export function CaseBody({ c, labels }: { c: FieldCase; labels?: Map<string, string> }) {
  return (
    <div className="space-y-3 text-[0.95rem] leading-relaxed">
      <div className="flex flex-wrap items-center gap-2 text-sm text-mute">
        <Tag tone={c.status === 'closed' ? 'ok' : 'steam'}>{c.status === 'closed' ? 'נסגר' : 'פתוח'}</Tag>
        <span>{c.unit} · {dmy(c.date)} · {c.author}</span>
        {labels && c.codes.map((x) => <Ltr key={x} className="font-bold text-slate-200">{labels.get(x) ?? x}</Ltr>)}
      </div>
      {c.symptoms.length > 0 && <div className="flex flex-wrap gap-1.5">{c.symptoms.map((s) => <span key={s} className="text-xs rounded-full border border-line px-2 py-0.5">{isolateLatin(s)}</span>)}</div>}
      <Part h="מה ראו בשטח"><p className="whitespace-pre-line">{isolateLatin(c.seen)}</p></Part>
      {c.book.trim() && <Part h="מה הספר אומר"><p>{isolateLatin(c.book)}</p></Part>}
      {c.outside.trim() && <Part h="לחשוב מחוץ לקופסה"><p>{isolateLatin(c.outside)}</p></Part>}
      {c.checks.length > 0 && <Part h="כיוונים לבדיקה (צפייה ומדידה בלבד)">
        <ol className="list-decimal ps-5 space-y-1.5">{c.checks.map((x, i) => <li key={i}>{isolateLatin(x)}</li>)}</ol></Part>}
      {c.traps.trim() && <Part h="מלכודות"><p>{isolateLatin(c.traps)}</p></Part>}
      <Part h="מה נבדק בפועל (תיעוד)">
        {c.done.length ? (
          <ol className="space-y-2">{c.done.map((d, i) => (
            <li key={i} className={`rounded-xl bg-bg/50 border p-2.5 ${d.siteAction ? 'border-red-400/60' : 'border-line'}`}>
              <div className="text-xs text-mute">{dmy(d.date)}{d.by ? ` · ${d.by}` : ''}</div>
              {d.siteAction && <div className="text-sm font-bold text-red-300">פעולה שבוצעה באתר על רכיב בטיחות או הגדרה. זה תיעוד, לא המלצה: אסור לחזור עליה בלי טכנאי מוסמך ונוהל האתר.</div>}
              <div>{isolateLatin(d.check)}</div>
              {d.result && <div className="text-slate-300">תוצאה: {isolateLatin(d.result)}</div>}
            </li>))}</ol>
        ) : <p className="text-mute">עדיין לא תועדו בדיקות.</p>}
      </Part>
      <Part h="מה התברר בסוף"><p>{c.outcome ? isolateLatin(c.outcome) : 'עדיין פתוח.'}</p></Part>
      {c.resolution && <Part h="הפתרון שבוצע"><p>{isolateLatin(c.resolution)}</p></Part>}
    </div>
  );
}

/** Under a code card: the field cases of this code, apart from the book and labelled. */
export function FieldCasesCard({ cases, history }: { cases?: FieldCase[] | undefined; history?: { count: number; last: string } | undefined }) {
  if (!cases?.length && !history) return null;
  return (
    <Card className="border-accent/50 space-y-3">
      <div className="space-y-1">
        <h2 className="font-extrabold text-lg">מקרי שטח: כיוונים נוספים</h2>
        <Tag tone="accent">ניסיון שטח (לא מהספר)</Tag>
      </div>
      {history && <p className="text-sm">ביומן של הדוד הזה הקוד הופיע <b>{history.count}</b> {history.count === 1 ? 'פעם' : 'פעמים'}, לאחרונה ב־{history.last}.</p>}
      {cases?.length ? <>
        <p className="text-sm text-slate-300">מקרים אמיתיים מהשטח עם הקוד הזה: מה נבדק ומה עזר. הם לא מחליפים את ספר היצרן. הבדיקות כאן הן צפייה או מדידה בלבד.</p>
        {cases.map((c) => <Accordion key={c.id} title={c.title}><CaseBody c={c} /></Accordion>)}
      </> : <p className="text-sm text-mute">אין עדיין מקרה שטח מתועד עם הקוד הזה.</p>}
      <p className="text-sm text-red-300">כל שינוי, כיוון או החזרה לעבודה נעשים רק בידי טכנאי מוסמך, לפי נוהל האתר.</p>
    </Card>
  );
}

/** The field-learning memory: all cases, searchable by symptoms in the technician's own words. */
export function FieldCasesScreen({ catalog, onBack, initial = '', newCase, actions }: {
  catalog: CatalogSnapshot; onBack: () => void; initial?: string;
  /** Owner only: save what was typed as a new case, and update an existing one. */
  newCase?: ((text: string, onSaved: () => void) => ReactNode) | undefined; actions?: ((c: FieldCase) => ReactNode) | undefined;
}) {
  const [q, setQ] = useState(initial);
  const labels = useMemo(() => codeLabels(catalog), [catalog]);
  const all = catalog.fieldCases ?? [];
  const found = useMemo(() => searchCases(all, q, labels), [all, q, labels]);
  return (
    <div className="enter">
      <TopBar title="מקרי שטח" onBack={onBack} />
      <div className="p-4 space-y-4">
        <Card className="space-y-2">
          <Tag tone="accent">ניסיון שטח (לא מהספר)</Tag>
          <p className="text-sm text-slate-300">מקרים שקרו בשטח: מה ראו, מה נבדק ומה עזר. כתוב סימפטום במילים שלך, למשל "רואים להבה" או "קופץ לעומס מלא", או קוד כמו <Ltr>H009</Ltr>.</p>
          <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="חיפוש מקרי שטח" placeholder="סימפטום או קוד"
            className="w-full h-12 rounded-xl bg-bg border border-line px-3" />
          {newCase && <p className="text-sm text-mute">התיבה מחפשת מקרה קיים. כדי לשמור מקרה חדש לחץ על הכפתור הכחול. כדי לעדכן מקרה, פתח אותו ברשימה.</p>}
          {newCase?.(q, () => setQ(''))}
        </Card>
        {all.length === 0 && <Card><p className="text-sm text-mute">עדיין אין מקרי שטח מתועדים.</p></Card>}
        {all.length > 0 && found.length === 0 && <Card><p className="text-sm text-mute">לא נמצא מקרה דומה. נסה מילים אחרות או קוד.</p></Card>}
        {found.map((c) => <Accordion key={c.id} title={c.title}>{actions && <div className="mb-4">{actions(c)}</div>}<CaseBody c={c} labels={labels} /></Accordion>)}
        {found.length > 0 && <p className="text-sm text-red-300">כל שינוי, כיוון או החזרה לעבודה נעשים רק בידי טכנאי מוסמך, לפי נוהל האתר.</p>}
      </div>
    </div>
  );
}
