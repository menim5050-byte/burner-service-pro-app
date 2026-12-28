import { describe, expect, it } from 'vitest';
import { searchCases } from '../src/screens/FieldCases';
import { autoTitle, codesToIds } from '../src/screens/AdminFieldCases';
import type { CatalogSnapshot, FieldCase } from '../src/engine/types';

const fc = (id: string, over: Partial<FieldCase>): FieldCase => ({ id, unit: 'דוד 1', date: '2026-12-10', author: 'מני', title: id, codes: [], seen: '', book: '', outside: '',
  checks: [], traps: '', outcome: null, resolution: null, symptoms: [], status: 'open', done: [], ...over });
const cases = [
  fc('B1', { codes: ['LAMTEC-ETA-009'], symptoms: ['רואים להבה בעין', 'נדלק רק אחרי הרבה ניסיונות'], seen: 'ההצתה מצליחה רק אחרי ניסיונות רבים' }),
  fc('B2', { codes: ['LAMTEC-ETA-004'], symptoms: ['קופץ לעומס מלא', 'רעידות'], seen: 'המבער קופץ לפתיחה מלאה' }),
];
const labels = new Map([['LAMTEC-ETA-009', 'H009'], ['LAMTEC-ETA-004', 'H004']]);

describe('field cases search by symptoms (Meni, 10.12.2026)', () => {
  it('technician words find the earlier case, Hebrew prefixes ignored', () => {
    expect(searchCases(cases, 'רואים להבה', labels).map((c) => c.id)).toEqual(['B1']);
    expect(searchCases(cases, 'בהצתה', labels).map((c) => c.id)).toEqual(['B1']);
    expect(searchCases(cases, 'המבער קופץ ויש רעידות', labels)[0]!.id).toBe('B2');
  });
  it('the code as on the display finds its case', () => {
    expect(searchCases(cases, 'h004', labels).map((c) => c.id)).toEqual(['B2']);
  });
  it('empty query lists all; unrelated words find nothing', () => {
    expect(searchCases(cases, '  ', labels)).toHaveLength(2);
    expect(searchCases(cases, 'משאבת מים', labels)).toHaveLength(0);
  });
});

describe('owner types codes for a new case', () => {
  const cat = { contentVersion: 'x', generalSources: [], records: [
    { recordId: 'LAMTEC-ETA-009', canonicalCode: 'H009', approvedAliases: [] }, { recordId: 'LAMTEC-ETA-004', canonicalCode: 'H004', approvedAliases: [] }] } as unknown as CatalogSnapshot;
  it('codes as on the display map to records; unknown ones are reported, not guessed', () => {
    expect(codesToIds('h009, H004 H009', cat)).toEqual({ ids: ['LAMTEC-ETA-009', 'LAMTEC-ETA-004'], unknown: [] });
    expect(codesToIds('H009, 9', cat)).toEqual({ ids: ['LAMTEC-ETA-009'], unknown: ['9'] });
  });
});

describe('title of a new case when the owner gave none', () => {
  it('takes the first line, with the boiler when known, and cuts long text at a word', () => {
    expect(autoTitle(' נדלק ונכבה\nשורה שנייה', 'דוד 1')).toBe('דוד 1: נדלק ונכבה');
    expect(autoTitle('נדלק', ' ')).toBe('נדלק');
    const t = autoTitle('מילה '.repeat(30), '');
    expect(t.length).toBeLessThanOrEqual(61); expect(t.endsWith('מילה…')).toBe(true);
  });
});
