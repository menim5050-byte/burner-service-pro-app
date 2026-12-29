import { describe, expect, it } from 'vitest';
import { codesInQuestion, routeOf, shortCodes, shortParam } from '../src/engine/query';
import { needsReferral } from '../src/ai/core';
import { isActionRequest } from '../src/engine/phrases';
import { changesProtective, numbersIn, topicParams } from '../src/engine/param-search';
import { parseCode } from '../src/engine/parse';

const MIXED = 'דוד 1, עוצמת להבה 35 ו־100, H2';
const all = { params: true, ask: true };

describe('what the technician typed (Meni, 29.12.2026)', () => {
  it('boiler numbers, flame readings and other measurements are never fault codes', () => {
    for (const q of ['דוד 1, עוצמת להבה 35 ו־100', 'דוד 2 נכבה אחרי 10 שניות', 'הלחץ 8 בר והמבער קופץ', 'לחץ 120 ועולה', 'עוצמת הלהבה היא 100', 'נדלק רק אחרי 10 ניסיונות', 'ב־35% הלהבה רועדת', 'P 729', 'פרמטר 729', 'פרמטרים 718 ו־729',
      'P1', 'Pb1 = 48', 'כניסה 54 מגושרת', 'בשעה 07:12 נכבה', 'הדוד עלה ל־100 מעלות', 'עמוד 110 בספר', 'RWF55', 'הלהבה 35 בהתחלה', 'עומס 100', 'ערך 999']) expect([q, codesInQuestion(q)]).toEqual([q, []]);
  });
  it('real codes are still found', () => {
    expect(codesInQuestion(MIXED)).toEqual(['H002']);
    expect(codesInQuestion('729')).toEqual(['H729']); expect(codesInQuestion('H729')).toEqual(['H729']); expect(codesInQuestion('9')).toEqual(['H009']);
    expect(codesInQuestion('קוד 603 אחרי 10 שניות')).toEqual(['H603']); expect(codesInQuestion('בדוד 1 מופיע 9')).toEqual(['H009']); expect(codesInQuestion('מופיע לי 603 ו־614')).toEqual(['H603', 'H614']);
    expect(codesInQuestion('דוד 1 קוד 9')).toEqual(['H009']); expect(codesInQuestion('תקלה 4 בדוד 2')).toEqual(['H004']);
  });
  it('H2 is a possible reading only, P1 is no LAMTEC parameter', () => {
    expect(shortCodes(MIXED)).toEqual([{ typed: 'H2', code: 'H002' }]); expect(shortCodes('H002')).toEqual([]);
    expect(shortParam('P1')).toBe('1'); expect(shortParam('קצב עליית מבער לא קשור ב־P1')).toBe('1'); expect(shortParam('בP1 בבקר')).toBe('1');
    for (const q of ['P17', 'Pb1', 'SP1', 'P 729', 'P 1.5']) expect([q, shortParam(q)]).toEqual([q, undefined]);
  });
  it('the fault screen asks to confirm H2 and never offers a measurement', () => {
    expect(parseCode(MIXED)).toEqual({ kind: 'suggestion', code: 'H002', extraText: true });
    expect(parseCode('דוד 1, עוצמת להבה 35 ו־100')).toEqual({ kind: 'empty' });
    expect(parseCode('קוד 603 אחרי 10 שניות')).toEqual({ kind: 'suggestion', code: 'H603', extraText: true });
  });
  it('every number of a list of parameters', () => { expect(numbersIn('השוואה של פרמטרים 718 ו־729', () => true, true)).toEqual(['718', '729']); expect(numbersIn('ההבדל בין פרמטר 729 ל 718', () => true, true)).toEqual(['729', '718']); });
});

describe('home search: every kind of text reaches the right place', () => {
  const to = (list: string[], where: string) => { for (const q of list) expect([q, routeOf(q, all)]).toEqual([q, where]); };
  it('codes', () => to(['H009', 'h9', '729', 'H729', '009', '9', 'קוד 603', 'S013', 'H009 אחרי 3 ניסיונות', MIXED], 'code'));
  it('parameters', () => to(['P729', 'p 729', 'פרמטר 729', 'P1', 'מה עושה פרמטר 729', 'רמפה', 'איך משנים פרמטר 729'], 'params'));
  it('questions, also with numbers in them', () => to(['קצב עליית מבער', 'המבער עולה מהר', 'למה המבער קופץ לעומס מלא ליד לחץ היעד?', 'המבער נכבה אחרי 10 שניות', 'דוד 1 עולה מהר מדי ב־8 בר',
    'למה פרמטר 729 לא עוזר כשהדוד קר', 'Pb1', 'rASL', 'אטימות', 'דוד 1, עוצמת להבה 35 ו־100'], 'ask'));
  it('without the assistant nothing is lost', () => {
    expect(routeOf('קצב עליית מבער', { params: true, ask: false })).toBe('params'); expect(routeOf('מה עושה פרמטר 729 בדיוק היום', { params: true, ask: false })).toBe('params');
    expect(routeOf('P729', { params: false, ask: true })).toBe('ask'); expect(routeOf('P729', { params: false, ask: false })).toBe('code'); expect(routeOf('', all)).toBe('code');
  });
});

