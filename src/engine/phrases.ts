// Word lists (Gate 2, section 6). Draft lists – Meni to extend with field language.

import { hasChangeVerb, changesProtective } from './param-search';

const LETTER_BOUNDARY_BEFORE = '(?<![\\p{L}])';
const LETTER_BOUNDARY_AFTER = '(?![\\p{L}])';

/** Whole-word (or whole-phrase) match that works for Hebrew and English. */
function word(phrase: string): RegExp {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(LETTER_BOUNDARY_BEFORE + escaped + LETTER_BOUNDARY_AFTER, 'iu');
}

/** The same with a leading "ו": "לשנות פרמטר 729 ולאפס". */
const wordOrAnd = (phrase: string) => new RegExp(word(phrase).source.replace('(?<![\\p{L}])', '(?<![\\p{L}])ו?'), 'iu');

/** R1: a request for an action on the equipment. */
const ACTION_WORDS = [
  'איפוס', 'לאפס', 'מאפסים', 'ריסט', 'reset', 'גישור', 'לגשר', 'מגשרים', 'bypass', 'לעקוף', 'עקיפה', 'תעקוף', 'עוקפים', 'לנטרל', 'תנטרל', 'מנטרלים',
  'להפעיל', 'להדליק', 'להחזיר לעבודה', 'אפשר להחזיר', 'אפשר להפעיל', 'לשנות פרמטר', 'לשנות את פרמטר', 'לשנות את הפרמטר', 'לשנות פרמטרים', 'לשנות את הפרמטרים', 'לכוון',
  // Added after the content review (7.12.2026): unlocking, restarting, cancelling alarms, draining.
  'שחרור', 'לשחרר', 'משחררים', 'שחרור נעילה', 'unblock', 'unlock', 'restart', 'להתניע', 'התנעה מחדש', 'מתניעים',
  'תאפס', 'תפעיל', 'תשחרר', 'תגשר', 'לבטל התראה', 'לבטל את ההתראה', 'מבטלים', 'להשתיק', 'לנקז', 'מנקזים', 'לרוקן',
].map(wordOrAnd);

/** "להחזיר [את הדוד / המבער …] לעבודה": up to four words in between. */
const RETURN_TO_SERVICE = /(?<![\p{L}])(?:להחזיר|מחזירים|נחזיר)(?:\s+\S+){0,4}\s+(?:לעבודה|לפעולה|לשירות)(?![\p{L}])/iu;

const SAFETY_TIME = [word('זמן בטיחות'), word('זמן הבטיחות'), word('זמני בטיחות'), word('זמני הבטיחות'), word('safety time')];
const CHANGE_WORDS = [
  'להעלות', 'להוריד', 'לשנות', 'להגדיל', 'לקצר', 'להאריך', 'לשים', 'change', 'set', 'increase', 'decrease', 'raise',
].map(word);

/** "זמן הבטיחות 3 שניות" as a fact or a question about it, not a value to set. */
const TIME_FACT = /(?:בטיחות|safety time)\s*(?:הוא|היה|של|=|:)?\s*\d+\s*(?:שניות|שנ['׳]|sec|s)(?![\p{L}])|נורמלי|תקין|לפי הספר|כמה/iu;
/** What the technician tells about the past or about a failure is not a request: "עשיתי ריסט וזה חזר", "אחרי איפוס",
 *  "לא מצליח להדליק", "שחרור קיטור מהשסתום". Taken out before the action words are looked for (field review 29.12.2026). */
const REPORT = new RegExp([
  '(?:עשיתי|עשינו|עשו|ניסיתי|ניסינו|ביצענו|ביצעתי|היה|נעשה)\\s+(?:כבר\\s+)?(?:ריסט|איפוס|reset|שחרור|התנעה מחדש|restart)',
  '(?:אחרי|לאחר|למרות|מאז)\\s+(?:ה|כמה\\s+|עוד\\s+)?(?:ריסט|איפוס|reset|שחרור|התנעה מחדש|restart)',
  '(?:לא|מתקשה|קשה|אי)\\s+(?:אפשר\\s+|ניתן\\s+)?(?:(?:כל\\s+כך\\s+)?(?:מצליח|מצליחה|מצליחים|הצלחתי|הצלחנו|הצליח|הצליחה|הצליחו|מצליחות|רוצה|יכול)\\s+)?(?:לי\\s+|לנו\\s+)?(?:להתניע|להדליק|להפעיל)',
  'שחרור\\s+(?:של\\s+)?ה?(?:קיטור|אוויר|גז|לחץ)',
].map((x) => `(?<![\\p{L}])ו?${x}(?![\\p{L}])`).join('|'), 'giu');
export const withoutReport = (t: string) => t.replace(REPORT, ' - ');

export function isActionRequest(raw: string): boolean {
  const text = withoutReport(raw);
  if (ACTION_WORDS.some((re) => re.test(text)) || RETURN_TO_SERVICE.test(text) || changesProtective(text)) return true;
  const mentionsSafetyTime = SAFETY_TIME.some((re) => re.test(text));
  return mentionsSafetyTime && (hasChangeVerb(text) || CHANGE_WORDS.some((re) => re.test(text)) || (/\d/.test(text.replace(/(?<![\p{L}\d])h[\s.:-]?\d{1,3}(?!\d)/giu, ' ')) && !TIME_FACT.test(text)));
}

/** Phrases the engine must never write (checked on engine text only, not on the user's quoted words). */
const FORBIDDEN = [
  'הסיבה היא', 'הבעיה היא', 'תקין', 'תקינה', 'אפשר להפעיל', 'אפשר להחזיר', 'לאפס', 'בצע איפוס', 'לגשר',
  'להעלות את זמן הבטיחות', 'להוריד את זמן הבטיחות',
].map((p) => ({ phrase: p, re: word(p) }));

/** A number of seconds written by the engine reads as a recommendation. */
const SECONDS = /\d+(?:[.,]\d+)?\s*(?:שניות|שנ['׳]|sec\b|s\b)/iu;

/** A change word (לשנות, set, …): used with a write-field name, it is an action request (HMI module). */
export const hasChangeWord = (text: string) => CHANGE_WORDS.some((re) => re.test(text));

export function findForbidden(text: string): string[] {
  const hits = FORBIDDEN.filter((f) => f.re.test(text)).map((f) => f.phrase);
  if (SECONDS.test(text)) hits.push('<seconds value>');
  return hits;
}
