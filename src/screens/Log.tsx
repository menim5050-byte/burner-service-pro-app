import type { Decision } from '../engine/types';
import { Btn, Card, Ltr, Tag, TopBar } from '../ui/parts';
import { STATE_HE } from './Result';

export interface LogEntry { id: string; at: string; decision: Pick<Decision, 'rawInput' | 'state' | 'summary'> }

export function Log({ entries, onBack, onClear, live, status }: {
  entries: LogEntry[]; onBack: () => void; onClear?: () => void; live?: boolean; status?: 'loading' | 'error' | 'ok';
}) {
  return (
    <div className="enter">
      <TopBar title="יומן תיעוד" onBack={onBack} />
      <div className="px-4 pt-4 space-y-3">
        <p className="text-sm text-mute">{live ? 'התיעוד נשמר בשרת. רואים אותו רק חברי האתר. אי אפשר לערוך או למחוק תיעוד שנשמר.' : 'באב־הטיפוס היומן נשמר רק בדפדפן הזה.'}</p>
        {status === 'loading' ? (
          <Card><p className="text-mute">טוען את היומן…</p></Card>
        ) : status === 'error' ? (
          <Card><p className="text-red-300">לא ניתן לטעון את היומן מהשרת. בדוק חיבור ונסה שוב.</p></Card>
        ) : entries.length === 0 ? (
          <Card><p className="text-mute">עדיין לא נשמר תיעוד. אחרי סיכום לטכנאי לוחצים "שמור ביומן".</p></Card>
        ) : (
          <ul className="space-y-2">
            {entries.map((e) => {
              const s = STATE_HE[e.decision.state] ?? { label: 'מצב לא מוכר', tone: 'mute' as const };
              return (
                <li key={e.id} className="bg-card border border-line rounded-xl p-4">
                  <div className="flex items-center justify-between">
                    <Ltr className="text-xl font-extrabold">{e.decision.rawInput || '—'}</Ltr>
                    <Tag tone={s.tone}>{s.label}</Tag>
                  </div>
                  <div className="text-sm text-mute mt-1">{e.at} · {e.decision.summary.seen.length} פריטי תצפית · {e.decision.summary.missing.length} חסרים</div>
                </li>
              );
            })}
          </ul>
        )}
        {onClear && entries.length > 0 && <Btn kind="ghost" className="w-full" onClick={onClear}>נקה יומן דמו</Btn>}
      </div>
    </div>
  );
}
