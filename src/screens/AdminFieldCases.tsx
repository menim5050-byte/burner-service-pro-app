// Owner only (Meni, 10.12.2026; save and update also from the "מקרי שטח" screen, 28.12.2026): the field-learning memory. Open a case, log what was checked and what came out, close
// it with what was found and what fixed it. The server checks every write (RLS: publisher only).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { fieldCases } from '../data/api';
import type { CatalogSnapshot, FieldCase } from '../engine/types';
import { Btn, Card, Ltr, Tag } from '../ui/parts';
import { codeLabels } from './FieldCases';

const inp = 'w-full min-h-11 rounded-xl bg-card2 border border-line px-3 py-2 outline-none focus:border-accent';
/** The date on this phone (not UTC, which is still yesterday after midnight in Israel). */
const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10); };
const split = (s: string, by: RegExp) => s.split(by).map((x) => x.trim()).filter(Boolean);

/** "H009, h004" → fault_codes ids; unknown codes are reported, never guessed. */
export function codesToIds(text: string, catalog: CatalogSnapshot): { ids: string[]; unknown: string[] } {
  const by = new Map<string, string>();
  for (const r of catalog.records) for (const k of [r.canonicalCode, ...r.approvedAliases]) by.set(k.replace(/\s+/g, '').toUpperCase(), r.recordId);
  const ids: string[] = []; const unknown: string[] = [];
  for (const c of split(text, /[,\s]+/)) { const id = by.get(c.toUpperCase()); if (id) { if (!ids.includes(id)) ids.push(id); } else unknown.push(c); }
  return { ids, unknown };
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block space-y-1"><span className="text-sm font-medium">{label}</span>{children}</label>;
}

/** A short title from what was written, when the owner gave none: "דוד 1: first line". */
export function autoTitle(seen: string, unit: string): string {
  const first = seen.trim().split(/\r?\n/)[0]!.trim();
  const short = first.length > 60 ? `${first.slice(0, 60).replace(/\s+\S*$/, '')}…` : first;
  return unit.trim() ? `${unit.trim()}: ${short}` : short;
}

const NO_UNIT = 'לא צוין דוד';
const newId = () => `FC-${today()}-${Math.random().toString(36).slice(2, 8)}`;

/** What was typed and not saved yet, kept while the app is open: closing a card, searching or changing screen never loses it.
 *  Removed on save and on "ביטול". */
const drafts = new Map<string, unknown>();
function useDraft<T extends object>(key: string, init: () => T): [T, (v: T) => void, () => void] {
  const [v, setV] = useState<T>(() => (drafts.get(key) as T | undefined) ?? init());
  return [v, (x) => { drafts.set(key, x); setV(x); }, () => { drafts.delete(key); }];
}
/** After a save whose re-read failed, the texts on screen are old: editing waits for a fresh read. */
let listStale = false;

/** Runs a write and keeps its state: busy, error, done message. */
function useSave(onChanged: () => Promise<boolean>) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  const run = async (what: () => Promise<unknown>, done: string) => {
    setBusy(true); setErr(''); setMsg('');
    try {
      await what();
      listStale = !(await onChanged());
      setMsg(listStale ? `${done} הרשימה במסך תתעדכן כשיחזור החיבור.` : done); return true;
    } catch { setErr('לא נשמר. מה שכתבת עדיין כאן: בדוק חיבור ולחץ שוב.'); return false; } finally { setBusy(false); }
  };
  return { busy, err, msg, setErr, run };
}
const Status = ({ s }: { s: { err: string; msg: string } }) => <div role="status">
  {s.err && <p className="text-sm text-red-300">{s.err}</p>}
  {s.msg && <p className="text-sm text-ok">{s.msg}</p>}
</div>;

