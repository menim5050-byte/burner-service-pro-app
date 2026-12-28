// Owner only (Meni, 24.12.2026): the panel's DATA BACKUP window. The files that SAVE DATA writes to a USB stick
// are picked here and kept unchanged. Files only: the app never connects to the panel or to a controller.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PanelFileRow, PanelFilesApi } from '../data/api';
import { decodeFile, inspectPanelFile, MAX_RAW_BYTES, PANEL_KINDS, PanelFileError, type FileProblem, type PanelFileInfo, type PanelKind } from '../panel/csv';
import { canPack, pack, sha256Hex, unpack } from '../panel/pack';
import { Accordion, Btn, Card, Ltr, manualHref, Tag, TopBar } from '../ui/parts';

const MAX_PACKED = 6_000_000;   // same limit as the server
const dmy = (iso: string) => iso.slice(0, 10).split('-').reverse().join('.');
/** Server time → the date here, not the UTC date. */
const localDay = (at: string) => new Date(at).toLocaleDateString('en-GB').replaceAll('/', '.');
const num = (n: number) => n.toLocaleString('he-IL');
const heOf = (k: PanelKind) => PANEL_KINDS.find((x) => x.kind === k)!.he;

type Problem = FileProblem | 'unreadable' | 'no_pack';
const PROBLEM: Record<Problem, string> = {
  empty: 'הקובץ ריק.',
  too_big: 'הקובץ גדול מדי לשמירה באפליקציה.',
  not_text: 'זה לא קובץ טבלה (CSV). בחר את הקובץ שהפאנל שמר.',
  unreadable: 'לא הצלחתי לקרוא את הקובץ. בדוק שהדיסק־און־קי מחובר ונסה שוב.',
  no_pack: 'הדפדפן הזה ישן מדי לשמירת קבצים. עדכן אותו או נסה ממחשב.',
};

interface Ready { name: string; info: PanelFileInfo; packed: string; sha: string; bytes: number }
type Picked = { name: string; ready: Ready } | { name: string; problem: Problem };

async function prepare(f: File): Promise<Picked> {
  const name = f.name.slice(0, 200) || 'file';
  try {
    if (!canPack()) return { name, problem: 'no_pack' };
    if (f.size > MAX_RAW_BYTES) return { name, problem: 'too_big' };
    const bytes = new Uint8Array(await f.arrayBuffer());
    const info = inspectPanelFile(decodeFile(bytes));
    const packed = await pack(bytes);
    if (packed.length > MAX_PACKED) return { name, problem: 'too_big' };
    return { name, ready: { name, info, packed, sha: await sha256Hex(bytes), bytes: bytes.length } };
  } catch (e) { return { name, problem: e instanceof PanelFileError ? e.problem : 'unreadable' }; }
}

function Dates({ from, to }: { from: string | null; to: string | null }) {
  return from && to ? <>תאריכים: <Ltr>{dmy(from)}</Ltr> עד <Ltr>{dmy(to)}</Ltr></> : <>טווח התאריכים לא ודאי</>;
}

function Sample({ info, max = 30 }: { info: PanelFileInfo; max?: number }) {
  return (
    <div className="space-y-1">
      <div className="text-xs text-mute">השורות הראשונות, כמו שהן כתובות בקובץ:</div>
      <div data-noread dir="ltr" className="overflow-x-auto rounded-xl border border-line bg-bg/60">
        <table className="text-xs text-left"><tbody>
          {info.sample.slice(0, max).map((r, i) => <tr key={i} className="border-b border-line last:border-0">{r.map((c, j) => <td key={j} className="px-2 py-1 whitespace-nowrap"><bdi>{c.slice(0, 80)}</bdi></td>)}</tr>)}
        </tbody></table>
      </div>
    </div>
  );
}