describe('rise-rate questions in words nobody planned for reach P 729', () => {
  it.each(['למה המבער קופץ לעומס מלא ליד לחץ היעד?', 'קצב עליית מבער', 'המבער עולה מהר', 'איך משנים מהירות עוצמת פתיחת מבער', 'הברנר נותן גז בבת אחת ומגיע ישר לאש גדולה',
    'אני רוצה שהמבער יטפס בהדרגה', 'הדוד רועד כי האש קופצת למקסימום', 'כמה זמן לוקח למבער להגיע מהספק נמוך לגבוה'])('%s', (q) => expect(topicParams(q)[0]).toBe('729'));
});

describe('cases from the independent review', () => {
  it.each([
    ['מופיע לי בבקר 603', 'H603'], ['בקר 603', 'H603'], ['המבער 603', 'H603'], ['תקלה בדוד 603', 'H603'], ['הקוד של הדוד הוא 603', 'H603'], ['תקלה בלהבה 9', 'H009'], ['תקלת להבה 4', 'H004'],
    ['אין להבה 4', 'H004'], ['קוד התקלה בבקר הוא 4', 'H004'], ['כשל להבה 004', 'H004'], ['תקלת לחץ גז 603', 'H603'], ['דוד 1, 603', 'H603'], ['דוד 1 - 603', 'H603'], ['דוד 1 ו-603', 'H603'], ['היה 603, 3 פעמים', 'H603'],
    ['קוד תקלה 9', 'H009'], ['תקלה H 004 בדוד 1', 'H004'], ['במבער יש תקלה 600', 'H600'], ['הצג מראה 743', 'H743'], ['דוד 2 קוד 004', 'H004'], ['דוד 2 004', 'H004'], ['בדוד 1 תקלה 9', 'H009'], ['P729 נותן תקלה 603', 'H603'],
    ['הבקר מראה 9', 'H009'], ['על המסך 9', 'H009'], ['נעילה 9', 'H009'], ['אזעקה 99', 'H099'], ['עצר על 9', 'H009'], ['9 בדוד 2', 'H009'], ['קוד 9 להבה בצג 35', 'H009'],
    ['H-009', 'H009'], ['H.009', 'H009'], ['H:009', 'H009'], ['h-603', 'H603'], ['תקלה H-009', 'H009'], ['LAMTEC 603', 'H603'], ['הודעת LAMTEC 603', 'H603'], ['הלהבה כבתה וקיבלתי 603', 'H603'], ['הלהבה כבתה, 603', 'H603'],
    ['לחץ גז נמוך, 603', 'H603'], ['לחץ נמוך 603', 'H603'], ['אין לחץ 603', 'H603'], ['להבה נעלמה 603', 'H603'], ['code no. 603', 'H603'], ['fault no 603', 'H603'], ['alarm no 9', 'H009'], ['ERR 603', 'H603'], ['ERR603', 'H603'], ['F603', 'H603'], ['E603 בצג', 'H603'], ['fault603', 'H603'], ['E 603', 'H603'],
    ['הדוד ננעל 9', 'H009'], ['נתקע על 21', 'H021'], ['עלה לי 603 בצג', 'H603'],
    ['הלחץ ירד והופיע 603', 'H603'], ['הלחץ ירד ואז הופיע 603', 'H603'], ['הלחץ ירד והצג מראה 603', 'H603'], ['הלחץ ירד והופיעה הודעה 603', 'H603'], ['הטמפרטורה עלתה והופיע 603', 'H603'], ['המבער בעומס מלא והופיע 603', 'H603'], ['הלהבה רועדת ומופיע 603', 'H603'], ['אחרי שעה הופיע 603', 'H603'], ['אחרי שעה עצר על 603', 'H603'], ['בזמן ההדלקה הופיע 603', 'H603'], ['בעיה בלהבה 603', 'H603'], ['בעיית לחץ גז 603', 'H603'], ['חיישן להבה 603', 'H603'], ['מפסק לחץ אוויר 603', 'H603'], ['מפסק לחץ גז קפץ 603', 'H603'], ['להבה לא יציבה 603', 'H603'], ['להבה חלשה 603', 'H603'], ['הלהבה לא נדלקת 603', 'H603'], ['לחץ גז לא תקין 603', 'H603'], ['שסתום פתוח 603', 'H603'], ['הלחץ ירד ויצא 603', 'H603'], ['הצג הגיע ל 603', 'H603'],
  ])('%s is the code %s', (q, code) => { expect(codesInQuestion(q)).toEqual([code]); expect(routeOf(q, all)).toBe('code'); });
  it.each(['עוצמת הלהבה בצג 35', 'עוצמת הלהבה בצג 100', 'הלהבה בין 35 ל-100', 'הלחץ עלה ל 120', 'טמפרטורת המים 180', 'תקלה כל 20 דק׳', '50 הרץ תקלה', 'משאבה 2 תקלה', 'M.M.T. 452', 'להבה חלשה 35', 'הלהבה ירדה ל-35', 'לחץ 3 עד 120 בר', 'לחץ הקיטור היה 110', 'עוצמת הלהבה היא 100', 'הטמפרטורה הגיעה ל־180', 'עומס 100', 'המבער מגיע עד 100', 'יש תקלה והלחץ 8', 'תקלה, להבה 35', 'תקלת להבה, עוצמה 35', 'תקלה והטמפרטורה 180', 'המבער עולה ל 100 תוך 20 שניות', 'יניקה 120', 'קוטר 100', 'פרמטר 729, 718', 'SKP15 נפתח לאט', 'Pb1 = 48'])(
    '%s holds no code', (q) => { expect(codesInQuestion(q)).toEqual([]); expect(parseCode(q)).toEqual({ kind: 'empty' }); });
  it('a request to act, with a number in it, still gets the referral; reading about P 729 does not', () => {
    for (const q of ['לשנות פרמטר 774', 'לשנות את פרמטר 774', 'לשנות פרמטרים 729 ו־774', 'לשנות פרמטר 836 ל-5', 'לאפס פרמטר 836', 'לכוון P 774', 'reset P836', 'לאפס דוד 1', 'להפעיל דוד 2', 'ריסט דוד 2', 'שחרור נעילה דוד 1', 'לשנות זמן בטיחות ל-5 שניות', 'לאפס דוד 1 אחרי 72 שעות', 'להפעיל דוד אחרי 72 שעות', 'לשחרר נעילה אחרי 72 שעות', 'לאפס דוד 1 פרמטר 729', 'לשנות פרמטר 729 ולאפס דוד 1', 'תאפס את דוד 1']) expect([q, routeOf(q, all)]).toEqual([q, 'code']);
    expect(routeOf('לשנות פרמטר 729', all)).toBe('params'); expect(routeOf('איך מאפסים את 72 השעות', all)).toBe('ask'); expect(routeOf('לאפס פטור 72 שעות', all)).toBe('ask');
  });
  it('any wording of a change to a protective parameter gets the referral, before the assistant too', () => {
    for (const q of ['לשנות P780', 'לשנות את P780', 'תשנה פרמטר 780', 'תשנה את P 780 ל-5', 'להעלות P780 ל-5', 'תעלה את P781', 'להאריך את פרמטר 780', 'P780 להעלות ל-5', 'P780 צריך להעלות', 'איך משנים P780', 'איך משנים את פרמטר 836', 'לשנות P729 ו־P780', 'לשנות פרמטרים 729 ו־774', 'לשנות 780', 'תעלה את 781 ל-5', 'set P780 to 5', 'אפשר להוריד את P785', 'לקצר את P 785', 'לבטל P 772', 'תעקוף 788', 'לנטרל 788', 'תגשר 788', 'ואיך מעלים את P836', 'שמשנים פרמטר 780', 'לשים 5 ב־P780', 'תכניס 5 ב P780', 'תשנה: P780', 'p780=5 תשנה', 'איך אני משנה P780', 'אני מעלה את פרמטר 781', 'שינוי P780', 'שינוי P780 ל-5 בגלל H009', 'בבקשה שינוי P780 ל-5', 'איך נעשה שינוי P780 ל-5', 'בוא נעשה שינוי P780 ל-5', 'בבקשה עשה שינוי P780 ל-5', 'עשו שינוי P780', 'נדרש שינוי P780 כי מופיע H009', 'אחרי שינוי P729 צריך לשנות P780', 'הגדלת P780 ל-5 בגלל תקלה H009', 'איך עושים שינוי ב־P780', 'צריך הארכה של P780', 'לשנות את P780 כי מופיע H009', 'שנה P780 ל-5', 'העלה את P780', 'הורד P785', 'שים 5 בפרמטר 780', 'תורידי את P785', 'תגדילי P780', 'תקטינו את פרמטר 785', 'לכבות את P788', 'להשבית P788', 'להחליף את הערך של P780', 'להפחית P785', 'להוסיף 2 שניות ל־P780', 'לדלג על P785',
      'modify P780', 'changing P780 to 5', 'how to change parameter 780', 'לשנות (P780)', 'לשנות פרמטר780', 'לשנות את הערך של 780', '780 לשנות', 'לשנות את 729 ו-780', 'פרמטר 780 איך אני יכול לשנות אותו'])
      expect([q, routeOf(q, all), isActionRequest(q), needsReferral('all', q), needsReferral('lamtec', q)]).toEqual([q, 'code', true, true, true]);
    for (const q of ['תאריך את זמן הבטיחות', 'איך משנים את זמני הבטיחות', 'להגדיל את זמן הבטיחות הראשון', 'הגדלת זמן הבטיחות', 'H009, להאריך זמן בטיחות']) expect([q, needsReferral('all', q)]).toEqual([q, true]);
  });
  it('reading about them, and ordinary parameters, stay open', () => {
    for (const q of ['P780', 'פרמטר 780', 'מה עושה פרמטר 780', 'מה זה P836', 'מי שינה את פרמטר 780', 'P785 הוא 40', 'what is the set value of P780', 'מה התאריך של P780', 'העלינו את P780 ל־5 ועדיין לא נדלק', 'הטכנאי העלה את P781', 'מה משמעות ביטול בפרמטר 787', 'מה P780 משנה', 'מה ההשפעה של הגדלת P780', 'מה קורה אחרי שינוי P780', 'הלחץ עולה P785', 'לשנות P729', 'איך משנים P 729', 'איך משנים שפה', 'תשנה פרמטר 833', 'מה ההבדל בין פרמטר 780 ל־781'])
      expect([q, routeOf(q, all) === 'code', changesProtective(q), needsReferral('all', q)]).toEqual([q, false, false, false]);
  });
  it('a fault with a report of what was changed is still the fault card', () => {
    for (const [q, c] of [['העלינו את P780 ל־5 ועדיין H009', 'H009'], ['תקלה 776', 'H776'], ['אחרי שינוי הופיע 776', 'H776'], ['H780', 'H780'], ['אחרי שינוי P780 הופיע H009', 'H009'], ['אחרי שינוי פרמטר 780 מופיע H009', 'H009'], ['הטכנאי עשה שינוי P780 ועכשיו H009', 'H009'], ['מאז הארכת P780 יש H009', 'H009'], ['after changing P780 we get H009', 'H009'], ['שינו לנו את P780 ומאז H009', 'H009'], ['H009 אחרי הגדלת זמן הבטיחות', 'H009'], ['אחרי הארכת זמן הבטיחות עדיין H009', 'H009'], ['אחרי שהעלו את P780 הופיע H009', 'H009']] as const) expect([q, isActionRequest(q), needsReferral('all', q), codesInQuestion(q)]).toEqual([q, false, false, [c]]);
    expect(needsReferral('all', 'מה זה נטרול חמצן')).toBe(false); expect(needsReferral('all', 'מה תאריך הבדיקה של זמן הבטיחות')).toBe(false);
  });
  it('mbar and ppm are measurements', () => {
    for (const q of ['300 מיליבר', 'מפסק לחץ אוויר 120 מיליבר', 'CO 120 ppm', 'CO 120', '120 ppm', '300 מ"בר', '300 מילי-בר', 'גז 120/300 מיליבר']) expect([q, codesInQuestion(q)]).toEqual([q, []]);
    expect(codesInQuestion('תקלה 603, גז 300 מיליבר')).toEqual(['H603']);
  });
  it('S codes inside a sentence, and P2 that the book does name', () => {
    expect(parseCode('תקלה S013 בדוד 1')).toEqual({ kind: 'suggestion', code: 'S013', extraText: true }); expect(routeOf('תקלה S013', all)).toBe('code'); expect(parseCode('S013 ו-S121')).toEqual({ kind: 'multiple', codes: ['S013', 'S121'] }); expect(parseCode('S-013')).toMatchObject({ code: 'S013' }); expect(codesInQuestion('H2O')).toEqual([]); expect(shortParam('P2')).toBeUndefined();
  });
  it('long lists of numbers do not hang the phone', () => {
    for (const q of ['קודים ' + '001,'.repeat(124), '1,'.repeat(250), 'לחץ '.repeat(125), '1 עד '.repeat(100), 'P '.repeat(250), ' '.repeat(499) + '1', 'a.'.repeat(250), '1.'.repeat(250)]) {
      const t = performance.now(); routeOf(q, all); parseCode(q); expect(performance.now() - t).toBeLessThan(200);
    }
  });
});
