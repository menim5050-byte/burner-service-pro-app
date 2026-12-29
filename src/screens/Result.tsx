import type { BookParam, CatalogRecord, Decision, DecisionState, UserInput, Variant } from '../engine/types';
import { FieldCasesCard, isolateLatin } from './FieldCases';
import { ParamCard } from './Params';
import { Accordion, Btn, Card, Ltr, SafetyNote, SourceChip, Tag, TopBar } from '../ui/parts';

export const STATE_HE: Record<DecisionState, { label: string; tone: 'ok' | 'steam' | 'accent' | 'mute' }> = {
  matched: { label: 'נמצאה רשומה מאומתת', tone: 'ok' },
  needs_review: { label: 'ממתין לאימות', tone: 'steam' },
  needs_input: { label: 'חסר פרט אחד', tone: 'accent' },
  ambiguous: { label: 'נדרשת בחירה', tone: 'accent' },
  not_found: { label: 'לא נמצא', tone: 'mute' },
  refer_to_authorized_service: { label: 'הפניה לאיש מוסמך', tone: 'accent' },
};

export function Result({ decision, input, setInput, onBack, setVariant, onSummary, onRetype, history, paramNo, onParam, onAsk }: {
  decision: Decision; input: UserInput; setInput: (i: UserInput) => void; onBack: () => void;
  setVariant: (v: Variant | null) => void; onSummary: () => void; onRetype: () => void;
  /** How often this code is in the unit's log, and when last (field memory, Meni 10.12.2026). */
  history?: { count: number; last: string } | undefined;
  /** The typed number is also a LAMTEC parameter: offered apart from the code. */
  paramNo?: string | undefined; onParam?: ((no: string) => void) | undefined;
  /** A sentence that holds a code may still be a question for the assistant. */
  onAsk?: ((text: string) => void) | undefined;
}) {
  const st = STATE_HE[decision.state];
  const d = decision.behind ?? decision;
  return (
    <div className="enter">
      <TopBar title="תוצאה" onBack={onBack} />
      <div className="px-4 pt-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm text-mute">הוזן</div>
            <bdi dir={/[\u0590-\u05FF]/.test(d.rawInput) ? 'rtl' : 'ltr'} className={`block font-extrabold ${d.rawInput.trim().length > 8 ? 'text-2xl' : 'text-4xl tracking-wider'}`}>{d.rawInput.trim() || '—'}</bdi>
          </div>
          <Tag tone={st.tone}>{st.label}</Tag>
        </div>

        {decision.state === 'refer_to_authorized_service' && (
          <Card className="border-accent/50 space-y-2">
            <div className="flex items-center gap-2 text-blue-300 font-bold">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /></svg>
              פעולה בציוד
            </div>
            <p className="text-lg">{decision.messageHe}</p>
          </Card>
        )}

        {paramNo && onParam && (
          <Card className="space-y-2">
            <p><Ltr>{paramNo}</Ltr> הוא גם מספר של פרמטר בבקר <Ltr>LAMTEC</Ltr>. פרמטר וקוד תקלה הם דברים שונים.</p>
            <Btn read kind="soft" onClick={() => onParam(paramNo)}>הצג פרמטר <Ltr>{paramNo}</Ltr></Btn>
          </Card>
        )}
        {d.state === 'matched' && d.card && (
          <Card className="border-ok/40 space-y-3">
            <div className="flex items-center gap-2"><Ltr className="text-xl font-extrabold">{d.card.canonicalCode}</Ltr>{d.card.isDemo && <Tag tone="steam">דמו</Tag>}</div>
            <div data-noread dir="ltr" className="font-mono text-left text-sm bg-bg/60 rounded-lg p-3">{d.card.originalText}</div>
            <p className="text-lg leading-relaxed">{d.card.explanationHe}</p>
            <div className="space-y-2">{d.card.sources.filter((s) => s.kind === 'code_definition').map((s, i) => <SourceChip key={i} s={s} />)}</div>
            <div className="text-sm text-mute">חל על: <Ltr>{d.card.applicability.manufacturer} {d.card.applicability.family}</Ltr></div>
          </Card>
        )}

        {d.state === 'matched' && d.card?.bookChecks && <BookChecks c={d.card.bookChecks} code={d.card.canonicalCode} />}
        {d.state === 'matched' && d.card && !d.card.bookChecks && !d.card.isDemo && (
          <Card><p className="text-sm text-slate-300">חסר בספר: מתחת לקוד הזה הספר נותן רק את התיאור שלמעלה, בלי סיבות ובלי בדיקות.</p></Card>
        )}
        {d.state === 'matched' && d.card && <FieldCasesCard cases={d.card.fieldCases} history={history} />}

        {d.state === 'needs_review' && d.pending && (
          <Card className="border-steam/50 space-y-3">
            {d.pending.draftExplanationHe ? (
              <div className="space-y-1">
                <Tag tone="steam">תרגום, טרם אושר</Tag>
                <p className="text-lg leading-relaxed">{d.pending.draftExplanationHe}</p>
              </div>
            ) : <p className="font-bold text-steam">{d.messageHe}</p>}
            <div data-noread={d.pending.draftExplanationHe ? true : undefined}>
              <div className="text-sm text-mute mb-1">הנוסח בספר (S3)</div>
              <div dir="ltr" className="font-mono text-left text-sm bg-bg/60 rounded-lg p-3">{d.pending.originalText}</div>
            </div>
            {d.pending.sources.filter((s) => s.kind === 'code_definition').map((s, i) => <SourceChip key={i} s={s} />)}
            {!d.pending.draftExplanationHe && <p className="text-sm text-slate-300">אין עדיין תרגום לעברית לקוד הזה.</p>}
          </Card>
        )}

        {d.state === 'needs_input' && d.askOne && (
          <Card className="border-accent/50 space-y-3">
            <p className="text-lg font-bold">{d.askOne.questionHe}</p>
            {d.askOne.field === 'confirmedCode' && d.readingSuggestion && (
              <div className="grid grid-cols-2 gap-2">
                <Btn onClick={() => setInput({ ...input, confirmedCode: d.readingSuggestion })}>כן, <Ltr>{d.readingSuggestion}</Ltr></Btn>
                <Btn kind="soft" onClick={onRetype}>לא, אקליד שוב</Btn>
              </div>
            )}
            {d.askOne.field === 'variant' && (
              <div className="grid gap-2">
                <Btn read onClick={() => setVariant('OEM')}><Ltr>ETAMATIC OEM</Ltr></Btn>
                <Btn read onClick={() => setVariant('S_OEM')}><Ltr>ETAMATIC S OEM</Ltr></Btn>
                <Btn kind="soft" onClick={onSummary}>לא יודע, המשך לסיכום</Btn>
              </div>
            )}
          </Card>
        )}

        {(d.state === 'not_found' || d.state === 'ambiguous') && (
          <Card className="space-y-3">
            <p className="text-lg">{d.messageHe}</p>
            {d.candidateCodes && (
              <div className="flex flex-wrap gap-2">
                {d.candidateCodes.map((c) => (
                  <Btn read key={c} kind="soft" onClick={() => setInput({ ...input, rawText: c, confirmedCode: c })}><Ltr>{c}</Ltr></Btn>
                ))}
              </div>
            )}
            <Btn kind="soft" onClick={onRetype}>הקלד קוד אחר</Btn>
          </Card>
        )}

        {onAsk && decision.state !== 'refer_to_authorized_service' && /[\u0590-\u05FF]/.test(d.rawInput) && d.rawInput.trim().split(/\s+/).length >= 3 && (
          <Btn read kind="soft" className="w-full" onClick={() => onAsk(d.rawInput.trim())}>זו שאלה? העבר אותה לעוזר</Btn>
        )}

        {d.generalSources.length > 0 && (
          <div className="space-y-2">
            <h2 className="font-bold">הקשר מהספר <span className="text-sm font-normal text-mute">(לא הגדרת הקוד)</span></h2>
            {d.generalSources.map((s, i) => <SourceChip key={i} s={s} />)}
          </div>
        )}

        <Btn className="w-full" onClick={onSummary}>סיכום לטכנאי</Btn>

        <Accordion title="פרטים הנדסיים">
          <div className="row">כלל שהופעל: <Ltr>{d.ruleId}</Ltr></div>
          <div className="row">גרסת לוגיקה: <Ltr>{d.logicVersion}</Ltr> · גרסת תוכן: <Ltr>{d.contentVersion}</Ltr></div>
          <div className="row">קלט גולמי: <Ltr>"{d.rawInput}"</Ltr></div>
          <div className="row">מצב: <Ltr>{d.state}</Ltr></div>
        </Accordion>
        <SafetyNote />
      </div>
    </div>
  );
}

