// Owner only (Meni, 10.12.2026): the field-learning memory. Open a case, log what was checked and what came out, close
// it with what was found and what fixed it. The server checks every write (RLS: publisher only).
import { useState, type ReactNode } from 'react';
import { fieldCases } from '../data/api';
import type { CatalogSnapshot, FieldCase } from '../engine/types';
import { Btn, Card, Ltr, Tag } from '../ui/parts';
import { codeLabels } from './FieldCases';

const inp = 'w-full min-h-11 rounded-xl bg-card2 border border-line px-3 py-2 outline-none focus:border-accent';
const today = () => new Date().toISOString().slice(0, 10);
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

export function AdminFieldCases({ catalog, onChanged }: { catalog: CatalogSnapshot; onChanged: () => void }) {
  const cases = catalog.fieldCases ?? [];
  const labels = codeLabels(catalog);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [msg, setMsg] = useState('');
  const [open, setOpen] = useState<{ id: string; mode: 'check' | 'close' } | null>(null);
  const [adding, setAdding] = useState(false);
  // add-check form
  const [cDate, setCDate] = useState(today()); const [cBy, setCBy] = useState(''); const [cCheck, setCCheck] = useState(''); const [cResult, setCResult] = useState(''); const [cSite, setCSite] = useState(false);
  // close form
  const [outcome, setOutcome] = useState(''); const [resolution, setResolution] = useState('');
  // new case form
  const [n, setN] = useState({ title: '', unit: '', codes: '', symptoms: '', seen: '', book: '', outside: '', checks: '', traps: '' });

  const run = async (what: () => Promise<unknown>, done: string) => {
    setBusy(true); setErr(''); setMsg('');
    try { await what(); setMsg(done); onChanged(); return true; } catch { setErr('הפעולה לא נשמרה. בדוק חיבור ונסה שוב.'); return false; } finally { setBusy(false); }
  };
  const startCheck = (c: FieldCase) => { setOpen({ id: c.id, mode: 'check' }); setCDate(today()); setCBy(''); setCCheck(''); setCResult(''); setCSite(false); };
  const startClose = (c: FieldCase) => { setOpen({ id: c.id, mode: 'close' }); setOutcome(c.outcome ?? ''); setResolution(c.resolution ?? ''); };
  const codes = codesToIds(n.codes, catalog);
  const newOk = n.title.trim() && n.unit.trim() && n.seen.trim() && codes.ids.length > 0 && codes.unknown.length === 0;

  return (
    <Card className="space-y-4 border border-accent/40">
      <div>
        <div className="font-bold">ניהול · מקרי שטח</div>
        <p className="text-sm text-mute">רק אתה רואה את החלון הזה. כל מקרה מוצג לטכנאים תחת הקוד שלו ובמסך "מקרי שטח", עם התווית "ניסיון שטח (לא מהספר)". תעד מה נבדק בפועל ומה יצא, ובסוף מה התברר ומה הפתרון.</p>
      </div>
      {err && <p className="text-sm text-red-300">{err}</p>}
      {msg && <p className="text-sm text-ok">{msg}</p>}

      <ul className="space-y-3">
        {cases.map((c) => (
          <li key={c.id} className="rounded-xl bg-card2 border border-line p-3 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="font-bold">{c.title}</div>
              <Tag tone={c.status === 'closed' ? 'ok' : 'steam'}>{c.status === 'closed' ? 'נסגר' : 'פתוח'}</Tag>
            </div>
            <div className="text-sm text-mute">{c.unit} · <Ltr>{c.codes.map((x) => labels.get(x) ?? x).join(', ')}</Ltr> · {c.done.length} בדיקות מתועדות</div>
            <div className="flex flex-wrap gap-2">
              <Btn kind="soft" disabled={busy} onClick={() => (open?.id === c.id && open.mode === 'check' ? setOpen(null) : startCheck(c))}>הוסף בדיקה שבוצעה</Btn>
              <Btn kind="soft" disabled={busy} onClick={() => (open?.id === c.id && open.mode === 'close' ? setOpen(null) : startClose(c))}>{c.status === 'closed' ? 'עדכן פתרון' : 'סגור עם פתרון'}</Btn>
              {c.status === 'closed' && <Btn kind="soft" disabled={busy} onClick={() => void run(() => fieldCases.reopen(c.id), 'המקרה נפתח מחדש.')}>פתח מחדש</Btn>}
            </div>
            {open?.id === c.id && open.mode === 'check' && (
              <div className="space-y-2 pt-1">
                <Field label="תאריך"><input type="date" className={inp} value={cDate} onChange={(e) => setCDate(e.target.value)} /></Field>
                <Field label="מי בדק"><input className={inp} value={cBy} onChange={(e) => setCBy(e.target.value)} placeholder="למשל: טכנאי מוסמך" /></Field>
                <Field label="מה נבדק"><textarea className={inp} rows={2} value={cCheck} onChange={(e) => setCCheck(e.target.value)} /></Field>
                <Field label="מה יצא"><textarea className={inp} rows={2} value={cResult} onChange={(e) => setCResult(e.target.value)} /></Field>
                <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-5 w-5" checked={cSite} onChange={(e) => setCSite(e.target.checked)} />
                  <span>זו פעולה באתר על רכיב בטיחות או שינוי הגדרה (גישור, זמן בטיחות, לחץ גז, פרמטר). תוצג לטכנאים עם אזהרה אדומה.</span></label>
                <Btn className="w-full" disabled={busy || !cCheck.trim() || !cDate} onClick={() => void run(() => fieldCases.addCheck(c.id, cDate, cBy.trim(), cCheck.trim(), cResult.trim(), cSite), 'הבדיקה נשמרה.').then((ok) => ok && setOpen(null))}>שמור בדיקה</Btn>
              </div>
            )}
            {open?.id === c.id && open.mode === 'close' && (
              <div className="space-y-2 pt-1">
                <Field label="מה התברר בסוף (הסיבה)"><textarea className={inp} rows={3} value={outcome} onChange={(e) => setOutcome(e.target.value)} /></Field>
                <Field label="הפתרון שבוצע"><textarea className={inp} rows={3} value={resolution} onChange={(e) => setResolution(e.target.value)} /></Field>
                <Btn className="w-full" disabled={busy || !outcome.trim()} onClick={() => void run(() => fieldCases.close(c.id, outcome.trim(), resolution.trim()), 'המקרה נסגר ונשמר.').then((ok) => ok && setOpen(null))}>שמור וסגור</Btn>
              </div>
            )}
          </li>
        ))}
      </ul>

      {!adding ? <Btn kind="soft" className="w-full" onClick={() => setAdding(true)}>מקרה חדש</Btn> : (
        <div className="space-y-2 rounded-xl border border-line p-3">
          <div className="font-bold">מקרה חדש</div>
          <Field label="כותרת קצרה"><input className={inp} value={n.title} onChange={(e) => setN({ ...n, title: e.target.value })} placeholder="דוד 1: H009, נדלק רק אחרי הרבה ניסיונות" /></Field>
          <Field label="דוד / יחידה"><input className={inp} value={n.unit} onChange={(e) => setN({ ...n, unit: e.target.value })} placeholder="דוד 1" /></Field>
          <Field label="קודים (כמו בצג, מופרדים בפסיק)"><input dir="ltr" className={inp} value={n.codes} onChange={(e) => setN({ ...n, codes: e.target.value })} placeholder="H009, H004" /></Field>
          {codes.unknown.length > 0 && <p className="text-sm text-red-300">קוד לא מוכר: <bdi dir="ltr">{codes.unknown.join(', ')}</bdi></p>}
          <Field label="סימפטומים (מילים קצרות, מופרדות בפסיק)"><input className={inp} value={n.symptoms} onChange={(e) => setN({ ...n, symptoms: e.target.value })} placeholder="רואים להבה, נכבה מיד" /></Field>
          <Field label="מה ראו בשטח"><textarea className={inp} rows={3} value={n.seen} onChange={(e) => setN({ ...n, seen: e.target.value })} /></Field>
          <Field label="מה הספר אומר (עם עמוד, אם יש)"><textarea className={inp} rows={2} value={n.book} onChange={(e) => setN({ ...n, book: e.target.value })} /></Field>
          <Field label="לחשוב מחוץ לקופסה"><textarea className={inp} rows={2} value={n.outside} onChange={(e) => setN({ ...n, outside: e.target.value })} /></Field>
          <Field label="כיוונים לבדיקה, צפייה ומדידה בלבד (שורה לכל כיוון)"><textarea className={inp} rows={4} value={n.checks} onChange={(e) => setN({ ...n, checks: e.target.value })} /></Field>
          <Field label="מלכודות"><textarea className={inp} rows={2} value={n.traps} onChange={(e) => setN({ ...n, traps: e.target.value })} /></Field>
          <div className="flex gap-2">
            <Btn className="flex-1" disabled={busy || !newOk} onClick={() => void run(() => fieldCases.add({
              id: `FC-${today()}-${Math.random().toString(36).slice(2, 8)}`, codes: codes.ids, unit_label: n.unit.trim(), case_date: today(), author: 'מני מנשס',
              title_he: n.title.trim(), seen_he: n.seen.trim(), book_he: n.book.trim(), outside_he: n.outside.trim(), checks_he: split(n.checks, /\r?\n/).join('\n'),
              traps_he: n.traps.trim(), symptoms: split(n.symptoms, /,/),
            }), 'המקרה נשמר.').then((ok) => { if (ok) { setAdding(false); setN({ title: '', unit: '', codes: '', symptoms: '', seen: '', book: '', outside: '', checks: '', traps: '' }); } })}>שמור מקרה</Btn>
            <Btn kind="ghost" onClick={() => setAdding(false)}>ביטול</Btn>
          </div>
        </div>
      )}
    </Card>
  );
}
