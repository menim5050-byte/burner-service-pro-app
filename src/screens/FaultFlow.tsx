import { useState } from 'react';
import type { FieldReportKind, Stage, UserInput } from '../engine/types';
import { Btn, Choice, Ltr, TopBar } from '../ui/parts';

const STAGES: [Stage, string][] = [
  ['before_ignition', 'לפני הצתה'],
  ['around_ignition', 'סביב הצתה'],
  ['during_operation', 'במהלך עבודה'],
  ['restart_attempt', 'סביב ניסיון התנעה חוזר'],
  ['unknown', 'לא יודע'],
];

const REPORTS: [FieldReportKind, string][] = [
  ['flame_seen_by_eye', 'ראיתי להבה בעין'],
  ['valves_closed', 'שמעתי או ראיתי סגירת ברזים'],
  ['retry_succeeded', 'המבער נדלק בניסיון חוזר'],
  ['parameter_change_reported', 'שונה פרמטר בעבר'],
];

/** One focused question per step. Every step after the code can be skipped. */
export function FaultFlow({ input, setInput, onBack, onDone }: {
  input: UserInput; setInput: (i: UserInput) => void; onBack: () => void; onDone: () => void;
}) {
  const [step, setStep] = useState(0);
  const [code, setCode] = useState(input.rawText);
  const [hours, setHours] = useState(input.opHours ? String(input.opHours.value) : '');
  const [note, setNote] = useState(input.question ?? '');
  const patch = (p: Partial<UserInput>) => setInput({ ...input, ...p });
  const total = 4;

  const next = () => (step < total - 1 ? setStep(step + 1) : onDone());
  const toggle = (k: FieldReportKind, text: string) => {
    const has = input.fieldReports.some((r) => r.kind === k);
    patch({ fieldReports: has ? input.fieldReports.filter((r) => r.kind !== k) : [...input.fieldReports, { kind: k, text }] });
  };

  return (
    <div className="enter">
      <TopBar title="יש תקלה" onBack={step === 0 ? onBack : () => setStep(step - 1)} />
      <div className="px-4 pt-4">
        <div className="flex gap-1.5 mb-5" aria-label={`שלב ${step + 1} מתוך ${total}`}>
          {Array.from({ length: total }, (_, i) => (
            <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-accent' : 'bg-line'}`} />
          ))}
        </div>

        {step === 0 && (
          <div className="space-y-4">
            <h2 className="text-2xl font-extrabold">מה כתוב בצג?</h2>
            <p className="text-mute">הקלד את הקוד בדיוק כמו שהוא מופיע, כולל אותיות ואפסים.</p>
            <input dir="ltr" autoFocus value={code} onChange={(e) => setCode(e.target.value)} placeholder="H009"
              className="w-full h-20 text-center text-4xl font-extrabold tracking-widest bg-card border-2 border-line rounded-2xl focus:border-accent outline-none placeholder:text-slate-600" />
            <div className="flex flex-wrap gap-2">
              <span className="text-sm text-mute self-center">דוגמאות:</span>
              {['H009', 'H004', '009', 'H777'].map((c) => (
                <button key={c} onClick={() => setCode(c)} className="min-h-11 px-4 rounded-full bg-card2 border border-line"><Ltr>{c}</Ltr></button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <Btn kind="soft" disabled={!code.trim()} onClick={() => { patch({ rawText: code, confirmedCode: undefined }); onDone(); }}>ישר לתוצאה</Btn>
              <Btn disabled={!code.trim()} onClick={() => { patch({ rawText: code, confirmedCode: undefined }); next(); }}>המשך לתיעוד</Btn>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3">
            <h2 className="text-2xl font-extrabold">התקלה מוצגת עכשיו, או שזו רשומה מההיסטוריה?</h2>
            <Choice label="תקלה נוכחית" sub="הקוד מוצג כרגע בצג" selected={input.displayKind === 'current'} onClick={() => { patch({ displayKind: 'current', historyIndex: undefined }); next(); }} />
            <Choice label="רשומת היסטוריה" sub="הבקר שומר את 10 התקלות האחרונות" selected={input.displayKind === 'history'} onClick={() => { patch({ displayKind: 'history' }); next(); }} />
            <Choice label="לא יודע" selected={input.displayKind === 'unknown'} onClick={() => { patch({ displayKind: 'unknown' }); next(); }} />
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <h2 className="text-2xl font-extrabold">באיזה שלב זה קרה?</h2>
            {STAGES.map(([s, label]) => (
              <Choice key={s} label={label} selected={input.stage === s} onClick={() => { patch({ stage: s }); next(); }} />
            ))}
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-2xl font-extrabold">מה עוד ראית?</h2>
            <p className="text-mute text-sm">סמן רק מה שראית בעצמך. זה נשמר כדיווח שטח, לא כאימות של הבקר.</p>
            <div className="space-y-2">
              {REPORTS.map(([k, label]) => (
                <Choice key={k} label={(input.fieldReports.some((r) => r.kind === k) ? '✓ ' : '') + label}
                  selected={input.fieldReports.some((r) => r.kind === k)} onClick={() => toggle(k, label)} />
              ))}
            </div>
            <label className="block">
              <span className="text-sm font-medium">מונה שעות עבודה מהצג <Ltr className="text-mute">[h]</Ltr></span>
              <input inputMode="numeric" dir="ltr" value={hours} onChange={(e) => setHours(e.target.value.replace(/\D/g, ''))}
                placeholder="למשל 18523" className="mt-1 w-full h-12 px-4 bg-card border border-line rounded-xl focus:border-accent outline-none" />
              <span className="text-[13px] text-mute">זה מונה ולא תאריך. אפשר להשאיר ריק.</span>
            </label>
            <label className="block">
              <span className="text-sm font-medium">הערה או שאלה לטכנאי</span>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3}
                className="mt-1 w-full p-3 bg-card border border-line rounded-xl focus:border-accent outline-none" />
            </label>
            <Btn className="w-full" onClick={() => {
              patch({ opHours: hours ? { value: Number(hours), unit: 'h' } : undefined, question: note.trim() || undefined });
              onDone();
            }}>הצג תוצאה</Btn>
          </div>
        )}

        {step > 0 && step < 3 && (
          <button onClick={next} className="mt-4 w-full min-h-12 text-mute hover:text-slate-100">דלג</button>
        )}
      </div>
    </div>
  );
}