/** Split the book text into short lines a technician can scan: one sentence per line ("1." stays with its step).
 * Only a full stop or "!" ends a line: a line ending in ":" or ";" stays with what follows (H004 "e.g.: ...; ..."). */
function lines(t: string): string[] {
  const out: string[] = [];
  for (const part of t.split(/(?<=[.!])\s+/)) {
    if (out.length && /^\d+\.$/.test(out[out.length - 1]!)) out[out.length - 1] += ' ' + part; else out.push(part);
  }
  return out.filter((x) => x.trim()).map(isolateLatin);
}

/** What the LAMTEC book says under the code (S3 §10.4): faithful Hebrew, the book's English below (Meni, 8.12.2026). */
export function BookChecks({ c, code }: { c: NonNullable<CatalogRecord['bookChecks']>; code: string }) {
  return (
    <Card className="border-steam/40 space-y-3">
      <h2 className="font-extrabold text-lg">מה ספר היצרן אומר לבדוק</h2>
      {c.see && <p className="text-sm text-slate-300">בספר כתוב מתחת ל־<Ltr>{code}</Ltr>: "ראה <Ltr>S{c.see}</Ltr>". זה הטקסט של קוד <Ltr>{c.see}</Ltr>:</p>}
      <ol className="space-y-2 list-decimal ps-5">
        {lines(c.he).map((l, i) => <li key={i} className="leading-relaxed">{l}</li>)}
      </ol>
      <p className="text-sm text-red-300">לטכנאי מוסמך בלבד, לפי נוהל האתר. האפליקציה לא ממליצה לשחרר תקלה, לשנות פרמטר או להחזיר את הדוד לעבודה.</p>
      <Accordion title="הנוסח בספר (S3, אנגלית)">
        <div dir="ltr" className="font-mono text-left text-sm whitespace-pre-line">{c.en}</div>
      </Accordion>
      {c.params && c.params.length > 0 && <BookParams params={c.params} />}
    </Card>
  );
}

/** Each parameter the book names under the code, explained from the book with its page (Meni, 10.12.2026). */
function BookParams({ params }: { params: BookParam[] }) {
  const gaps = params.filter((p) => !p.book).map((p) => p.no);
  return (
    <div className="space-y-2 pt-1">
      <h3 className="font-bold">מה אומרים הפרמטרים האלה, לפי הספר</h3>
      {params.filter((p) => p.book).map((p) => <ParamCard key={p.no} p={p} />)}
      {gaps.length > 0 && (
        <p className="text-sm text-slate-300">
          חסר בספר: אין בספר הסבר נפרד {gaps.length > 1 ? 'לפרמטרים' : 'לפרמטר'} {gaps.map((n, i) => <span key={n}>{i > 0 && ', '}<Ltr>{n}</Ltr></span>)}. מה שהספר כותב {gaps.length > 1 ? 'עליהם' : 'עליו'} מופיע בטקסט שלמעלה.
        </p>
      )}
    </div>
  );
}
