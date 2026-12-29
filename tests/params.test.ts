import { describe, expect, it } from 'vitest';
import { rankParams, topicParams } from '../src/engine/param-search';
import { catalogParamHints, closestParams, isParamQuery, searchParams, similarNumbers } from '../src/screens/Params';
import type { BookParam, CatalogRecord } from '../src/engine/types';

const p = (no: string, titleHe: string): BookParam => ({ no, book: { titleEn: '', titleHe, min: null, max: null, def: null, en: '', he: '', source: { documentId: 'S3', section: '', printedPage: 1, pdfPage: 2, kind: 'code_definition' } } });
const list = [p('783', 'זמן התייצבות'), p('796', 'נקודת עבודה 1 של הבקר'), p('798', 'נקודת עבודה 2 של הבקר')];
const nos = (q: string) => searchParams(list, q).map((x) => x.no);

describe('LAMTEC parameter search', () => {
  it('by number, with or without P', () => { expect(nos('783')).toEqual(['783']); expect(nos('P783')).toEqual(['783']); expect(nos('79')).toEqual(['796', '798']); });
  it('leading zeros are ignored', () => expect(nos('0783')).toEqual(['783']));
  it('172 offers 772: one digit apart, same length', () => { expect(similarNumbers('172', ['772', '783', '17', '762'])).toEqual(['772']); expect(similarNumbers('7', ['3'])).toEqual([]); });
  it('a number the book only names, or that is a fault code, is said so', () => {
    const rec = (canonicalCode: string, params?: BookParam[]) => ({ canonicalCode, codeSpace: 'main_controller', ...(params ? { bookChecks: { en: '', he: '', params } } : {}) }) as unknown as CatalogRecord;
    const h = catalogParamHints([rec('172'), rec('362', [{ no: '713' }, p('783', '')]), rec('009')]);
    expect(h.namedUnder).toEqual({ 713: ['362'] }); expect(h.faultCode('172')).toBe('172'); expect(h.faultCode('9')).toBe('009'); expect(h.faultCode('555')).toBeUndefined();
  });
  it('a name with a digit is searched as words', () => expect(nos('נקודת עבודה 1')).toEqual(['796']));
  it('only an explicit parameter goes to the parameters screen; 791 alone stays a fault code', () => { expect(isParamQuery('P791')).toBe(true); expect(isParamQuery('791')).toBe(false); expect(isParamQuery('H009')).toBe(false); });
});

describe('everyday words (Meni, 29.12.2026)', () => {
  const book = [p('718', 'זמן הריצה לכניסת הספק TPS'), p('729', 'זמן ריצה מינימלי של בקרת יחס דלק/אוויר'), p('791', 'טמפרטורת התנעה'), p('792', 'הספק התנעה'), p('793', 'זמן התנעה'), p('822', 'קצב התקשורת (Baud)'), p('833', 'בחירת שפה')];
  const best = (q: string) => closestParams(book, q).map((x) => x.no);
  it.each(['קצב עליית מבער', 'המבער עולה מהר', 'רמפה', 'קצב עלייה', 'למתן רצב עליה', 'למה המבער עולה מהר מדי לעומס מלא?', 'מה קובע את קצה מהירות פתיחת ברז מבער לאש גדולה או קטנה?', 'המבער קופץ לאש גדולה', 'איך משנים מהירות עוצמת פתיחת מבער', 'איך גורמים למבער להיפתח לאט', 'איך מאטים את המבער', 'המבער נותן אש חזקה מהר', 'קצב עליית המבער אחרי שהמפוח נדלק', 'מה עושה 729', 'P 729 קצב', 'הפרמטר 729 מה הוא עושה', 'איך עושים שהמבער יעלה לאט', 'המבער ירד מהר מדי', 'זמן מעבר מאש קטנה לאש גדולה', 'כמה זמן לוקח למבער לעלות לאש גדולה', 'המבער עולה בבת אחת לאש גדולה', 'המבער נפתח בבת אחת', 'המבער איטי מדי',
    'המבער עולה מהר מדי ואז נכבה', 'איך מאיטים את המבער', 'זמן עלייה של המבער', 'המבער מטפס מהר', 'המבער מזנק לאש גדולה', 'איך מגבילים את המבער בדוד קר', 'להאט פתיחה של ברז גז ואוויר', 'איך לשלוט על קצב השינוי של ההספק', 'איך לעשות התחלה רכה למבער', 'באיזה פרמטר משנים את זמן העלייה', 'איך אני עושה שהאש תגדל לאט', 'המצערת נפתחת מהר'])('%s: P 729 first', (q) => expect(best(q)[0]).toBe('729'));
  it('cold boiler: the start-up parameters, and P 729', () => expect(best('להחזיק הספק נמוך עד שהדוד מתחמם ואז לפתוח').slice(0, 4)).toEqual(['729', '791', '792', '793']));
  it('kept low until warm', () => expect(best('איך עושים שהמבער ישאר בעומס נמוך עד שהדוד מתחמם')[0]).toBe('729'));
  it('other subjects keep their own parameter', () => { expect(best('איך אני מחליף שפה בפנל של בקר lamtec')).toEqual(['833']); expect(best('קצב תקשורת')).toEqual(['822']); for (const q of ['מהירות המפוח', 'כמה זמן לוקחת בדיקת האטימות לפני שהמבער נדלק', 'סוג איבר הבקרה וההספק', 'מה קרה שהמבער לא עולה', 'ויסות O2 איטי בעומס', 'מהירות הפעולה', 'המבער נכבה מהר אחרי ההצתה', 'לחץ שמן עולה לאט', 'הלחץ עולה לאט', '18 בר', 'קופצת תקלה H009', 'קופצת הודעה על המסך', 'מפסק קופץ', 'הפחת של המבער קופץ', 'הלחץ קופץ', 'המאוורר עולה מהר', 'זמן בטיחות של המבער', 'זמן הצתה', 'איך עוברים מהר למסך הבא']) expect(topicParams(q), q).toEqual([]); });
  it('nothing shared: nothing offered; a number is never read as words', () => { expect(best('שלום')).toEqual([]); expect(best('172')).toEqual([]); expect(rankParams([], 'רמפה')).toEqual([]); });
});
