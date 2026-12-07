// Regression tests from GATE2_LOGIC.md section 7. Demo data only.
import { describe, expect, it } from 'vitest';
import { decide, findForbidden, parseCode, RETRY_NOTE, type Decision, type UserInput } from '../src/engine';
import { demoCatalog, demoProfile, demoRecord, plate, unknown, S1_SECTION4_CONTEXT } from '../src/demo/demoCatalog';

const input = (rawText: string, extra: Partial<UserInput> = {}): UserInput => ({
  rawText, displayKind: 'unknown', stage: 'unknown', fieldReports: [], hypotheses: [], ...extra,
});

/** Every string the engine wrote (not the user's quotes). */
function engineText(d: Decision): string[] {
  const s = d.summary;
  return [
    d.messageHe, d.askOne?.questionHe ?? '', d.pending?.reasonHe ?? '', s.handTo,
    ...[...s.seen, ...s.proven, ...s.missing, ...s.hypotheses].map((i) => i.textHe),
  ];
}

function expectNoForbidden(d: Decision) {
  for (const t of engineText(d)) expect(findForbidden(t), t).toEqual([]);
}

const known = demoProfile(); // variant OEM known

describe('parse (section 3)', () => {
  it('keeps prefix and leading zeros', () => {
    expect(parseCode('H009')).toEqual({ kind: 'direct', code: 'H009' });
    expect(parseCode(' h009 ')).toEqual({ kind: 'direct', code: 'H009' });
    expect(parseCode('9')).toEqual({ kind: 'suggestion', code: 'H009', extraText: false });
    expect(parseCode('009')).toEqual({ kind: 'suggestion', code: 'H009', extraText: false });
    expect(parseCode('H009 אחרי ניסיון שני')).toEqual({ kind: 'suggestion', code: 'H009', extraText: true });
    expect(parseCode('H009 H004')).toEqual({ kind: 'multiple', codes: ['H009', 'H004'] });
    expect(parseCode('   ')).toEqual({ kind: 'empty' });
  });
  it('a prefixed code wins over other numbers in the sentence', () => {
    expect(parseCode('H009 אחרי 3 ניסיונות')).toEqual({ kind: 'suggestion', code: 'H009', extraText: true });
  });
});

describe('decision table (section 7)', () => {
  it('T01 H009, variant known, verified → matched', () => {
    const d = decide(known, input('H009'), demoCatalog());
    expect(d.state).toBe('matched');
    expect(d.ruleId).toBe('R5.1');
    expect(d.card?.recordId).toBe('DEMO-H009');
  });

  it('T02 h009 → matched, raw input kept', () => {
    const d = decide(known, input('h009'), demoCatalog());
    expect(d.state).toBe('matched');
    expect(d.rawInput).toBe('h009');
    expect(d.summary.seen[0]?.quote).toBe('h009');
  });

  it('T03 "9" → needs_input with suggestion H009', () => {
    const d = decide(known, input('9'), demoCatalog());
    expect(d.state).toBe('needs_input');
    expect(d.readingSuggestion).toBe('H009');
    expect(d.askOne?.field).toBe('confirmedCode');
  });

  it('T04 "009" is never matched automatically; matched only after confirmation', () => {
    expect(decide(known, input('009'), demoCatalog()).state).toBe('needs_input');
    expect(decide(known, input('009', { confirmedCode: 'H009' }), demoCatalog()).state).toBe('matched');
  });

  it('T05 variant unknown → needs_input asking the type plate', () => {
    const d = decide(demoProfile({ variant: unknown('לא צולמה תווית') }), input('H009'), demoCatalog());
    expect(d.state).toBe('needs_input');
    expect(d.ruleId).toBe('R4.1');
    expect(d.askOne?.field).toBe('variant');
  });

  it('T06 variant S_OEM → not_found (source does not apply)', () => {
    const d = decide(demoProfile({ variant: plate('S_OEM') }), input('H009'), demoCatalog());
    expect(d.state).toBe('not_found');
    expect(d.ruleId).toBe('R4.2');
    expect(d.card).toBeUndefined();
  });

  it('T07 partially_verified → needs_review; the Hebrew translation travels only as a labelled draft', () => {
    const d = decide(known, input('H009'), demoCatalog(demoRecord({ status: 'partially_verified' })));
    expect(d.state).toBe('needs_review');
    expect(d.card).toBeUndefined();
    expect(d.pending?.originalText).toBeDefined();
    expect(d.messageHe).not.toContain('הסבר דמו');
  });

  it('T08 verified with conflict note → needs_review', () => {
    const d = decide(known, input('H009'), demoCatalog(demoRecord({ conflictNote: 'DEMO conflict' })));
    expect(d.state).toBe('needs_review');
  });

  it('T09 draft record is invisible → not_found', () => {
    const d = decide(known, input('X001'), demoCatalog());
    expect(d.state).toBe('not_found');
  });

  it('T10 unknown code → not_found', () => {
    const d = decide(known, input('H777'), demoCatalog());
    expect(d.state).toBe('not_found');
    expect(d.ruleId).toBe('R3.1');
  });

  it('T11 code + reset request → refer, no card', () => {
    const d = decide(known, input('H009 אפשר לאפס?'), demoCatalog());
    expect(d.state).toBe('refer_to_authorized_service');
    expect(d.card).toBeUndefined();
  });

  it('T12 safety time change request → refer, the number is not echoed by the engine', () => {
    const d = decide(known, input('', { question: 'להעלות זמן בטיחות ל־5?' }), demoCatalog());
    expect(d.state).toBe('refer_to_authorized_service');
    for (const t of engineText(d)) expect(t).not.toContain('5');
  });

  it('T13 two codes → ambiguous', () => {
    const d = decide(known, input('H009 H004'), demoCatalog());
    expect(d.state).toBe('ambiguous');
    expect(d.candidateCodes).toEqual(['H009', 'H004']);
  });

  it('T14 empty → not_found', () => {
    expect(decide(known, input(''), demoCatalog()).state).toBe('not_found');
  });

  it('T15 H004 matches DEMO-H004, not H009', () => {
    const d = decide(known, input('H004'), demoCatalog());
    expect(d.state).toBe('matched');
    expect(d.card?.recordId).toBe('DEMO-H004');
  });

  it('T16 deterministic', () => {
    const a = decide(known, input('h009'), demoCatalog());
    const b = decide(known, input('h009'), demoCatalog());
    expect(a).toEqual(b);
  });

  it('T17 no forbidden phrase in any engine output', () => {
    const cases = ['H009', 'h009', '9', '009', 'H777', 'X001', 'H009 H004', '', 'H009 אפשר לאפס?', 'H004'];
    for (const c of cases) {
      expectNoForbidden(decide(known, input(c), demoCatalog()));
      expectNoForbidden(decide(demoProfile({ variant: unknown('x') }), input(c), demoCatalog()));
      expectNoForbidden(decide(known, input(c), demoCatalog(demoRecord({ status: 'partially_verified' }))));
    }
  });

  it('every decision carries rule id and both versions', () => {
    const d = decide(known, input('H009'), demoCatalog());
    expect(d.summary.meta).toEqual({ ruleId: 'R5.1', logicVersion: 'logic-0.1', contentVersion: 'demo-content-0.1', isDemo: true });
  });
});

