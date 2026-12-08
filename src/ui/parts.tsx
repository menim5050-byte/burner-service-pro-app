import { useState, type ReactNode } from 'react';
import type { SourceRef } from '../engine/types';
import { isDemoMode } from '../data/client';

/** Codes, units and English terms always render LTR inside Hebrew text. */
export function Ltr({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span dir="ltr" className={`ltr ${className}`}>{children}</span>;
}

export function DemoBanner() {
  if (!isDemoMode) return null;
  return (
    <div className="bg-steam/15 text-steam text-[13px] font-medium text-center py-1.5 px-3 border-b border-steam/30">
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
export function Btn({ children, onClick, kind = 'primary', className = '', disabled, type = 'button' }: {
  children: ReactNode; onClick?: () => void; kind?: BtnKind; className?: string; disabled?: boolean; type?: 'button' | 'submit';
}) {
  const k = {
    primary: 'bg-accent text-white hover:bg-blue-500',
    soft: 'bg-card2 text-slate-100 border border-line hover:border-accent',
    ghost: 'text-mute hover:text-slate-100',
  }[kind];
  return (
    <button type={type} disabled={disabled} onClick={onClick}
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
  return <span className={`inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full px-2.5 py-0.5 text-[13px] font-medium ${t}`}>{children}</span>;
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

export function SourceChip({ s }: { s: SourceRef }) {
  const href = manualHref(s.documentId, s.pdfPage);
  return (
    <div className="row flex flex-wrap items-center gap-x-2 gap-y-1 text-sm bg-bg/60 border border-line rounded-xl px-3 py-2">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-accent shrink-0"><path d="M4 4h11l5 5v11H4z" /><path d="M15 4v5h5" /></svg>
      <Ltr className="font-medium">{s.documentId} · {s.section}</Ltr>
      <span className="text-mute">עמוד מודפס <Ltr>{s.printedPage}</Ltr> · <Ltr>PDF {s.pdfPage}</Ltr></span>
      {href && <a href={href} target="_blank" rel="noopener" className="ms-auto text-accent font-bold underline underline-offset-2">פתח בספר</a>}
    </div>
  );
}

export function Accordion({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-line rounded-2xl overflow-hidden">
      <button onClick={() => setOpen(!open)} aria-expanded={open}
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
    <p className="text-[13px] text-mute leading-relaxed">
      כלי עזר לקריאה ותיעוד בלבד. כל פעולה בבקר, במבער או בדוד נעשית רק על ידי איש שירות מוסמך לפי נוהלי האתר והיצרן.
    </p>
  );
}