function SavedFile({ f, api, onRemoved }: { f: PanelFileRow; api: PanelFilesApi; onRemoved: () => void }) {
  const [view, setView] = useState<PanelFileInfo | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [ask, setAsk] = useState(false);
  const run = async (what: () => Promise<void>, fail: string) => { setBusy(true); setErr(''); try { await what(); } catch { setErr(fail); } finally { setBusy(false); } };
  /** The stored copy, only if it is byte for byte the file that was saved. */
  const withBytes = (use: (bytes: Uint8Array) => void) => run(async () => {
    const packed = await api.content(f.id);
    const bytes = await unpack(packed).catch(() => null);
    if (!bytes || await sha256Hex(bytes) !== f.sha256) { setErr('העותק השמור פגום. מחק אותו וטען את הקובץ שוב מהדיסק־און־קי.'); return; }
    use(bytes);
  }, 'הקובץ לא נפתח. בדוק חיבור ונסה שוב.');
  const show = () => withBytes((bytes) => setView(inspectPanelFile(decodeFile(bytes), 30)));
  const download = () => withBytes((bytes) => {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = f.file_name; a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  });
  return (
    <li className="rounded-xl bg-card2 border border-line p-3 space-y-2">
      <div className="font-bold break-all"><bdi dir="ltr">{f.file_name}</bdi></div>
      <div className="text-sm text-mute">{num(f.row_count)} שורות · <Dates from={f.date_from} to={f.date_to} /> · נשמר ב־<Ltr>{localDay(f.created_at)}</Ltr></div>
      {err && <p className="text-sm text-red-300">{err}</p>}
      {view && <Sample info={view} />}
      {ask ? (
        <div className="space-y-2">
          <p className="text-sm">למחוק את הקובץ מהאפליקציה? אי אפשר לשחזר, אלא רק לטעון אותו שוב.</p>
          <div className="flex gap-2">
            <Btn kind="soft" disabled={busy} onClick={() => void run(async () => { await api.remove(f.id); onRemoved(); }, 'הקובץ לא נמחק. בדוק חיבור ונסה שוב.')}>כן, למחוק</Btn>
            <Btn kind="ghost" disabled={busy} onClick={() => setAsk(false)}>ביטול</Btn>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Btn kind="soft" disabled={busy} onClick={() => (view ? setView(null) : void show())}>{busy ? 'פותח…' : view ? 'סגור' : 'הצג'}</Btn>
          <Btn kind="soft" disabled={busy} onClick={() => void download()}>הורד</Btn>
          <Btn kind="ghost" disabled={busy} onClick={() => setAsk(true)}>מחק</Btn>
        </div>
      )}
    </li>
  );
}

function KindCard({ kind, he, en, saved, all, api, onChanged }: { kind: PanelKind; he: string; en: string; saved: PanelFileRow[]; all: PanelFileRow[]; api: PanelFilesApi; onChanged: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<Picked[]>([]);
  const [work, setWork] = useState(''); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  const pick = async (files: File[]) => {
    setMsg(''); setErr(''); const out: Picked[] = [];
    for (const [i, f] of files.entries()) { setWork(`קורא קובץ ${i + 1} מתוך ${files.length}…`); out.push(await prepare(f)); }
    setPicked(out); setWork('');
  };
  const storedAs = (sha: string) => all.find((f) => f.sha256 === sha);
  const ready = picked.flatMap((p) => ('ready' in p && !storedAs(p.ready.sha) ? [p.ready] : []))
    .filter((r, i, a) => a.findIndex((x) => x.sha === r.sha) === i);
  const save = async () => {
    setErr(''); setMsg(''); let done = 0;
    try {
      for (const r of ready) {
        setWork(`שומר קובץ ${done + 1} מתוך ${ready.length}…`);
        await api.add({ kind, file_name: r.name, sha256: r.sha, raw_bytes: r.bytes, row_count: r.info.rows, date_from: r.info.dates?.from ?? null, date_to: r.info.dates?.to ?? null, content_gz_b64: r.packed });
        done++;
      }
      setPicked([]); setMsg(done === 1 ? 'הקובץ נשמר.' : `${done} קבצים נשמרו.`);
    } catch {
      const left = new Set(ready.slice(done).map((r) => r.sha));
      setPicked((ps) => ps.filter((p) => !('ready' in p) || left.has(p.ready.sha)));
      setErr(`נשמרו ${done} מתוך ${ready.length}. בדוק חיבור ולחץ שוב על שמירה.`);
    } finally { setWork(''); onChanged(); }
  };
  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div><h2 className="font-extrabold">{he}</h2><div className="text-xs text-mute"><Ltr>{en}</Ltr></div></div>
        <Tag tone={saved.length ? 'ok' : 'mute'}>{saved.length ? `${num(saved.length)} שמורים` : 'אין עדיין'}</Tag>
      </div>
      <input ref={input} type="file" multiple hidden aria-label={`קבצים: ${he}`}
        onChange={(e) => { const fs = Array.from(e.target.files ?? []); e.target.value = ''; if (fs.length) void pick(fs); }} />
      <Btn kind="soft" className="w-full" disabled={!!work} onClick={() => input.current?.click()}>בחר קבצים מהדיסק־און־קי</Btn>
      {picked.map((p, i) => {
        if (!('ready' in p)) return <p key={i} className="text-sm text-red-300"><bdi dir="ltr" className="break-all">{p.name}</bdi>: {PROBLEM[p.problem]}</p>;
        const r = p.ready; const dup = storedAs(r.sha);
        return (
          <div key={i} className="rounded-xl border border-accent/50 p-3 space-y-2">
            <div className="font-bold break-all"><bdi dir="ltr">{r.name}</bdi></div>
            <div className="text-sm text-mute">{num(r.info.rows)} שורות · {num(r.info.columns)} עמודות · <Dates from={r.info.dates?.from ?? null} to={r.info.dates?.to ?? null} /></div>
            {dup ? <p className="text-sm text-steam">הקובץ הזה כבר שמור תחת "{heOf(dup.kind)}", ולא יישמר שוב.</p> : <Sample info={r.info} max={i < 3 ? 8 : 3} />}
          </div>
        );
      })}
      {ready.length > 0 && <>
        <p className="text-sm">בדוק שאלה באמת הנתונים של "{he}", ואז שמור.</p>
        <Btn className="w-full" disabled={!!work} onClick={() => void save()}>{ready.length === 1 ? 'שמור באפליקציה' : `שמור ${ready.length} קבצים באפליקציה`}</Btn>
      </>}
      {picked.length > 0 && !work && <Btn kind="ghost" className="w-full" onClick={() => setPicked([])}>ביטול</Btn>}
      <div role="status" className="text-sm">
        {work && <p className="text-mute">{work}</p>}{msg && <p className="text-ok">{msg}</p>}{err && <p className="text-red-300">{err}</p>}
      </div>
      {saved.length > 0 && (
        <Accordion title="הקבצים השמורים"><ul className="space-y-2">{saved.map((f) => <SavedFile key={f.id} f={f} api={api} onRemoved={onChanged} />)}</ul></Accordion>
      )}
    </Card>
  );
}