/** New case, or editing one (c). Only "what was seen" is required; the save button is always active and says what is missing. */
function CaseForm({ catalog, c, seen = '', save, onDone, onCancel }: {
  catalog: CatalogSnapshot; c?: FieldCase; seen?: string; save: ReturnType<typeof useSave>; onDone: () => void; onCancel: () => void;
}) {
  const labels = codeLabels(catalog);
  type Draft = { id: string; title: string; unit: string; codes: string; symptoms: string; seen: string; book: string; outside: string; checks: string; traps: string };
  // Saved case as text fields; the id of a new case stays the same on a second press, so a lost answer never makes two cases.
  const [n, setN, clearDraft] = useDraft<Draft>(c ? `edit:${c.id}` : 'new', () => c
    ? { id: c.id, title: c.title, unit: c.unit === NO_UNIT ? '' : c.unit, codes: c.codes.map((x) => labels.get(x) ?? x).join(', '), symptoms: c.symptoms.join(', '), seen: c.seen, book: c.book, outside: c.outside, checks: c.checks.join('\n'), traps: c.traps }
    : { id: newId(), title: '', unit: '', codes: '', symptoms: '', seen, book: '', outside: '', checks: '', traps: '' });
  // Words typed now join an unsaved draft, and are kept as a draft (with its id) even before any field is touched.
  useEffect(() => { if (!c && seen) setN(n.seen.includes(seen) ? n : { ...n, seen: [n.seen, seen].filter(Boolean).join('\n') }); /* once, on opening */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [more, setMore] = useState(!!c);
  const codes = codesToIds(n.codes, catalog);
  const units = [...new Set((catalog.fieldCases ?? []).map((x) => x.unit))].filter((u) => u !== NO_UNIT).slice(0, 4);
  const submit = () => {
    if (!n.seen.trim()) { save.setErr('חסר: כתוב מה ראו בשטח, ואז לחץ שוב על שמירה.'); return; }
    if (codes.unknown.length) { save.setErr('יש קוד לא מוכר. תקן אותו או מחק אותו, ואז לחץ שוב על שמירה.'); return; }
    const row = {
      codes: codes.ids, unit_label: n.unit.trim() || NO_UNIT, title_he: n.title.trim() || autoTitle(n.seen, n.unit), seen_he: n.seen.trim(), book_he: n.book.trim(),
      outside_he: n.outside.trim(), checks_he: split(n.checks, /\r?\n/).join('\n'), traps_he: n.traps.trim(), symptoms: split(n.symptoms, /,/),
    };
    const was: typeof row | null = c ? { codes: c.codes, unit_label: c.unit, title_he: c.title, seen_he: c.seen, book_he: c.book, outside_he: c.outside, checks_he: c.checks.join('\n'), traps_he: c.traps, symptoms: c.symptoms } : null;
    const changed = was && Object.fromEntries(Object.entries(row).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(was[k as keyof typeof was])));
    void save.run(() => (c ? fieldCases.update(c.id, changed!) : fieldCases.add({ ...row, id: n.id, case_date: today(), author: 'מני מנשס' })), c ? 'המקרה עודכן.' : 'המקרה נשמר.')
      .then((ok) => { if (ok) { clearDraft(); onDone(); } });
  };
  return (
    <div className="space-y-2 rounded-xl border border-line p-3">
      <div className="font-bold">{c ? 'עריכת המקרה' : 'מקרה חדש'}</div>
      <Field label="מה ראו בשטח"><textarea className={inp} rows={4} value={n.seen} onChange={(e) => setN({ ...n, seen: e.target.value })} /></Field>
      <Field label="דוד / יחידה (לא חובה)"><input className={inp} value={n.unit} onChange={(e) => setN({ ...n, unit: e.target.value })} placeholder="דוד 1" /></Field>
      {units.length > 0 && <div className="flex flex-wrap gap-2">{units.map((u) => (
        <button key={u} type="button" aria-pressed={n.unit === u} onClick={() => setN({ ...n, unit: u })} className={`min-h-11 px-4 rounded-full border text-sm ${n.unit === u ? 'border-accent bg-accent/15' : 'border-line bg-card2'}`}>{u}</button>))}</div>}
      <Field label="קודים כמו בצג, מופרדים בפסיק (לא חובה)"><input dir="ltr" className={inp} value={n.codes} onChange={(e) => setN({ ...n, codes: e.target.value })} placeholder="H009, H004" /></Field>
      {codes.unknown.length > 0 && <p className="text-sm text-red-300">קוד לא מוכר: <bdi dir="ltr">{codes.unknown.join(', ')}</bdi></p>}
      {!more ? <Btn kind="ghost" className="w-full" onClick={() => setMore(true)}>עוד פרטים (לא חובה)</Btn> : <>
        <Field label="כותרת קצרה"><input className={inp} value={n.title} onChange={(e) => setN({ ...n, title: e.target.value })} placeholder="ריק = נלקחת מהשורה הראשונה" /></Field>
        <Field label="סימפטומים (מילים קצרות, מופרדות בפסיק)"><input className={inp} value={n.symptoms} onChange={(e) => setN({ ...n, symptoms: e.target.value })} placeholder="רואים להבה, נכבה מיד" /></Field>
        <Field label="מה הספר אומר (עם עמוד, אם יש)"><textarea className={inp} rows={2} value={n.book} onChange={(e) => setN({ ...n, book: e.target.value })} /></Field>
        <Field label="לחשוב מחוץ לקופסה"><textarea className={inp} rows={2} value={n.outside} onChange={(e) => setN({ ...n, outside: e.target.value })} /></Field>
        <Field label="כיוונים לבדיקה, צפייה ומדידה בלבד (שורה לכל כיוון)"><textarea className={inp} rows={4} value={n.checks} onChange={(e) => setN({ ...n, checks: e.target.value })} /></Field>
        <Field label="מלכודות"><textarea className={inp} rows={2} value={n.traps} onChange={(e) => setN({ ...n, traps: e.target.value })} /></Field>
      </>}
      <p className="text-xs text-mute">אחרי השמירה המקרה מוצג לכל הטכנאים, עם התווית "ניסיון שטח (לא מהספר)".</p>
      <Status s={{ err: save.err, msg: '' }} />
      <div className="flex gap-2">
        <Btn className="flex-1" disabled={save.busy} onClick={submit}>{save.busy ? 'שומר…' : c ? 'שמור שינויים' : 'שמור מקרה'}</Btn>
        <Btn kind="ghost" disabled={save.busy} onClick={() => { clearDraft(); onCancel(); }}>ביטול</Btn>
      </div>
    </div>
  );
}

/** "Save a new case": a button that opens the form, with the words already typed on the screen (text). */
export function NewCase({ catalog, text = '', startOpen = false, onChanged, onSaved }: { catalog: CatalogSnapshot; text?: string; startOpen?: boolean; onChanged: () => Promise<boolean>; onSaved?: () => void }) {
  const save = useSave(onChanged);
  const [open, setOpen] = useState(startOpen || drafts.has('new'));
  return (
    <div data-noread className="space-y-2">
      <Status s={{ err: '', msg: open ? '' : save.msg }} />
      {open
        ? <CaseForm catalog={catalog} seen={text.trim()} save={save} onCancel={() => { save.setErr(''); setOpen(false); }} onDone={() => { setOpen(false); onSaved?.(); }} />
        : <Btn className="w-full" onClick={() => { save.setErr(''); setOpen(true); }}>{text.trim() ? 'שמור את מה שכתבתי כמקרה חדש' : 'הוסף מקרה חדש'}</Btn>}
    </div>
  );
}

/** Its own component, so it starts from the case as it is after a refresh, never from an older copy. */
function SolutionForm({ c, save, onDone }: { c: FieldCase; save: ReturnType<typeof useSave>; onDone: () => void }) {
  const [cl, setCl, clearCl] = useDraft(`close:${c.id}`, () => ({ outcome: c.outcome ?? '', resolution: c.resolution ?? '' }));
  return (
    <div className="space-y-2 pt-1">
      <Field label="מה התברר בסוף (הסיבה)"><textarea className={inp} rows={3} value={cl.outcome} onChange={(e) => setCl({ ...cl, outcome: e.target.value })} /></Field>
      <Field label="הפתרון שבוצע"><textarea className={inp} rows={3} value={cl.resolution} onChange={(e) => setCl({ ...cl, resolution: e.target.value })} /></Field>
      <Btn className="w-full" disabled={save.busy} onClick={() => {
        if (!cl.outcome.trim()) { save.setErr('חסר: כתוב מה התברר בסוף.'); return; }
        void save.run(() => fieldCases.close(c.id, cl.outcome.trim(), cl.resolution.trim()), 'המקרה נסגר ונשמר.').then((ok) => { if (ok) { clearCl(); onDone(); } });
      }}>שמור וסגור</Btn>
    </div>
  );
}

/** Updating one case: a check that was done, the solution, or its details. */
export function CaseActions({ c, catalog, onChanged }: { c: FieldCase; catalog: CatalogSnapshot; onChanged: () => Promise<boolean> }) {
  const save = useSave(onChanged); const { busy, run } = save;
  const [mode, setMode] = useState<'check' | 'close' | 'edit' | null>(null);
  const [ck, setCk, clearCk] = useDraft(`check:${c.id}`, () => ({ date: today(), by: '', check: '', result: '', site: false }));
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { if (mode) top.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [mode]);
  const pick = async (m: 'check' | 'close' | 'edit') => {
    save.setErr('');
    if (mode === m) { setMode(null); return; }
    if (m !== 'check' && listStale) {
      listStale = !(await onChanged());
      if (listStale) { save.setErr('אין חיבור, והטקסט במסך ישן. נסה שוב כשתהיה קליטה.'); return; }
    }
    if (m === 'check' && !drafts.has(`check:${c.id}`)) { setCk({ date: today(), by: '', check: '', result: '', site: false }); clearCk(); }
    setMode(m);
  };
  return (
    <div ref={top} data-noread className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Btn kind="soft" disabled={busy} onClick={() => void pick('check')}>הוסף בדיקה שבוצעה</Btn>
        <Btn kind="soft" disabled={busy} onClick={() => void pick('close')}>{c.status === 'closed' ? 'עדכן פתרון' : 'סגור עם פתרון'}</Btn>
        <Btn kind="soft" disabled={busy} onClick={() => void pick('edit')}>ערוך פרטים</Btn>
        {c.status === 'closed' && <Btn kind="soft" disabled={busy} onClick={() => void run(() => fieldCases.reopen(c.id), 'המקרה נפתח מחדש.')}>פתח מחדש</Btn>}
      </div>
      <Status s={{ err: mode === 'edit' ? '' : save.err, msg: mode ? '' : save.msg }} />
      {mode === 'check' && (
        <div className="space-y-2 pt-1">
          <Field label="תאריך"><input type="date" className={inp} value={ck.date} onChange={(e) => setCk({ ...ck, date: e.target.value })} /></Field>
          <Field label="מי בדק"><input className={inp} value={ck.by} onChange={(e) => setCk({ ...ck, by: e.target.value })} placeholder="למשל: טכנאי מוסמך" /></Field>
          <Field label="מה נבדק"><textarea className={inp} rows={2} value={ck.check} onChange={(e) => setCk({ ...ck, check: e.target.value })} /></Field>
          <Field label="מה יצא"><textarea className={inp} rows={2} value={ck.result} onChange={(e) => setCk({ ...ck, result: e.target.value })} /></Field>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-5 w-5" checked={ck.site} onChange={(e) => setCk({ ...ck, site: e.target.checked })} />
            <span>זו פעולה באתר על רכיב בטיחות או שינוי הגדרה (גישור, זמן בטיחות, לחץ גז, פרמטר). תוצג לטכנאים עם אזהרה אדומה.</span></label>
          <Btn className="w-full" disabled={busy} onClick={() => {
            if (!ck.check.trim() || !ck.date) { save.setErr(ck.date ? 'חסר: כתוב מה נבדק.' : 'חסר: בחר תאריך.'); return; }
            void run(() => fieldCases.addCheck(c.id, ck.date, ck.by.trim(), ck.check.trim(), ck.result.trim(), ck.site), 'הבדיקה נשמרה.').then((ok) => { if (ok) { clearCk(); setMode(null); } });
          }}>שמור בדיקה</Btn>
        </div>
      )}
      {mode === 'close' && <SolutionForm c={c} save={save} onDone={() => setMode(null)} />}
      {mode === 'edit' && <CaseForm catalog={catalog} c={c} save={save} onDone={() => setMode(null)} onCancel={() => { save.setErr(''); setMode(null); }} />}
    </div>
  );
}

export function AdminFieldCases({ catalog, onChanged }: { catalog: CatalogSnapshot; onChanged: () => Promise<boolean> }) {
  const labels = codeLabels(catalog);
  return (
    <Card className="space-y-4 border border-accent/40">
      <div>
        <div className="font-bold">ניהול · מקרי שטח</div>
        <p className="text-sm text-mute">רק אתה רואה את החלון הזה. כל מקרה מוצג לטכנאים תחת הקוד שלו ובמסך "מקרי שטח", עם התווית "ניסיון שטח (לא מהספר)". תעד מה נבדק בפועל ומה יצא, ובסוף מה התברר ומה הפתרון.</p>
      </div>
      <NewCase catalog={catalog} onChanged={onChanged} />
      <ul className="space-y-3">
        {(catalog.fieldCases ?? []).map((c) => (
          <li key={c.id} className="rounded-xl bg-card2 border border-line p-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="font-bold">{c.title}</div>
              <Tag tone={c.status === 'closed' ? 'ok' : 'steam'}>{c.status === 'closed' ? 'נסגר' : 'פתוח'}</Tag>
            </div>
            <div className="text-sm text-mute">{c.unit}{c.codes.length > 0 && <> · <Ltr>{c.codes.map((x) => labels.get(x) ?? x).join(', ')}</Ltr></>} · {c.done.length} בדיקות מתועדות</div>
            <CaseActions c={c} catalog={catalog} onChanged={onChanged} />
          </li>
        ))}
      </ul>
    </Card>
  );
}
