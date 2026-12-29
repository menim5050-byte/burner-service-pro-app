import { useState, type ReactNode } from 'react';
import type { SourceRef } from '../engine/types';
import { isDemoMode } from '../data/client';
import { RefreshButton } from './Update';

/** Codes, units and English terms always render LTR inside Hebrew text. */
export function Ltr({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span dir="ltr" className={`ltr ${className}`}>{children}</span>;
}

export function DemoBanner() {
  if (!isDemoMode) return null;
  return (
    <div className="bg-steam/15 text-steam text-sm font-medium text-center py-1.5 px-3 border-b border-steam/30">
      אב־טיפוס · נתוני דמו בלבד · לא לשימוש בהחלטות בשטח
    </div>
  );
}

export function TopBar({ title, onBack, right }: { title: string; onBack?: () => void; right?: ReactNode }) {
  return (
    <header className="sticky top-0 z-10 bg-bg/95 backdrop-blur border-b border-line">
      <DemoBanner />
      <div className="flex items-center gap-2 px-4 h-14">
        {onBack && (
          <button onClick={onBack} aria-label="חזרה" className="-ms-2 h-11 w-11 grid place-items-center rounded-xl hover:bg-card">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        )}
        <h1 className="text-lg font-bold flex-1 truncate">{title}</h1>
        {right}
      </div>
    </header>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`bg-card border border-line rounded-2xl p-4 ${className}`}>{children}</section>;
}

type BtnKind = 'primary' | 'ghost' | 'soft';
export function Btn({ children, onClick, kind = 'primary', className = '', disabled, type = 'button', read }: {
  children: ReactNode; onClick?: () => void; kind?: BtnKind; className?: string; disabled?: boolean; type?: 'button' | 'submit';
  /** The label is information (a code to choose), so "הקראה" reads it too. */
  read?: boolean;
}) {
  const k = {
    primary: 'bg-accent text-white hover:bg-blue-500',
    soft: 'bg-card2 text-slate-100 border border-line hover:border-accent',
    ghost: 'text-mute hover:text-slate-100',
  }[kind];
  return (
    <button data-noread={read ? undefined : true} type={type} disabled={disabled} onClick={onClick}
      className={`min-h-12 px-4 rounded-xl font-bold text-base transition disabled:opacity-40 ${k} ${className}`}>
      {children}
    </button>
  );
}

export function Choice({ label, sub, selected, onClick }: { label: ReactNode; sub?: string; selected?: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} aria-pressed={selected}
      className={`w-full text-start min-h-14 px-4 py-3 rounded-xl border transition ${selected ? 'border-accent bg-accent/15' : 'border-line bg-card2 hover:border-slate-500'}`}>
      <div className="font-bold">{label}</div>
      {sub && <div className="text-sm text-mute">{sub}</div>}
    </button>
  );
}

export function Tag({ children, tone = 'mute' }: { children: ReactNode; tone?: 'mute' | 'ok' | 'steam' | 'accent' | 'warn' }) {
  const t = {
    mute: 'bg-slate-700/60 text-slate-300', ok: 'bg-ok/15 text-ok', steam: 'bg-steam/15 text-steam',
    accent: 'bg-accent/15 text-blue-300', warn: 'bg-warn/15 text-red-300',
  }[tone];
  return <span className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-medium ${t}`}>{children}</span>;
}

/** Manufacturer manuals published with the site (Meni, 7.12.2026). Keyed by the start of documentId. */
const MANUALS: [string, string][] = [
  ['S3', 'LAMTEC_ETAMATIC_OEM_Manual_DLT2008-16-aEN-067.pdf'],
  ['S2', 'UNICAL_DE3-8000_HMI_Operating_Instructions_00340127.pdf'],
  ['S4', 'SIEMENS_RWF55_Manual_CC1U7867en.pdf'],
  ['S5', 'MMT452_Calibrazione_sonda_capacitiva_IT.pdf'],
];
export const manualHref = (documentId: string, pdfPage: number): string | null => {
  const f = MANUALS.find(([k]) => documentId.startsWith(`${k} `) || documentId === k)?.[1];
  return f ? `${import.meta.env.BASE_URL ?? './'}manuals/${f}#page=${pdfPage}` : null;
};

/** How "הקראה" names the book. */
const BOOK_NAME: Record<string, string> = { S1: 'ספר LAMTEC', S2: 'ספר UNICAL', S3: 'ספר LAMTEC', S4: 'ספר Siemens RWF55', S5: 'ספר MMT 452' };