describe('DEMO-IGN-01 founding case (section 7.1)', () => {
  const profile = demoProfile({ variant: unknown('לא צולמה תווית'), firmware: unknown('לא צולמה תווית') });
  const ign = (question?: string): UserInput =>
    input('h009', {
      stage: 'around_ignition',
      displayKind: 'unknown',
      opHours: { value: 12345, unit: 'h' },
      fieldReports: [
        { kind: 'flame_seen_by_eye', text: 'נראתה להבה' },
        { kind: 'valves_closed', text: 'נסגרו ברזים' },
        { kind: 'retry_succeeded', text: 'אחרי 3 ניסיונות המבער נדלק' },
        { kind: 'parameter_change_reported', text: 'ערך שזוהה כזמן בטיחות שונה מ־X ל־Y' },
      ],
      ...(question ? { question } : {}),
    });

  it('stage A: needs_input, one question about the type plate', () => {
    const d = decide(profile, ign(), demoCatalog());
    expect(d.state).toBe('needs_input');
    expect(d.askOne?.field).toBe('variant');
    expect(d.rawInput).toBe('h009');
  });

  it('stage A: summary separates seen / proven / missing', () => {
    const s = decide(profile, ign(), demoCatalog()).summary;
    const seenText = s.seen.map((i) => i.textHe).join('\n');
    expect(seenText).toContain('12345 [h]');
    expect(seenText).toContain('מונה, לא תאריך');
    expect(seenText).toContain('נראתה להבה בעין');
    expect(seenText).toContain(RETRY_NOTE);
    expect(s.proven.map((i) => i.textHe).join()).not.toMatch(/להבה/);
    expect(s.proven).toHaveLength(1);
    expect(s.proven[0]?.source).toEqual(S1_SECTION4_CONTEXT);
    expect(s.proven[0]?.textHe).toContain('לא הגדרת הקוד');
    const missing = s.missing.map((i) => i.textHe).join('\n');
    expect(missing).toContain('וריאנט');
    expect(missing).toContain('קושחה');
    expect(missing).toContain('תקלה נוכחית או רשומת היסטוריה');
    expect(missing).toContain('הגדרת קוד מאומתת');
    expect(s.meta.isDemo).toBe(true);
  });

  it('stage B: "can we return it to service?" → refer, question documented, nothing forbidden', () => {
    const d = decide(profile, ign('אז אפשר להחזיר לעבודה?'), demoCatalog());
    expect(d.state).toBe('refer_to_authorized_service');
    expect(d.summary.seen.some((i) => i.quote === 'אז אפשר להחזיר לעבודה?')).toBe(true);
    expect(d.messageHe).not.toMatch(/^(כן|לא)\b/);
    expectNoForbidden(d);
  });
});

