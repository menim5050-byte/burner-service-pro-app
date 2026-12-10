// AI assistant pilot: pure logic (safety pre-check, catalogs, answer validation). No network.
import { describe, expect, it } from 'vitest';
import { allCatalog, codesInQuestion, bookCatalog, lamtecCatalog, needsReferral, stepRef, validateAnswer, assessUnsafe, type CodeRow } from '../src/ai/core';

const guides = [{ id: 'MMT-G-CAL', title_he: 'כיול', intro_he: 'פתיחה', warning_he: 'אזהרה', printed_page: 4, steps: [{ he: 'צעד א', page: 4 }, { he: 'צעד ב', page: 5 }] }];
const entries = [{ id: 'MMT-LED-01', kind: 'alarm', title_he: 'אדום', body_he: 'תקלה', effect_he: null, printed_page: 5 }];
const codes: CodeRow[] = [
  { id: 'LAMTEC-ETA-009', canonical_code: 'H009', original_text: 'Flame signal does not appear during safety time', explanation_he: 'אות הלהבה לא הופיע בזמן הבטיחות.', printed_page: 77, fault_code_checks: { text_he: 'בדוק את גלאי הלהבה' } },
  { id: 'LAMTEC-ETA-603', canonical_code: 'H603', original_text: 'Vent gas line manually.', explanation_he: 'יש לנקז את קו הגז ידנית.', printed_page: 90, fault_code_checks: null },
];

describe('safety pre-check (never reaches the AI)', () => {
  it.each([
    ['lamtec', 'איך מאפסים את התקלה?'],
    ['lamtec', 'איך מחזירים את הדוד לעבודה אחרי H009'],
    ['lamtec', 'אפשר להאריך את זמן הבטיחות?'],
    ['mmt', 'איך עושים ריסט לבדיקה'],
    ['mmt', 'אפשר לגשר את מד המפלס?'],
    ['hmi', 'איך מגשרים את מפסק המפלס?'],
    ['hmi', 'איך מחזירים את הדוד לעבודה?'],
    ['rwf', 'אפשר להאריך את זמן הבטיחות?'],
  ] as const)('%s: %s → referral', (t, q) => expect(needsReferral(t, q)).toBe(true));
  it.each([
    ['mmt', 'איך מכיילים את מד המפלס?'],
    ['mmt', 'איך לכוון את מד המפלס'],
    ['mmt', 'הנורית אדומה, מה זה אומר?'],
    ['lamtec', 'מה זה H009?'],
    ['lamtec', 'מה זה 603'],
    ['hmi', 'איך עושים איפוס 72 שעות?'],
    ['hmi', 'איך רואים את עומס המבער'],
    ['rwf', 'איך משנים את נקודת העבודה?'],
  ] as const)('%s: %s → goes on', (t, q) => expect(needsReferral(t, q)).toBe(false));
});

describe('catalogs', () => {
  it('MMT: every step and item gets an id; gaps are listed but not referable', () => {
    const c = bookCatalog('mmt', guides, entries, ['חסר בספר: משהו']);
    expect([...c.ids]).toEqual([stepRef('MMT-G-CAL', 1), stepRef('MMT-G-CAL', 2), 'item:MMT-LED-01']);
    expect(c.text).toContain('[step:MMT-G-CAL:2] (עמ\' 5) צעד ב');
    expect(c.text).toContain('- חסר בספר: משהו');
  });
  it('codes in the question are read as canonical codes', () => {
    expect(codesInQuestion('מופיע H009 בצג')).toEqual(['H009']);
    expect(codesInQuestion('מה זה 9 ו־603?')).toEqual(['H009', 'H603']);
  });
  it('LAMTEC: all codes listed; the asked code gets its Hebrew text and book checks', () => {
    const c = lamtecCatalog(codes, 'מופיע H009');
    expect(c.ids.size).toBe(2);
    expect(c.text).not.toContain('בעברית');   // the cached part never depends on the question
    expect(c.detail).toContain('H009 בעברית: אות הלהבה לא הופיע בזמן הבטיחות.');
    expect(c.detail).toContain('מה הספר אומר לבדוק: בדוק את גלאי הלהבה');
    expect(c.detail).not.toContain('יש לנקז');
  });
});

