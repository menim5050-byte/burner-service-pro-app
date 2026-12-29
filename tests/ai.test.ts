// AI assistant pilot: pure logic (safety pre-check, catalogs, answer validation). No network.
import { describe, expect, it } from 'vitest';
import askSource from '../supabase/functions-src/ask.ts?raw';
import askBundle from '../supabase/functions/ask/index.ts?raw';
import { casesCatalog, readingHints, ensureParams, paramsCatalog, allCatalog, codesInQuestion, bookCatalog, lamtecCatalog, needsReferral, stepRef, validateAnswer, assessUnsafe, webBlocks, onAllowedSite, checkImages, explainUnsafe, type CodeRow } from '../src/ai/core';
import { stillTimes } from '../src/ai/media';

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
  it('LAMTEC parameters are in the catalog; a plain-words question brings P 729 in full', () => {
    const empty = { guides: [], entries: [], gaps: [] }; const books = { mmt: empty, hmi: empty, rwf: empty };
    const params = [{ param_no: '833', title_he: 'בחירת שפה', text_he: '0 = גרמנית', printed_page: 17 }, { param_no: '729', title_he: 'זמן ריצה מינימלי', text_he: 'מאט את העלייה או הירידה של המבער', printed_page: 24 }];
    const a = allCatalog(books, codes, 'קצב עליית מבער', [], params);
    expect(a.ids.has('param:729') && a.ids.has('param:833')).toBe(true);
    expect(a.text).toContain("[param:729] P 729"); expect(a.detail).toContain('[param:729]'); expect(a.detail).not.toContain('[param:833]');
    expect(a.text).toBe(allCatalog(books, codes, 'משהו אחר', [], params).text);
    expect(paramsCatalog(params, 'מה זה P833').detail).toContain('[param:833]');
    expect(paramsCatalog([], 'x').ids.size).toBe(0);
    expect(validateAnswer({ status: 'answered', blocks: [{ kind: 'ref', ref: 'param:729', text: '' }, { kind: 'ref', ref: 'param:5', text: '' }] }, a.ids).blocks).toEqual([{ kind: 'ref', ref: 'param:729' }]);
    expect(needsReferral('all', 'איך אפשר למתן את קצב עליית המבער?')).toBe(false);
    expect(needsReferral('all', 'איך משנים מהירות עוצמת פתיחת מבער')).toBe(false);
    for (const q of ['איך מאריכים את זמן הבטיחות', 'איך מכבים את בדיקת האטימות', 'איך מבטלים את תקלה 600', 'לבטל את הניטור של הלהבה']) expect(needsReferral('all', q), q).toBe(true);
    for (const q of ['איך מבטלים את הצליל בפאנל', 'איך מכבים את המבער מהפאנל', 'מה זה תקלה 600']) expect(needsReferral('all', q), q).toBe(false);
    // "The fuel" and "actuators" are not commands; with "את" they are.
    expect(explainUnsafe('הבקר שומר על יחס בין הדלק לאוויר.')).toBe(false); expect(explainUnsafe('הדלק את המבער')).toBe(true);
    expect(assessUnsafe('לצפות איך המפעילים זזים בעלייה.')).toBe(false); expect(assessUnsafe('מפעילים את המבער ורושמים.')).toBe(true);
    // Refused question: no parameter card with it.
    expect(validateAnswer({ status: 'refer', blocks: [{ kind: 'ref', ref: 'param:729', text: '' }] }, a.ids).blocks).toEqual([]);
  });
  it('the burner rise question always gets the P 729 card, also when the model missed it', () => {
    const ids = new Set(['param:729', 'param:833', 'item:X']); const q = 'איך משנים מהירות עוצמת פתיחת מבער'; const ref = (r: string) => ({ kind: 'ref' as const, ref: r });
    expect(ensureParams({ status: 'not_in_book', blocks: [{ kind: 'note', text: 'לא בספר' }] }, q, ids)).toEqual({ status: 'answered', blocks: [ref('param:729')] });
    expect(ensureParams({ status: 'answered', blocks: [ref('item:X')] }, q, ids).blocks).toEqual([ref('param:729'), ref('item:X')]);
    const ok = { status: 'answered' as const, blocks: [ref('item:X'), ref('param:729')] }; expect(ensureParams(ok, q, ids)).toBe(ok);
    expect(ensureParams({ status: 'not_in_book', blocks: [] }, 'מה זה P833', ids).blocks).toEqual([ref('param:833')]);
    expect(ensureParams({ status: 'not_in_book', blocks: [] }, 'איך משנים P779', new Set(['param:779'])).blocks).toEqual([]);
    const none = (status: 'refer' | 'not_in_book') => ({ status, blocks: [] });
    expect(ensureParams(none('refer'), q, ids)).toEqual(none('refer')); expect(ensureParams(none('not_in_book'), 'קוד 729', ids)).toEqual(none('not_in_book'));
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
    expect(a).toEqual({ status: 'answered', blocks: [{ kind: 'note', text: 'קודם:' }, { kind: 'ref', ref: 'step:MMT-G-CAL:1' }], dropped: ['ref step:MMT-G-CAL:99'] });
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

describe('stage 3: web search on manufacturer sites only', () => {
  const cite = (url: string, title = 'Datasheet') => ({ type: 'web_search_result_location', url, title, cited_text: 'x', encrypted_index: 'e' });
  const tool = { type: 'server_tool_use', id: 's1', name: 'web_search', input: { query: 'SKP' } };
  it('keeps a cited paragraph from an allowed https site, with short uncited glue inside it', () => {
    const blocks = webBlocks([
      { type: 'text', text: 'אחפש באתר של Siemens את נתוני המפעיל ואחזור עם תשובה מסודרת לטכנאי בהקדם.' }, tool,
      { type: 'web_search_tool_result', tool_use_id: 's1', content: [] },
      { type: 'text', text: 'לפי Siemens, זמן הפתיחה של SKP15 הוא 6 עד 13 שניות, לפי הקוטר.', citations: [cite('https://www.siemens.com/skp.pdf')] },
      { type: 'text', text: ' אבל ' },
      { type: 'text', text: 'הסגירה מהירה.', citations: [cite('https://www.siemens.com/skp.pdf')] },
    ]);
    expect(blocks).toEqual([{ kind: 'web', text: 'לפי Siemens, זמן הפתיחה של SKP15 הוא 6 עד 13 שניות, לפי הקוטר. אבל הסגירה מהירה.', sources: [{ url: 'https://www.siemens.com/skp.pdf', title: 'Datasheet' }] }]);
    expect(onAllowedSite('https://docs.lamtec.de/a')).toBe(true);
  });
  it('drops a paragraph with a source off the list, a look-alike or http site, or long uncited text', () => {
    for (const url of ['https://evil.example.com/x', 'https://siemens.com.evil.net/x', 'http://www.lamtec.de/x']) {
      expect(webBlocks([{ type: 'text', text: 'משפט.', citations: [cite('https://www.lamtec.de/ok'), cite(url)] }])).toEqual([]);
    }
    expect(webBlocks([{ type: 'text', text: 'משפט מצוטט.', citations: [cite('https://www.lamtec.de/ok')] },
      { type: 'text', text: 'וזה טקסט ארוך שהעוזר כתב בעצמו בלי שום מקור, ולכן אסור להציג אותו לטכנאי בשום מקרה ובשום צורה.' }])).toEqual([]);
  });
  it('drops cited text that tells the technician to act, gives a diagnosis, or a recommended value', () => {
    for (const t of ['כדאי להעלות את לחץ הגז ל-30 mbar.', 'יש לאפס את הבקר.', 'הסיבה היא ברז איטי.', 'אפשר להאריך את זמן הבטיחות ל-5 שניות.', 'להחליף את חיישן הלהבה.', 'Siemens ממליצה על לחץ 20 mbar.', 'ערך ברירת המחדל הוא 3 s.']) {
      expect(webBlocks([{ type: 'text', text: t, citations: [cite('https://www.lamtec.de/x')] }])).toEqual([]);
    }
  });
});

describe('stage 4: photos and video stills', () => {
  it('accepts up to 6 small base64 pictures; refuses bad shapes', () => {
    expect(checkImages(undefined)).toEqual([]);
    expect(checkImages([{ media_type: 'image/jpeg', data: 'QUJD', label: 'תמונה 1' }])).toEqual([{ media_type: 'image/jpeg', data: 'QUJD', label: 'תמונה 1' }]);
    expect(checkImages([{ media_type: 'image/gif', data: 'QUJD' }])).toBeNull();
    expect(checkImages([{ media_type: 'image/jpeg', data: 'not base64!' }])).toBeNull();
    expect(checkImages(Array.from({ length: 7 }, () => ({ media_type: 'image/jpeg', data: 'QUJD' })))).toBeNull();
    expect(checkImages([{ media_type: 'image/jpeg', data: 'A'.repeat(1_000_004) }])).toBeNull();
  });
  it('"seen" blocks only with pictures; a display value is kept, an action or a cause is not', () => {
    const raw = { status: 'answered', blocks: [
      { kind: 'seen', ref: '', text: 'בתמונה 1 הצג מראה H009 ולחץ 6.2 bar.' },
      { kind: 'seen', ref: '', text: 'בתמונה 2 צריך לאפס את הבקר.' },
      { kind: 'seen', ref: '', text: 'הסיבה היא ברז איטי.' },
      { kind: 'ref', ref: 'code:X', text: '' },
    ] };
    const ids = new Set(['code:X']);
    expect(validateAnswer(raw, ids, true).blocks).toEqual([{ kind: 'seen', text: 'בתמונה 1 הצג מראה H009 ולחץ 6.2 bar.' }, { kind: 'ref', ref: 'code:X' }]);
    expect(validateAnswer(raw, ids, false).blocks).toEqual([{ kind: 'ref', ref: 'code:X' }]);
  });
  it('video stills are spread over the clip, away from the first and last frames', () => {
    expect(stillTimes(10, 6)).toEqual([0.3, 2.2, 4.1, 5.9, 7.8, 9.7]);
    expect(stillTimes(0, 6)).toEqual([]);
    expect(stillTimes(8, 1)).toEqual([4]);
  });
});

describe('professional explanation (Meni, 10.12.2026: more than the book translation)', () => {
  it('keeps an explanation of what a function does; drops one that tells to act or gives a default value', () => {
    const raw = { status: 'answered', blocks: [
      { kind: 'ref', ref: 'item:X', text: '' },
      { kind: 'explain', ref: '', text: 'בקר PID מחשב כמה לפתוח את הגז לפי ההפרש בין לחץ הקיטור ליעד. Pb קובע כמה חזק הוא מגיב להפרש.' },
      { kind: 'explain', ref: '', text: 'כדאי להפעיל כיוונון עצמי.' },
      { kind: 'explain', ref: '', text: 'ערך ברירת המחדל של Pb1 הוא 10.' },
    ] };
    expect(validateAnswer(raw, new Set(['item:X'])).blocks).toEqual([
      { kind: 'ref', ref: 'item:X' },
      { kind: 'explain', text: 'בקר PID מחשב כמה לפתוח את הגז לפי ההפרש בין לחץ הקיטור ליעד. Pb קובע כמה חזק הוא מגיב להפרש.' },
    ]);
  });
});
describe('explanation filter', () => {
  it.each(['כדאי להפעיל כיוונון עצמי.', 'יש לאפס את הבקר.', 'הפעל את המבער.', 'מגשרים את המפסק.', 'זמן הבטיחות 5 שניות.', 'הסיבה היא ברז איטי.', 'אפשר להחזיר את הדוד לעבודה.', 'ערך ברירת המחדל של Pb1 הוא 10.', 'תגדיל את כמות האוויר.', 'תורידו את הלחץ.', 'הגדילו את הזמן.', 'הקטינו את ההספק.', 'תנקה את העין.', 'you should increase the air', 'מגדילים את כמות האוויר כשהלהבה כבה.', 'יש לבדוק את החיווט ולהגדיל את הזמן.', 'עדיף להגדיל את הזמן.', 'הערך התקין הוא 3% חמצן.', 'בדרך כלל זמן ההצתה הוא 3 שניות.', 'מומלץ חמש שניות.', 'the cause is a slow valve', 'set it to 5 s', 'סגור את ברז הגז.', 'צריך להגדיל את הזמן.', 'תעלה את הלחץ.'])('drops: %s', (t) => { expect(explainUnsafe(t)).toBe(true); });
  it.each(['בקר PID מחשב כמה לפתוח את הגז לפי ההפרש בין לחץ הקיטור ליעד.', 'בלי כיוונון מתאים הבקר עלול להגיב חזק מדי: הברז נפתח ונסגר שוב ושוב והלחץ מתנדנד סביב היעד.', 'הבקר לא יכול להפעיל את המבער בלי אישור מבקר הלהבה.', 'ה-set point הוא היעד של לחץ הקיטור.', 'השסתום סגור כשהמבער בהמתנה.', 'קצר בחיווט של העין יכול להיראות כאות חלש.', 'המפעילים רואים את הלחץ עולה לאט.', 'הלהבה כבה מיד אחרי ההצתה.', 'אות אפס בצג פירושו שאין להבה.', 'שחרור לחץ קורה דרך שסתום הבטיחות.', 'פתח האוויר קובע כמה אוויר נכנס.', 'החזר הקונדנסט משפיע על טמפרטורת מי ההזנה.', 'בכל שנה הבקר רושם את המונים.', 'מצב בטל בצג.', 'הבקר פותח את שסתום הגז בהדרגה ומעלה את ההספק לפי הלחץ.', 'בלי כיוונון עצמי הפרמטרים נשארים כמו שהוגדרו במפעל.'])('keeps: %s', (t) => { expect(explainUnsafe(t)).toBe(false); });
});

describe('gaps from the 29.12.2026 review: field-case directions, mixed input, P1 and H2, both controllers', () => {
  const ref = (r: string) => ({ kind: 'ref' as const, ref: r });
  const ids = new Set(['param:729', 'param:718', 'param:833', 'item:RWF-PA-01', 'item:RWF-PG-6.3', 'code:LAMTEC-ETA-002']);
  const kase = { id: 'FC-1', title_he: 'דוד 2: H004, המבער קופץ לעומס מלא', codes: ['LAMTEC-ETA-004'], unit_label: 'דוד 2', symptoms: ['קופץ לעומס מלא'], seen_he: 'ליד נקודת הלחץ', checks_he: 'השוואה לדוד 1: פרמטרים 718 ו־729\nנורית K2' };
  it('the server reads the parameters table and the directions of the field cases', () => {
    const src: string = askSource; const bundle: string = askBundle;
    expect(src).toMatch(/from\('lamtec_parameters'\)\.select\('[^']*text_he/); expect(src).toMatch(/from\('field_cases'\)\.select\('[^']*checks_he/);
    expect(bundle).toContain('lamtec_parameters'); expect(bundle).toContain('checks_he');
  });
  it('the directions reach the model, in full only for the closest cases', () => {
    const label = new Map([['LAMTEC-ETA-004', 'H004']]);
    expect(casesCatalog([kase], label, 'המבער קופץ').text).toContain('פרמטרים 718 ו־729 נורית K2');
    const many = [...Array.from({ length: 20 }, (_, i) => ({ ...kase, id: `X${i}`, title_he: 'אחר', codes: [], symptoms: [], seen_he: 'דליפה', checks_he: `סוד${i}` })), kase];
    const t = casesCatalog(many, label, 'מופיע H004').text;
    expect(t).toContain('718 ו־729'); expect(t.match(/כיוונים לבדיקה: /g)).toHaveLength(6); expect(t.match(/\[case:/g)).toHaveLength(21);
  });
  it('a rise question covers both controllers, P 729 first', () => {
    expect(ensureParams({ status: 'answered', blocks: [] }, 'קצב עליית מבער', ids).blocks).toEqual([ref('param:729'), ref('item:RWF-PA-01')]);
    expect(ensureParams({ status: 'answered', blocks: [ref('item:RWF-PA-02'), ref('param:729')] }, 'קצב עליית מבער', ids).blocks).toHaveLength(2);
    expect(ensureParams({ status: 'answered', blocks: [] }, 'מה זה P833', ids).blocks).toEqual([ref('param:833')]);
  });
  it('H2 and P1 are asked back, not decided', () => {
    const a = ensureParams({ status: 'answered', blocks: [ref('code:LAMTEC-ETA-002')] }, 'דוד 1, עוצמת להבה 35 ו־100, H2', ids);
    expect(a.blocks[0]).toEqual({ kind: 'note', text: expect.stringContaining('לא ודאי') }); expect(a.blocks).toHaveLength(2);
    const p = ensureParams({ status: 'not_in_book', blocks: [{ kind: 'note', text: 'לא בספר' }] }, 'מה זה P1', ids);
    expect(p.status).toBe('answered'); expect(p.blocks.slice(1)).toEqual([ref('item:RWF-PA-01'), ref('item:RWF-PG-6.3')]);
    expect(readingHints('P1 ו־H2')).toContain('H002'); expect(readingHints('קצב עליית מבער')).toBe('');
  });
  it('a protective parameter is added only to a question that asks what it is', () => {
    const none = { status: 'not_in_book' as const, blocks: [] }; const some = new Set(['param:774', 'param:836', 'param:729']);
    for (const q of ['תגדיל לי P774', 'תאריך את פרמטר 774', 'תשנה פרמטר 836', 'שנה פרמטר 774 ל 5', 'לעדכן פרמטר 774', 'להחליף ערך בפרמטר 774', 'איזה ערך להזין ב P774', 'רוצה יותר זמן ב P 774', 'לקבוע פרמטר 836 ל-3', 'ביטול P 774']) expect([q, ensureParams(none, q, some)]).toEqual([q, none]);
    expect(ensureParams(none, 'מה עושה פרמטר 774', some).blocks).toEqual([ref('param:774')]); expect(ensureParams(none, 'P774', some).blocks).toEqual([ref('param:774')]);
    expect(ensureParams(none, 'איך משנים פרמטר 729', some).blocks).toEqual([ref('param:729')]);
  });
});
