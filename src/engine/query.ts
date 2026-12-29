// Reads what kind of thing the technician typed (Meni, 29.12.2026): a display code, a parameter, a measurement or a
// question. Each number is judged by the words next to it, so a boiler number, a flame reading or a number with a unit
// is not taken for a fault code. The typed text itself is never changed. One pass over the text, no nested repeats.
import { PROTECTIVE, numbersIn, topicParams } from './param-search';
import { isActionRequest } from './phrases';

const word = (list: string) => new RegExp(`(?<![\\p{L}])[ושכלבמה]{0,3}(?:${list})(?![\\p{L}])`, 'iu');
/** The text speaks of a fault: the number is a code, whatever else is named ("תקלת לחץ גז 603"). */
const FAULT = word('קוד|קודים|תקלה|תקלא|תקוע|תקועה|תקלת|תקלות|כשל|כשלון|שגיאה|שגיאת|נעילה|נעילת|אזעקה|אזעקת|התראה|התראת|אין להבה|קיבלתי|קיבלנו|קיבלת|ננעל|ננעלה|נעל|נתקע|error|fault|code|alarm');
/** The text speaks of a display: a short number may be a code. */
const DISPLAY = word('צג|מסך|תצוגה|מופיע|מופיעה|הופיע|הופיעה|מראה|מציג|מציגה|רשום|כתוב|הודעה|הודעת|עצר|נעצר|נפל|מה זה|מה זאת');
/** What is measured or counted. */
const MEASURE = word('עוצמה|עוצמת|להבה|להבת|לחץ|טמפרטורה|טמפרטורת|חום|עומס|הספק|זמן|ספיקה|ספיקת|מפלס|ערך|מהירות|מתח|זרם|תדר|חמצן|שעה|שעות|שנת|ניסיון|ניסיונות|נסיונות|פתוח|פתיחה|יניקה|קוטר');
/** A three-digit number is a measurement only when the measured thing stands right before it ("עוצמת הלהבה בצג 100",
 *  "הלחץ עלה ל 120"). With any other word in between ("הלחץ ירד והופיע 603") it stays a possible code. */