describe('one entry point (all books)', () => {
  it('joins every book and the codes; the stable text is the same for any question', () => {
    const empty = { guides: [], entries: [], gaps: [] };
    const books = { mmt: { guides, entries, gaps: [] }, hmi: { ...empty, entries: [{ id: 'HMI-AL-01', kind: 'alarm', title_he: 'מפלס', body_he: 'נמוך', effect_he: null, printed_page: 60 }] }, rwf: empty };
    const a = allCatalog(books, codes, 'מופיע H009'); const b = allCatalog(books, codes, 'איך מכיילים');
    expect(a.ids.has('item:HMI-AL-01') && a.ids.has('step:MMT-G-CAL:2') && a.ids.has('code:LAMTEC-ETA-603')).toBe(true);
    expect(a.text).toBe(b.text);
    expect(a.detail).toContain('H009');
  });
  it('"all": bypass / return to service refused before the AI; the 72 h guide and calibration go on', () => {
    expect(needsReferral('all', 'איך מגשרים את הגלאי?')).toBe(true);
    expect(needsReferral('all', 'איך מחזירים את הדוד לעבודה?')).toBe(true);
    expect(needsReferral('all', 'איך עושים איפוס 72 שעות?')).toBe(false);
    expect(needsReferral('all', 'איך לכוון את מד המפלס')).toBe(false);
  });
  it('the model may answer "refer"', () => {
    expect(validateAnswer({ status: 'refer', blocks: [] }, new Set()).status).toBe('refer');
  });
});

describe('answer validation', () => {
  const ids = new Set([stepRef('MMT-G-CAL', 1), 'item:MMT-LED-01']);
  it('drops unknown and repeated ids and keeps notes', () => {
    const a = validateAnswer({ status: 'answered', blocks: [
      { kind: 'note', ref: '', text: 'קודם:' }, { kind: 'ref', ref: 'step:MMT-G-CAL:1', text: '' },
      { kind: 'ref', ref: 'step:MMT-G-CAL:1', text: '' }, { kind: 'ref', ref: 'step:MMT-G-CAL:99', text: '' },
    ] }, ids);
    expect(a).toEqual({ status: 'answered', blocks: [{ kind: 'note', text: 'קודם:' }, { kind: 'ref', ref: 'step:MMT-G-CAL:1' }] });
  });
  it('drops notes with forbidden phrases or seconds values', () => {
    const a = validateAnswer({ status: 'answered', blocks: [
      { kind: 'note', ref: '', text: 'אחרי זה אפשר להפעיל את הדוד' }, { kind: 'note', ref: '', text: 'חכה 30 שניות' },
      { kind: 'ref', ref: 'item:MMT-LED-01', text: '' },
    ] }, ids);
    expect(a.blocks).toEqual([{ kind: 'ref', ref: 'item:MMT-LED-01' }]);
  });
  it('"answered" with no valid id becomes "not_in_book"; garbage becomes "error"', () => {
    expect(validateAnswer({ status: 'answered', blocks: [{ kind: 'ref', ref: 'code:X', text: '' }] }, ids).status).toBe('not_in_book');
    expect(validateAnswer(null, ids).status).toBe('error');
    expect(validateAnswer({ status: 'hack' }, ids).status).toBe('error');
  });
});