export function PanelData({ api, unitTag, onBack }: { api: PanelFilesApi; unitTag: string; onBack: () => void }) {
  const [files, setFiles] = useState<PanelFileRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => { setFailed(false); api.list().then(setFiles).catch(() => setFailed(true)); }, [api]);
  useEffect(load, [load]);
  const book = manualHref('S2', 13);
  return (
    <div className="enter">
      <TopBar title="נתוני הפאנל (USB)" onBack={onBack} />
      <div className="p-4 space-y-4">
        <Card className="space-y-3">
          <div className="flex flex-wrap items-center gap-2"><Tag tone="accent">רק אתה רואה את החלון הזה</Tag><span className="text-sm text-mute">יחידה <bdi>{unitTag}</bdi></span></div>
          <p>כאן מעבירים לאפליקציה את ההיסטוריה שהפאנל שומר על דיסק־און־קי: 90 הימים האחרונים, בלי היום הנוכחי.</p>
          <img src={`${import.meta.env.BASE_URL}hmi-images/S2-p013-1.webp`} width={900} height={674} alt="צילום מסך מהספר: PANEL DATA BACK-UP" className="w-full h-auto rounded-xl border border-line" />
          <ol className="list-decimal ps-5 space-y-1.5 text-[0.95rem]">
            <li>חבר דיסק־און־קי לשקע <Ltr>USB</Ltr> שבגב הפאנל.</li>
            <li>בדף הגדרות הפאנל לחץ על <Ltr>DATA BACKUP</Ltr>.</li>
            <li>לחץ על <Ltr>SAVE DATA</Ltr> בכל אחת מחמש השורות. בזמן הכתיבה מופיע חיווי בצג.</li>
            <li>חבר את הדיסק־און־קי למחשב או לטלפון, ובחר את הקבצים למטה, כל סוג במקום שלו.</li>
          </ol>
          <p className="text-sm text-mute">פעולה בפאנל לפי נוהל האתר. שלבים 1 עד 3 לפי ספר <Ltr>UNICAL</Ltr>, עמודים <Ltr>12-14</Ltr>.{' '}
            {book && <a href={book} target="_blank" rel="noopener" className="text-accent font-bold underline underline-offset-2">פתח בספר</a>}</p>
          <p className="text-sm text-steam">חסר בספר: איך הקבצים בנויים (עמודות, יחידות, כל כמה זמן נרשמת מדידה). לכן בשלב הזה האפליקציה שומרת ומציגה את הקבצים כמו שהם, ולא מסיקה מהם מסקנות.</p>
          <p className="text-sm text-mute">האפליקציה קוראת קבצים בלבד. היא לא מתחברת לפאנל או לבקר.</p>
        </Card>
        {failed && <Card className="space-y-3"><p className="text-red-300">רשימת הקבצים לא נטענה. בדוק חיבור ונסה שוב.</p><Btn className="w-full" onClick={load}>נסה שוב</Btn></Card>}
        {!files && !failed && <Card><p className="text-mute">טוען את הקבצים השמורים…</p><div className="h-5 w-2/3 rounded bg-card2 animate-pulse mt-3" /></Card>}
        {files && PANEL_KINDS.map((k) => <KindCard key={k.kind} {...k} saved={files.filter((f) => f.kind === k.kind)} all={files} api={api} onChanged={load} />)}
      </div>
    </div>
  );
}
