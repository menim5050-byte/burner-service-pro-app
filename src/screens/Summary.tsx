import { useState } from 'react';
import type { Decision, SummaryItem } from '../engine/types';
import { Btn, Card, Ltr, Tag, TopBar } from '../ui/parts';

const CLASS_TAG: Record<SummaryItem['class'], { label: string; tone: 'steam' | 'ok' | 'mute' }> = {
  field_reported: { label: 'דווח בשטח', tone: 'steam' },
  proven_in_manual: { label: 'הוכח בספר', tone: 'ok' },
  pending_verification: { label: 'ממתין לאימות', tone: 'mute' },
};

/** "Pending" means different things per section: a missing field the technician fills in on site, or an untested guess. */
function Section({ title, items, empty, pendingLabel, note }: { title: string; items: SummaryItem[]; empty: string; pendingLabel?: string; note?: string }) {
  return (
    <Card>
      <h2 className="font-extrabold text-lg mb-2">{title}</h2>
      {items.length === 0 ? <p className="text-mute text-sm">{empty}</p> : (
        <ul className="space-y-2.5">
          {items.map((it, i) => (
            <li key={i} className="row border-b border-line/60 last:border-0 pb-2.5 last:pb-0">
              <div className="flex items-start justify-between gap-2">
                <span>{it.textHe}</span>
                <Tag tone={CLASS_TAG[it.class].tone}>{it.class === 'pending_verification' && pendingLabel ? (it.textHe.startsWith('חסר: הגדרת קוד') ? 'לא נמצא בספר' : pendingLabel) : CLASS_TAG[it.class].label}</Tag>
              </div>
              {it.quote && <div className="text-sm text-slate-300 mt-0.5">„<bdi>{it.quote}</bdi>”</div>}
            </li>
          ))}
        </ul>
      )}
      {note && items.length > 0 && <p className="text-[13px] text-mute mt-2">{note}</p>}
    </Card>
  );
}

function toText(d: Decision): string {
  const s = d.summary;
  const fmt = (items: SummaryItem[]) => items.map((i) => `- ${i.textHe}${i.quote ? `: "${i.quote}"` : ''}`).join('\n') || '- אין';
  return [
    `Burner Service Pro – סיכום לטכנאי${s.meta.isDemo ? ' (דמו)' : ''}`,
    `קוד: ${d.rawInput}`,
    '', 'מה ראינו:', fmt(s.seen),
    '', 'מה אומת:', fmt(s.proven),
    '', 'מה חסר:', fmt(s.missing),
    ...(s.hypotheses.length ? ['', 'השערות (לא נבדקו):', fmt(s.hypotheses)] : []),
    '', `למי להעביר: ${s.handTo}`,
    `[${s.meta.ruleId} · ${s.meta.logicVersion} · ${s.meta.contentVersion}]`,
  ].join('\n');
}

export function Summary({ decision: d, onBack, onSave, onHome }: {
  decision: Decision; onBack: () => void; onSave: (clientRequestId: string) => void | Promise<void>; onHome: () => void;
}) {
  const [copied, setCopied] = useState<'idle' | 'ok' | 'fail'>('idle');
  const [save, setSave] = useState<'idle' | 'saving' | 'ok' | 'fail'>('idle');
  // One id per opened summary: a double tap or a retry after a network error stores one event (A12).
  const [requestId] = useState(() => crypto.randomUUID());
  const doSave = async () => {
    setSave('saving');
    try { await onSave(requestId); setSave('ok'); } catch { setSave('fail'); }
  };
  const s = d.summary;

  const copy = async () => {
    try { await navigator.clipboard.writeText(toText(d)); setCopied('ok'); } catch { setCopied('fail'); }
  };

  return (
    <div className="enter">
      <TopBar title="סיכום לטכנאי" onBack={onBack} />
      <div className="px-4 pt-4 space-y-3">
        <div className="flex items-center gap-2"><span className="text-mute">קוד:</span><bdi dir={/[\u0590-\u05FF]/.test(d.rawInput) ? 'rtl' : 'ltr'} className="text-2xl font-extrabold">{d.rawInput || '—'}</bdi>{s.meta.isDemo && <Tag tone="steam">דמו</Tag>}</div>
        <Section title="מה ראינו" items={s.seen} empty="לא תועד." />
        <Section title="מה אומת" items={s.proven} empty="עדיין לא אומת דבר במסמך יצרן." />
        <Section title="מה חסר" items={s.missing} empty="לא חסר דבר." pendingLabel="להשלים בשטח"
          note="אלה פרטים שהטכנאי משלים: תקלה נוכחית או היסטוריה ושלב האירוע בשאלות של 'יש תקלה' (המשך לתיעוד), ווריאנט, גרסה, דלק ומבער הצתה לפי תווית הבקר והדוד." />
        {s.hypotheses.length > 0 && <Section title="השערות (לא נבדקו)" items={s.hypotheses} empty="" pendingLabel="לא נבדק" />}
        <Card className="border-accent/40">
          <h2 className="font-extrabold text-lg mb-1">למי להעביר</h2>
          <p>{s.handTo}</p>
        </Card>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Btn onClick={copy}>{copied === 'ok' ? 'הועתק ✓' : 'העתק סיכום'}</Btn>
          <Btn kind="soft" disabled={save === 'saving' || save === 'ok'} onClick={doSave}>{save === 'ok' ? 'נשמר ביומן ✓' : save === 'saving' ? 'שומר…' : 'שמור ביומן'}</Btn>
        </div>
        {save === 'fail' && <p className="text-sm text-red-300">השמירה לא הצליחה. בדוק חיבור ולחץ שוב. לחיצה חוזרת לא תיצור כפילות.</p>}
        {copied === 'fail' && (
          <div>
            <p className="text-sm text-mute mb-1">ההעתקה האוטומטית לא זמינה כאן. אפשר לסמן ולהעתיק:</p>
            <textarea readOnly value={toText(d)} rows={10} className="w-full p-3 text-sm bg-card border border-line rounded-xl" />
          </div>
        )}
        <Btn kind="ghost" className="w-full" onClick={onHome}>חזרה לבית</Btn>
        <p className="text-[12px] text-mute row">כלל <Ltr>{s.meta.ruleId}</Ltr> · <Ltr>{s.meta.logicVersion}</Ltr> · <Ltr>{s.meta.contentVersion}</Ltr></p>
      </div>
    </div>
  );
}
