// AI assistant pilot: pure logic (safety pre-check, catalogs, answer validation). No network.
import { describe, expect, it } from 'vitest';
import { codesInQuestion, lamtecCatalog, mmtCatalog, needsReferral, stepRef, validateAnswer, type CodeRow } from '../src/ai/core';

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
  ] as const)('%s: %s → referral', (t, q) => expect(needsReferral(t, q)).toBe(true));
  it.each([
    ['mmt', 'איך מכיילים את מד המפלס?'],
    ['mmt', 'איך לכוון את מד המפלס'],
    ['mmt', 'הנורית אדומה, מה זה אומר?'],
    ['lamtec', 'מה זה H009?'],
    ['lamtec', 'מה זה 603'],
  ] as const)('%s: %s → goes on', (t, q) => expect(needsReferral(t, q)).toBe(false));
});

describe('catalogs', () => {
  it('MMT: every step and item gets an id; gaps are listed but not referable', () => {
    const c = mmtCatalog(guides, entries, ['חסר בספר: משהו']);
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
    expect(c.text).toContain('בעברית: אות הלהבה לא הופיע בזמן הבטיחות.');
    expect(c.text).toContain('מה הספר אומר לבדוק: בדוק את גלאי הלהבה');
    expect(c.text).not.toContain('בעברית: יש לנקז');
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
