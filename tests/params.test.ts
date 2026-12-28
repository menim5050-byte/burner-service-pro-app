import { describe, expect, it } from 'vitest';
import { isParamQuery, searchParams } from '../src/screens/Params';
import type { BookParam } from '../src/engine/types';

const p = (no: string, titleHe: string): BookParam => ({ no, book: { titleEn: '', titleHe, min: null, max: null, def: null, en: '', he: '', source: { documentId: 'S3', section: '', printedPage: 1, pdfPage: 2, kind: 'code_definition' } } });
const list = [p('783', 'זמן התייצבות'), p('796', 'נקודת עבודה 1 של הבקר'), p('798', 'נקודת עבודה 2 של הבקר')];
const nos = (q: string) => searchParams(list, q).map((x) => x.no);

describe('LAMTEC parameter search', () => {
  it('by number, with or without P', () => { expect(nos('783')).toEqual(['783']); expect(nos('P783')).toEqual(['783']); expect(nos('79')).toEqual(['796', '798']); });
  it('a name with a digit is searched as words', () => expect(nos('נקודת עבודה 1')).toEqual(['796']));
  it('only an explicit parameter goes to the parameters screen; 791 alone stays a fault code', () => { expect(isParamQuery('P791')).toBe(true); expect(isParamQuery('791')).toBe(false); expect(isParamQuery('H009')).toBe(false); });
});