export function SourceChip({ s }: { s: SourceRef }) {
  const href = manualHref(s.documentId, s.pdfPage);
  return (
    <div data-say={`מקור: ${BOOK_NAME[s.documentId.slice(0, 2)] ?? 'ספר היצרן'}, עמוד ${s.printedPage}`} className="row flex flex-wrap items-center gap-x-2 gap-y-1 text-sm bg-bg/60 border border-line rounded-xl px-3 py-2">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-accent shrink-0"><path d="M4 4h11l5 5v11H4z" /><path d="M15 4v5h5" /></svg>
      <Ltr className="font-medium">{s.documentId} · {s.section}</Ltr>
      <span className="text-mute">עמוד מודפס <Ltr>{s.printedPage}</Ltr> · <Ltr>PDF {s.pdfPage}</Ltr></span>
      {href && <a href={href} target="_blank" rel="noopener" className="ms-auto min-h-11 px-1 inline-flex items-center text-accent font-bold underline underline-offset-2">פתח בספר</a>}
    </div>
  );
}

export function Accordion({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean | undefined }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-line rounded-2xl overflow-hidden">
      <button data-noread={!open && title.startsWith('הנוסח בספר') ? true : undefined} onClick={() => setOpen(!open)} aria-expanded={open}
        className="w-full flex items-center justify-between min-h-12 px-4 bg-card text-start font-medium">
        {title}
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className={`transition ${open ? 'rotate-180' : ''}`}><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && <div className="p-4 bg-bg/40 text-sm space-y-2">{children}</div>}
    </div>
  );
}

export function SafetyNote() {
  return (
    <p className="text-sm text-mute leading-relaxed">
      כלי עזר לקריאה ותיעוד בלבד. כל פעולה בבקר, במבער או בדוד נעשית רק על ידי איש שירות מוסמך לפי נוהלי האתר והיצרן.
    </p>
  );
}

const OWNER_PHONE = '0528280234';
/** Footer on every screen (Meni, 8.12.2026): his copyright on the app and its translations, and an "about" window. */
/** Demo video (demo data only), public with the site: <site>/demo.html plays demo.mp4 full screen. */
const DEMO_VIDEO = `${import.meta.env.BASE_URL}demo.html`;

/** The "about" text, contact and demo video: in the footer window and on the trial-ended screen. */
export function AboutContent() {
  return (
    <div className="space-y-3">
      <p className="leading-relaxed">האפליקציה נבנתה על ידי מני מנשס, איש מערכות אנרגיה ותשתיות תעשייתיות עם ניסיון שטח של יותר מ־25 שנה.</p>
      <p className="leading-relaxed">אני בונה לפי דרישה אפליקציות עזר לטכנאים ולצוותי אחזקה: מדריכי תקלות לבקרים, הוראות כיול צעד אחרי צעד, יומני שטח וסיכומים לטכנאי. הכול בעברית ומבוסס על ספרי היצרן.</p>
      <p className="leading-relaxed font-bold">יש לכם ציוד שהטכנאים מתקשים איתו? דברו איתי.</p>
      <a href={DEMO_VIDEO} target="_blank" rel="noopener" className="flex items-center justify-center min-h-12 rounded-xl bg-card2 border border-line font-bold">צפו בסרטון הדגמה (דקה)</a>
      <a href={`tel:${OWNER_PHONE}`} className="flex items-center justify-center gap-2 min-h-12 rounded-xl bg-accent text-white font-bold">התקשרו: <Ltr>{OWNER_PHONE}</Ltr></a>
      <p className="text-sm text-mute">© 2026 מני מנשס · כל הזכויות שמורות. ספרי היצרן והתמונות מתוכם שייכים ליצרנים שלהם.</p>
    </div>
  );
}

export function Footer() {
  const [open, setOpen] = useState(false);
  return (
    <footer className="px-4 pt-6 pb-4 text-center text-sm text-mute space-y-1">
      <div>© 2026 מני מנשס · כל הזכויות שמורות · <a href={`tel:${OWNER_PHONE}`} className="underline underline-offset-2"><Ltr>{OWNER_PHONE}</Ltr></a></div>
      <div>ספרי היצרן והתמונות מתוכם שייכים ליצרנים שלהם.</div>
      <div className="flex justify-center gap-2 flex-wrap">
        <button type="button" onClick={() => setOpen(true)} className="min-h-11 px-3 text-accent font-bold underline underline-offset-2">אודות האפליקציה</button>
        <a href={DEMO_VIDEO} target="_blank" rel="noopener" className="min-h-11 px-3 inline-flex items-center text-accent font-bold underline underline-offset-2">סרטון הדגמה (דקה)</a>
      </div>
      <RefreshButton />
      {open && (
        <div className="fixed inset-0 z-50 bg-black/70 grid place-items-center p-4" role="dialog" aria-label="אודות האפליקציה" onClick={() => setOpen(false)}>
          <div className="max-w-[440px] w-full bg-card border border-line rounded-2xl p-5 text-start text-slate-100 space-y-3" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-xl font-extrabold">אודות</h2>
            <AboutContent />
            <button type="button" onClick={() => setOpen(false)} className="w-full min-h-11 rounded-xl bg-card2 border border-line">סגור</button>
          </div>
        </div>
      )}
    </footer>
  );
}