const MEASURE_NEXT = /(?<![\p{L}])[ושכלבמה]{0,3}(?:עוצמה|עוצמת|להבה|להבת|לחץ|טמפרטורה|טמפרטורת|חום|עומס|הספק|זמן|ספיקה|ספיקת|מפלס|ערך|מהירות|מתח|זרם|תדר|שעה|שנת|יניקה|קוטר)(?:\s+(?:ה?להבה|ה?לחץ|ה?מים|ה?קיטור|ה?גז|ה?דוד|ה?אוויר|ה?שמן|ה?מבער|ה?ארובה|של|הוא|היא|היה|הייתה|היתה|בצג|במסך|כרגע|עכשיו|בין|עד|על|עלה|עלתה|ירד|ירדה|עולה|יורד|יורדת|הגיע|הגיעה|מגיע|מגיעה)){0,4}(?:\s+[לכב]?)?[\s.:=־-]*$/u;
/** A part or a problem named before the measured thing: "מפסק לחץ אוויר 603" is about a fault. */
const PART = word('אין|חסר|חוסר|ללא|בלי|בעיה|בעיית|בעית|מפסק|מפסקי|חיישן|גלאי|פרסוסטט|שסתום|ברז');
/** "עולה ל 100", "ירד עד 40". */
const REACHED = /(?:עולה|עלה|עלתה|יורד|יורדת|ירד|ירדה|מגיע|מגיעה|הגיע|הגיעה)\s+(?:עד|ל|עד ל)[\s־-]*$/u;
/** Directly before the number: it counts, orders or names something else. */
const LISTED = /(?:^|[^\p{L}])[ושכלבמה]{0,3}(?:עמוד|עמ['׳]|סעיף|שלב|ניסיון|כניסה|יציאה|הדק|הדקים|מהדק|טרמינל|מגע|ממסר|תמונה|נקודת עבודה)(?:\s+(?:מספר|מס['׳]?))?[\s.:=־-]*$/u;
const PARAM = /(?:^|[^\p{L}])[ושכלבמה]{0,3}[-־]?(?:פרמטר(?:ים)?(?:\s+(?:מספר|מס['׳]?))?|p)[\s.:=־-]*[ובהלמש]?[-־]?$/iu;
const THING = /(?:^|[^\p{L}])[ושכלבמה]{0,3}(?:דוד|דודים|מבער|מבערים|ברנר|יחידה|בקר|משאבה|מפוח|ערוץ|דלק|lamtec|etamatic)(?:\s+(?:מספר|מס['׳]?))?[\s.:=־-]*$/iu;
const THING_ANY = word('דוד|מבער|ברנר|להבה|אש');
/** Digits glued to Latin letters (SKP15), or after the name of a device or a setting of another book. */
const LATIN = /(?:[a-z]|(?<![a-z])(?:co|nox|rwf|m\.?m\.?t\.?|skp|vgd|aga|ffs|dn|pb|sp|dt|rt|tt|db|hys)[\s.:=־-]*)$/iu;
const BEFORE_COUNT = /(?:^|[^\p{L}])(?:כל|אחרי|לפני|בין|פי|עוד|תוך|כ|בערך|במשך)[\s־-]*$/u;
const UNIT = /^\s*(?:%|°|(?:אחוז|אחוזים|שניות|שנייה|שניה|שנ['׳]|דקות|דקה|דק['׳]|שעות|ימים|יום|פעם|פעמים|ניסיונות|נסיונות|בר|מעלות|מ["״]מ|מטר|וולט|אמפר|מיליאמפר|קילו|טון|הרץ|דודים|מבערים|בקרים|קודים|פרמטרים|תקלות|נעילות|התראות|אזעקות|כשלים|כשלונות|הצתות|התנעות|מיליבר|מילי[ -]?בר|מ["״]בר|מיליבאר|פסקל|קילוואט|ליטר|קוב|bara?g?|mbara?g?|ppm|psi|pa|kpa|mpa|kw|kwh|lpm|w|ma|v|hz|ms|sec|s|m3|kg|mm|c)(?![\p{L}]))/iu;
const H_CODE = /(?<![\p{L}\d])H[\s.:־-]{0,2}(\d{1,3})(?![\da-z])/giu;
const S_CODE = /(?<![\p{L}\d])S[\s.:־-]?(\d{3})(?![\da-z])/giu;
const DIGIT_WORD: Record<string, string> = { אפס: '0', אחת: '1', אחד: '1', שתיים: '2', שניים: '2', שלוש: '3', ארבע: '4', חמש: '5', שש: '6', שבע: '7', שמונה: '8', תשע: '9' };
const DW = Object.keys(DIGIT_WORD).join('|');
/** Slips of typing and dictation inside a code: "H 0 0 9", "HO09", "H0009", "U106" (the display can show it, p. 144), "קוד 6 0 3",
 *  "קוד שש אפס שלוש". Used only to look for a code: the technician always confirms the reading, the typed text stays. */
export function tidy(q: string): string {
  return q
    .replace(/(?<![\p{L}\d])H[ .:־-]{0,2}([\dO])[ ]?([\dO])[ ]?(\d)(?![ ]?\d)(?![a-z])/giu, (m, a: string, b: string, c: string) => (/^H[ .:־-]{0,2}(?:\d{3}|[1-9]\d ?\d|[1-9] \d\d)$/iu.test(m) ? m : `H${a}${b}${c}`.replace(/o/gi, '0')))
    .replace(/(?<![\p{L}\d])H0+(\d{3})(?!\d)/giu, 'H$1')
    .replace(/(?<![\p{L}\d])U(\d{3})(?![\da-z])(?!\s*v)/giu, 'H$1')
    .replace(/(?<![\p{L}\d])o2(?![\p{L}\d])/giu, 'חמצן')
    .replace(/((?:^|\s)(?:ה?קוד|ה?תקלה|תקלת|שגיאה|error|code)\s+)(\d) (\d) (\d)(?!\s*\d)/giu, '$1$2$3$4')
    .replace(new RegExp(`((?:^|\\s)(?:ה?קוד|ה?תקלה|שגיאה)\\s+)((?:${DW})(?:\\s+(?:${DW})){0,2})(?=\\s*(?:$|[,.?!]))`, 'gu'), (_m, k: string, w: string) => k + w.split(/\s+/).map((x) => DIGIT_WORD[x]).join(''));
}
const canon = (d: string) => `H${d.padStart(3, '0')}`;

/** A device set "to" a number ("פרסוסטט על 120"), or the load controller showing its reading ("RWF55 מראה 120"). */
const SET_TO = /(?:פרסוסטט|מפסק|חיישן|טרמוסטט|ברז|שסתום)(?:\s+\S+){0,3}\s+(?:על|ל|עד)[\s־-]*$|(?:rwf\s?\d*|בקר\s+ה?עומס)\s+(?:מראה|מציג|רשום|כתוב|מופיע|עומד\s+על)[\s־-]*$/iu;
const VALUE_OF_PARAM = /^\s*(?:(?:רשום|כתוב|שווה|הוא|מוגדר|עומד|מראה|מופיע|יש|=|:)\s*)?(?:(?:על|ל)[־-]?\s*)?$/u;
const PANEL_ALARM = /(?:התראה|אזעקה|alarm)\s+(?:מספר\s+)?\d{1,2}(?!\d).*(?:פאנל|פנל|hmi|לוח)/iu;

type Kind = 'code' | 'maybe' | 'measure' | 'param' | 'thing' | 'other';

/** Every number of the text with what the words next to it say it is. 'maybe' = nothing says it is a code or is not. */
function numbers(q: string): { d: string; kind: Kind }[] {
  const all = [...q.matchAll(/\d+(?:[.:]\d+)*/gu)].map((m) => ({ d: m[0], at: m.index, end: m.index + m[0].length }));
  // "3 עד 5 בר", "8,5 בר": the unit after the second number is also the first one's.
  const unit: boolean[] = [];
  for (let i = all.length - 1; i >= 0; i--) {
    const n = all[i]!; const next = all[i + 1]; const gap = next ? q.slice(n.end, next.at) : '';
    unit[i] = UNIT.test(q.slice(n.end, n.end + 16)) || (!!next && !!unit[i + 1] && (gap === ',' || gap === '/' || /^\s*(?:עד|ל|[-–])\s*[-־]?\s*$/u.test(gap)));
  }
  const out: { d: string; kind: Kind }[] = [];
  all.forEach((n, i) => {
    const from = i ? all[i - 1]!.end : 0;
    const seg = q.slice(Math.max(from, n.at - 80), n.at);
    // Words before a comma, or before "והלחץ", speak of something else.
    const near = seg.split(/[,;!?]|\s(?=כש|כאשר|בשעה)|\sו(?=ה?(?:עוצמ|להב|לחץ|טמפ|עומס|הספק|מפלס|ספיק|זמן))/u).at(-1)!;
    const prev = out[i - 1]?.kind;
    const joined = i > 0 && /^\s*(?:,|\/|[-–]|עד|או|ו[-־]?|ל[-־]?)?\s*[-־]?\s*$/u.test(seg);
    const short = n.d.length < 3;
    const kind = (): Kind => {
      if (!/^\d{1,3}$/.test(n.d)) return 'other';
      if (unit[i] && !(!short && FAULT.test(near) && /^\s*פע/u.test(q.slice(n.end)))) return 'measure';
      if (prev === 'param' && !seg.includes(',') && VALUE_OF_PARAM.test(seg) && /\S/.test(seg)) return 'other';
      if (SET_TO.test(q.slice(Math.max(0, n.at - 60), n.at)) && !FAULT.test(near)) return 'measure';
      if (short && PANEL_ALARM.test(q)) return 'other';
      if (joined && prev) {
        const comma = seg.includes(',');
        if (prev === 'param') return 'param';
        if (prev === 'measure') return comma ? 'maybe' : 'measure';
        if (prev === 'thing') return short ? 'thing' : 'maybe';
        return prev;
      }
      if (PARAM.test(seg)) return 'param';
      if (LISTED.test(seg)) return 'other';
      if (THING.test(seg) && short) return 'thing';
      if (!short && /(?<![a-z])(?:err|error|fault|code|alarm|e|f)[\s.:=־-]*$/iu.test(seg)) return 'code'; // ERR603, F603
      if (LATIN.test(seg)) return 'other';
      if (i && /[a-z]\s*$/iu.test(q.slice(Math.max(0, all[i - 1]!.at - 4), all[i - 1]!.at)) && /^\s*=\s*$/.test(seg)) return 'other'; // Pb1 = 48
      if (short && BEFORE_COUNT.test(seg)) return 'measure';
      if (FAULT.test(near)) return 'code';
      if (!short) return !PART.test(near) && (MEASURE_NEXT.test(near) || (REACHED.test(near) && !DISPLAY.test(near) && THING_ANY.test(near))) ? 'measure' : DISPLAY.test(near) ? 'code' : 'maybe';
      if (REACHED.test(seg) || MEASURE.test(near)) return 'measure';
      return DISPLAY.test(near) ? 'code' : 'maybe';
    };
    out.push({ d: n.d, kind: kind() });
  });
  return out;
}

/** Numbers of up to three digits that nothing in the text explains as something else (a unit, a boiler, a reading). */
export const freeNumbers = (q: string): string[] => numbers(tidy(q)).filter((n) => n.kind === 'code' || n.kind === 'maybe').map((n) => n.d);

/** Display codes in a sentence as canonical codes ("H009"). With an H-code in the text, the other numbers are not codes. */
export function codesInQuestion(raw: string): string[] {
  const q = tidy(raw);
  const h = [...q.matchAll(H_CODE)].flatMap((m) => {
    // "H009 וגם 603": a second code without its letter.
    const next = /^\s*(?:,|\/|\+|ו[־-]?|וגם|ואז|ואחר כך|ואחרי זה)\s*(\d{3})(?![\d.,]\d|\d)/u.exec(q.slice(m.index + m[0].length));
    return next && !UNIT.test(q.slice(m.index + m[0].length + next[0].length)) ? [m[1]!, next[1]!] : [m[1]!];
  });
  if (h.length) return [...new Set(h.map(canon))];
  // One or two digits alone are too little: something in the text must speak of a fault or a display, or it is all there is.
  const speaks = FAULT.test(q) || DISPLAY.test(q) || /^\s*\d{1,3}(?:\s+\S+){0,2}\s*$/u.test(q);
  return [...new Set(numbers(q).filter((n) => n.kind === 'code' || (n.kind === 'maybe' && (n.d.length === 3 || speaks))).map((n) => canon(n.d)))];
}

/** Codes with the S prefix inside the text ("S013"). */
export const sCodes = (q: string): string[] => [...new Set([...q.matchAll(S_CODE)].map((m) => `S${m[1]}`))];

/** "H2": not a full display code. `code` is only a possible reading, to be confirmed on the display. */
export function shortCodes(raw: string): { typed: string; code: string }[] {
  const q = tidy(raw);
  return [...q.matchAll(H_CODE)].filter((m) => m[1]!.length < 3).map((m) => ({ typed: m[0].toUpperCase(), code: canon(m[1]!) }))
    .filter((x, i, all) => all.findIndex((y) => y.code === x.code) === i);
}

/** "HO09", "H0009", "U106": a full code only after a letter or a zero was changed. The reading is a suggestion, never a fact. */
export function typoCodes(raw: string): { typed: string; code: string }[] {
  return [...raw.matchAll(/(?<![\p{L}\d])(?:H[ .:־-]{0,2}(?=[\d ]{0,3}O)[\dO] ?[\dO] ?\d|H0+\d{3}|U\d{3}(?!\s*v))(?![\da-z])/giu)]
    .flatMap((m) => { const code = codesInQuestion(m[0])[0]; return code ? [{ typed: m[0].toUpperCase(), code }] : []; })
    .filter((x, i, all) => all.findIndex((y) => y.code === x.code) === i);
}

/** "P1" / "פרמטר 1": the LAMTEC book has no such parameter; on the RWF55 it may be Pb1 or SP1. (P2 is named by the book.) */
export function shortParam(q: string): '1' | undefined {
  return /(?<![\p{L}\d])[ובהלמש]{0,2}[-־]?(?:p|פרמטר\s+)[\s.-]*1(?![\d.,]\d|\d)/iu.test(q) ? '1' : undefined;
}

export type Route = 'code' | 'params' | 'ask';
/** Where the home search sends the text. Without the assistant or the parameters list it falls back to the code search. */
export function routeOf(raw: string, has: { params: boolean; ask: boolean }): Route {
  const words = raw.trim().split(/\s+/).filter(Boolean);
  if (!words.length || /^\s*[hs]\s?\d{1,3}\s*$/i.test(tidy(raw)) || sCodes(raw).length) return 'code';
  const nums = numbers(tidy(raw));
  const named = nums.filter((n) => n.kind === 'param').map((n) => n.d);
  // A request to act, with a number in it, gets the referral at once (rule R1). Two exceptions, and only when nothing else
  // is asked: reading about an ordinary parameter, and the 72 h exemption of the panel (a procedure of the book).
  const rest = raw.replace(/(?:לאפס|מאפסים|איפוס)\s+(?:(?:את|של|ה?פטור|בדיקת|ה?מונה|ה?טיימר)\s+){0,3}ה?[-־]?72(?!\d)/u, ' ')
    .replace(named.length && !named.some(PROTECTIVE) ? /(?:לשנות|לכוון)\s+(?:את\s+)?(?:ה?פרמטר(?:ים)?|p)/iu : /(?!)/u, ' ');
  if (/\d/.test(raw) && isActionRequest(rest)) return 'code';
  const codes = codesInQuestion(raw).length > 0;
  if (codes) return 'code';
  if (has.params && named.length && words.length <= 4) return 'params';
  if (has.params && words.length === 1 && topicParams(raw).length) return 'params';
  // A real sentence or a parameter name of the load controller (Pb1, rASL): no display code in it.
  if (has.ask && (named.length || /\p{L}{2,}/u.test(raw))) return 'ask';
  return has.params && (named.length || topicParams(raw).length || numbersIn(raw, () => true, true).length) ? 'params' : 'code';
}