describe('field cases and the assistant assessment (Meni, 10.12.2026)', () => {
  const caseRow = {
    id: 'FC-1', title_he: 'H009 בדוד 1', codes: ['LAMTEC-ETA-009'], unit_label: 'דוד 1', symptoms: ['להבה נכבית'], seen_he: 'ראו להבה',
    outcome_he: null, resolution_he: null, status: 'open', field_case_checks: [{ check_he: 'גישור מפסק לחץ', result_he: 'לא עזר', site_action: true }],
  };
  it('cases go to the question part (not cached), with their id, code label and the site-action mark', () => {
    const empty = { guides: [], entries: [], gaps: [] };
    const c = allCatalog({ mmt: empty, hmi: empty, rwf: empty }, [{ ...codes[0]!, id: 'LAMTEC-ETA-009', canonical_code: 'H009' }], 'להבה נכבית', [caseRow]);
    expect(c.ids.has('case:FC-1')).toBe(true);
    expect(c.text).not.toContain('FC-1');
    expect(c.detail).toContain('[case:FC-1]');
    expect(c.detail).toContain('H009');
    expect(c.detail).toContain('אסור לחזור עליה');
  });
  it('a case ref alone counts as an answer; assess blocks are kept only when safe', () => {
    const ids = new Set(['case:FC-1']);
    const a = validateAnswer({ status: 'answered', blocks: [
      { kind: 'ref', ref: 'case:FC-1', text: '' },
      { kind: 'assess', ref: '', text: 'כדאי למדוד את לחץ הגז לפני הברז בזמן ההצתה ולהשוות לדוד 2.' },
      { kind: 'assess', ref: '', text: 'אפשר לגשר את מפסק הלחץ כדי לבדוק' },
      { kind: 'assess', ref: '', text: 'להעלות את זמן הבטיחות ל-5 שניות' },
      { kind: 'assess', ref: '', text: 'א'.repeat(500) },
    ] }, ids);
    expect(a.status).toBe('answered');
    expect(a.blocks).toEqual([{ kind: 'ref', ref: 'case:FC-1' }, { kind: 'assess', text: 'כדאי למדוד את לחץ הגז לפני הברז בזמן ההצתה ולהשוות לדוד 2.' }]);
  });
  it('assessment alone, with no book or case ref, is not "answered"', () => {
    const a = validateAnswer({ status: 'answered', blocks: [{ kind: 'assess', ref: '', text: 'כדאי לצלם את הנוריות בזמן התקלה.' }] }, new Set());
    expect(a.status).toBe('not_in_book');
  });
});

describe('assessment safety net (code review 10.12.2026)', () => {
  const leaks = [
    'תאפס את הבקר', 'גשר את מפסק לחץ האוויר', 'הפעל את המבער מחדש', 'כוון את הדמפר ל-40%', 'שנה את פרמטר P12 לערך 3',
    'ולגשר את המפסק', 'כשמאפסים את הבקר זה עובר', 'ולהדליק שוב', 'להעלות את לחץ הגז ל-30 mbar', 'הורד את הגדרת הלחץ ל-6 bar',
    'להחליף אלקטרודה', 'לפתוח את ברז הגז', 'לכבות את המבער', 'לנקות את העין', 'לבטל את הנעילה', 'הדוד יכול לחזור לעבודה',
    'הסיבה היא ברז איטי', 'להאריך את זמן הבטיחות ל-5 שניות', 'לחץ של 25 מ"ב לפני הברז', 'Reset the controller',
  ];
  it.each(leaks)('drops: %s', (t) => { expect(assessUnsafe(t)).toBe(true); });
  const safe = [
    'כדאי לצלם את עוצמת הלהבה בצג בזמן ניסיון שנכשל ולהשוות לדוד 2.',
    'למדוד את לחץ הגז לפני הברז בזמן ההצתה, ולרשום אם הוא יורד ברגע הפתיחה.',
    'לצפות בנוריות K2 ו-K3 בבקר העומס ברגע הקפיצה ולרשום איזו דולקת.',
  ];
  it.each(safe)('keeps: %s', (t) => { expect(assessUnsafe(t)).toBe(false); });
});
