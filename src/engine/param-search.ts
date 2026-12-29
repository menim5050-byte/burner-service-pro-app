// Finds LAMTEC parameters by everyday words (Meni, 29.12.2026: a question about how fast the burner rises did not
// reach P 729). Shared by the parameters screen and the assistant's server function. Only picks which verified
// parameters to show; it writes no professional text.

export interface ParamText { no: string; title: string; text: string }

/** Whole Hebrew words, with up to three leading prefix letters ("ובמבער"), so "האטימות" is not "האטה". */
const words = (list: string) => new RegExp(`(?<![\\p{L}])[ושכלבמה]{0,3}(?:${list})(?![\\p{L}])`, 'iu');
/** How fast or how strongly. */
const SPEED = words('קצב|רצב|קצה|מהירות|מהר|מהיר|מהירה|לאט|איטי|איטית|האטה|הדרגה|הדרגתי|הדרגתית|פתאום|פתאומי|פתאומית|חזק|חזקה|עוצמה|עוצמת|אגרסיבי|אגרסיבית|מתון|מתונה|בת אחת|speed|rate|slow|slowly|fast');
/** The burner going up, down or opening. */
const MOVE = words('עליה|עלייה|עליית|עלית|עולה|עולים|עלה|עלתה|עלו|עלות|יעלה|תעלה|יעלו|מטפס|מטפסת|טפס|יטפס|תטפס|טיפוס|יזנק|תזנק|מזנק|מזנקת|זינוק|ירידה|ירידת|יורד|יורדת|ירד|ירדה|רדת|ירידות|פתיחה|פתיחת|פתיחות|פותח|פותחת|פתוח|יפתח|תפתח|נפתח|נפתחת|היפתח|ייפתח|תיפתח|הפתח|מגיע|מגיעה|הגיע|יגיע|מעבר|עובר|עוברת|עבור|יעבור|מגביר|מגבירים|הגביר|הגברה|הגברת|האצה|מאיץ|תגובה|תגובת|מגיב|ramp|rise|rises');
/** Words that already say both; the first pair stands alone, the others need the burner named. */
const RAMP = words('רמפה|רמפת|ramp');
const JUMP = words('קופץ|קופצת|קפץ|קפצה|קפוץ|יקפוץ|תקפוץ|יקפצו|יזנק|תזנק|קופצים|קפיצה|קפיצות|קפיצת|מזנק|מזנקת|זינוק');
/** Asking to slow the burner itself. */
const SLOW = words('האטה|האט|האיט|מאט|מאטים|מאיט|מאיטים|נאט|מתן|מיתון|ממתנים|ממתן|רכך|ריכוך|איטי|איטית|לאט|מהיר מדי|מהר מדי');
const SOFTSTART = /(?<![\p{L}])[ולבה]?(?:התחלה|פתיחה|עלייה|התנעה)\s+רכה(?![\p{L}])/u;
const TIME = words('זמן|כמה שניות');
const LOW = /(?<![\p{L}])[ולבהמכ]{0,2}(?:אש\s+ה?(?:קטנה|נמוכה|חלשה)|(?:עומס|הספק)\s+ה?(?:נמוך|מינימלי|בסיס))(?![\p{L}])/u;
const FULL = /(?<![\p{L}])[ולבהמכ]{0,2}(?:אש\s+ה?(?:גדולה|חזקה|גבוהה|מלאה)|(?:עומס|הספק)\s+ה?(?:מלא|גבוה|מקסימלי))(?![\p{L}])/u;
const BURNER = words('מבער|מבערים|ברנר|אש|להבה|הספק|עומס|גז|אוויר|אויר|מצערת|מדף|מדפים|דמפר|burner|load|flame');
const FLAMER = words('מבער|ברנר|אש|burner');
/** Another subject in the question: the burner's rise is not what is asked. */
const OTHER = words('תקשורת|baud|טורי|טורית|אטימות|o2|חמצן|שמן|משאבה|משאבת|מפלס|מים|כבה|שפה|הצתה|הצתת|ניצוץ|בטיחות|תקלה|תקלות|קוד|הודעה|הודעת|אזעקה|אזעקת|התראה|התראת|מפסק|מפסקים|פחת|פיוז|נתיך|ממסר|מאוורר|מסך|צג');
/** Going out or a fault only disturbs when the rise itself is not described ("עולה מהר מדי ואז נכבה" is about the rise). */
const SOFT = words('נכבה|נכבית|כיבוי');
const COLD = /(?<![\p{L}])(?:[ושכהבל]{0,3}דוד\s+(?:עוד\s+|עדיין\s+)?ה?קר|מצב קר|התנעה קרה|הלם תרמי)(?![\p{L}])/u;
const WARMING = words('מתחמם|מתחממת|התחמם|יתחמם|תחמם|התחממות|חימום');
const HOLD = words('מגבילים|הגביל|מגביל|הגבלה|הגבלת|החזיק|מחזיקים');
const PRESSURE = words('לחץ|טמפרטורה|טמפרטורת');

/** Parameters for a known field subject, best first; [] when the question is not clearly about one. */
export function topicParams(q: string): string[] {
  if (OTHER.test(q) || /(?<![\p{L}\d])H\s?\d{3}/iu.test(q)) return [];
  const burner = BURNER.test(q); const up = MOVE.test(q) || FULL.test(q);
  if ((COLD.test(q) || WARMING.test(q)) && (MOVE.test(q) || LOW.test(q) || (burner && (JUMP.test(q) || SPEED.test(q) || HOLD.test(q))))) return ['729', '791', '792', '793', '790'];
  const fast = SPEED.test(q) && up;
  const rise = RAMP.test(q) || (fast && !(SOFT.test(q) && !MOVE.test(q))) || (JUMP.test(q) && burner) || (SLOW.test(q) && burner && !SOFT.test(q) && (FLAMER.test(q) || MOVE.test(q)))
    || (SPEED.test(q) && burner && words('שינוי|שינויי|משתנה').test(q)) || SOFTSTART.test(q)
    || (TIME.test(q) && ((MOVE.test(q) && FLAMER.test(q)) || words('עלייה|עליה|עליית|עלית').test(q)));
  // "הלחץ עולה לאט" is about the pressure, unless the burner is named too.
  return rise && !(PRESSURE.test(q) && !burner) ? ['729', '718'] : [];
}

/** Other field subjects whose everyday words are not the book's words. For search and reading only: unlike topicParams,
 *  nothing here is forced into an answer of the assistant. */
function subjectParams(q: string): string[] {
  if (words('אוורור|איוורור|מאווררים|נאוורר|שטיפה|שטיפת|purge').test(q)) return /(?:אחרי|לאחר|בסוף)\s+(?:ה?כיבוי|ש?נכבה|ש?כבה)|post/iu.test(q) ? ['758'] : ['785', '784', '758'];
  if (/o2|(?<![\p{L}])[ושכלבמה]{0,2}חמצן(?![\p{L}])/iu.test(q) && /לא (?:עובד|מגיב|מתקן|פועל|נכנס|מווסת)|כבוי|נכבה|מנוטרל|המתנה|standby/iu.test(q)) return ['904', '914', '915', '897'];
  if (/(?<![\p{L}])[ושכלבמה]{0,2}חמצן(?![\p{L}])/u.test(q)) return ['437', '904', '897'];
  if (/(?:באיזה|מאיזה|איזה)\s+לחץ/u.test(q) && words('נדלק|נכבה|כבה|מתחיל|מפסיק|נכנס|יוצא').test(q)) return ['802', '804', '790'];
  if ((words('מנסה|מנסים|ניסיון|ניסיונות|נסיונות|חוזרת|מחדש|שוב').test(q) && words('הידלק|נדלק|הדליק|הדלקה|הצתה|הצית|התנעה|התניע|עלות|מתניע').test(q)) || /restart/i.test(q)) return ['836', '425'];
  return [];
}

/** Known parameter numbers written inside a sentence. Two digits only right after P / פרמטר ("18 בר" is no parameter);
 *  `marked` asks for that prefix always. */
export function numbersIn(q: string, known: (no: string) => boolean, marked = false): string[] {
  // "פרמטרים 718 ו־729": the word stands for every number of the list.
  const text = q.replace(/(פרמטר(?:ים)?\s+)(\d{2,3}(?:\s*(?:,|ו[-־]?|ל[-־]?|או|עד|-|–)\s*\d{2,3})+)(?!\d)/gu, (_, w: string, l: string) => l.match(/\d+/g)!.map((n) => w + n).join(' '));
  const hits = [...text.matchAll(/(?<![\p{L}\d.,])([ובהלמש]{0,2}[-־]?p[\s.-]*|[ובהלמש]{0,2}[-־]?פרמטר(?:ים)?\s+(?:מספר\s+|מס['׳]?\s+)?|[ובהלמש]?[-־]?)(\d{2,3})(?![\d.,]\d|\d)/giu)];
  return [...new Set(hits.filter((m) => known(m[2]!) && ((m[2]!.length === 3 && !marked) || /p|פרמטר/i.test(m[1]!))).map((m) => m[2]!))];
}

/** Safety times, purge, leak test, flame monitoring and restart: shown for reading, never pushed at a question that wants to change them. */
export const PROTECTIVE = (no: string) => ['425', '728', '765', '766', '836'].includes(no) || (Number(no) >= 772 && Number(no) <= 789);

/** Asking to change a value, in the forms people type: "לשנות", "תשני", "איך משנים", "איך אני מעלה", "set". Reports of the
 *  past ("העלינו את P780", "מי שינה") are not requests. */
const NOUNS = 'שינוי|העלאה|העלאת|הורדה|הורדת|הגדלה|הגדלת|הקטנה|הקטנת|הארכה|הארכת|קיצור|הפחתה|הפחתת|השבתה|השבתת';
/** Wording that says the change was already made, or asks about its effect: "אחרי שינוי P780 הופיע H009". Only this is taken
 *  out ('עשה' and 'נעשה' alone are also requests); a fault code in the text proves nothing ("שינוי P780 ל-5 בגלל H009" is a request). */
const DONE = new RegExp(`(?<![\\p{L}])(?:[וש]?(?:אחרי|לאחר|מאז|בעקבות)|(?:הטכנאי|מישהו)\\s+עשה|[ושה]?(?:עשינו|עשיתי|ביצע|ביצעו|ביצענו|נעשתה|בוצע|בוצעה)|ה?השפעת|ה?(?:השפעה|משמעות|תוצאה)\\s+של)\\s+ה?(?:${NOUNS})(?![\\p{L}])|after\\s+changing`, 'giu');
export const withoutDone = (q: string) => q.replace(DONE, ' - ');
const CHANGE = new RegExp([
  '(?<![\\p{L}])(?:[ושהמכ]{0,2}ל(?:שנות|העלות|הוריד|הגדיל|הקטין|האריך|קצר|שים|הגדיר|כוון|עדכן|הכניס|הזין|החליף|הפחית|הנמיך|הגביר|הוסיף|כבות|השבית|דלג|בטל|קבוע|אפס|עקוף|גשר|נטרל)',
  '[ושה]?[תנא](?:שנה|שני|שנו|(?:וריד|גדיל|קטי[נן]|קצר|שי[מם]|גדיר|כוו[נן]|עדכ[נן]|כניס|זי[נן]|חלי[פף]|פחית|נמי[כך]|גביר|וסיף|שבית|דלג|בטל|אפס|עקוף|גשר|נטרל)[יו]?|אריכ[יו])', '[ושה]?ת(?:עלי|עלו|כבי|כבו)', '[ושה]?[תא]כבה',
  'ו?תעלה', 'אעלה', 'ו?תאריך(?=\\s+(?:את|ל?p|פרמטר|זמן))', 'נאריך',
  '[ושה]?מ(?:שנים|עלים|ורידים|גדילים|קטינים|אריכים|קצרים|גדירים|כוונים|עדכנים|כניסים|זינים|חליפים|פחיתים|נמיכים|גבירים|וסיפים|כבים|שביתים|דלגים|בטלים|אפסים)',
  '(?:אני|איך)\\s+מ(?:שנה|עלה|וריד|ורידה|גדיל|גדילה|קטין|קטינה|אריך|אריכה|קצר|קצרת|גדיר|גדירה|כניס|כניסה|חליף|חליפה|פחית|פחיתה|וסיף|וסיפה|בטל|בטלת|כבה|דלג|דלגת)',
  NOUNS,
  'change|changing|modify|increase|decrease|raise|lower|reduce|extend|shorten|adjust|disable|set(?=\\s+(?:the\\s+)?(?:p|safety|\\d)))(?![\\p{L}])',
  // The imperative looks like the past ("העלה"), so only as the first word: "שנה P780 ל-5".
  '^\\s*(?:בבקשה\\s+)?(?:שנה|שני|שנו|העלה|העלי|העלו|הורד|הורידי|הורידו|הגדל|הגדילי|הגדילו|הקטן|הקטיני|הקטינו|הארך|האריכי|האריכו|קצר|קצרי|קצרו|הגדר|הגדירי|שים|שימי|שימו|הכנס|הזן|החלף|הפחת|הוסף|כבה|השבת|דלג|בטל|עדכן)(?![\\p{L}])',
].join('|'), 'giu');
export const hasChangeVerb = (q: string) => withoutDone(q).search(CHANGE) >= 0;
const NAMES_PARAM = /(?<![a-z\d])p[\s.:-]*\d|פרמטר|(?<![a-z])param/giu;
/** A three-digit number that is not a display code ("H780") and has no unit after it. */
const THREE = /(?<![\d.,]|(?<![\p{L}])[hs][\s.:-]?)(\d{3})(?![\d.,]\d|\d|\s*(?:%|°|בר(?![\p{L}])|מ["״]?בר|מילי|mbar|ppm|מעלות|שניות|שעות))/giu;
const SHOWS_CODE = /קוד|תקל|מופיע|הופיע|מציג|מראה/u;
/** A request to change a protective parameter (safety time, purge, leak test, flame monitoring, restart): the verb and the
 *  parameter stand up to six words apart, in either order. A bare number ("לשנות 780") counts when nothing speaks of a code. */
export function changesProtective(text: string): boolean {
  const q = withoutDone(text);
  // "780 על 5 אפשר": a value for the number, with no verb at all.
  if (!SHOWS_CODE.test(q) && PROTECTIVE(/^\s*(?:פרמטר\s+|p\s*)?(\d{3})\s*(?:על|ל|=)[\s־-]*\d{1,3}(?!\d)/iu.exec(q)?.[1] ?? '')) return true;
  const nums = [...q.matchAll(THREE)].filter((m) => PROTECTIVE(m[1]!)).map((m) => m.index);
  if (!nums.length) return false;
  const named = q.search(NAMES_PARAM) >= 0;
  if (!named && SHOWS_CODE.test(q)) return false;
  const wordAt = (i: number) => (q.slice(0, i).match(/\S+/gu) ?? []).length;
  const at = nums.map(wordAt);
  return [...q.matchAll(CHANGE)].some((m) => { const v = wordAt(m.index + m[0].length); return at.some((n) => Math.abs(n - v) <= (named ? 7 : 4)); });
}

const STOP = new Set(['איזה', 'איזו', 'איך', 'מה', 'של', 'את', 'אני', 'עם', 'על', 'זה', 'יש', 'אין', 'לא', 'כמה', 'למה', 'מתי', 'איפה', 'אם', 'גם', 'רק', 'כל', 'או', 'אבל', 'הוא', 'היא',
  'קובע', 'קובעת', 'פרמטר', 'פרמטרים', 'בקר', 'למטק', 'lamtec', 'etamatic', 'אפשר', 'ניתן', 'רוצה', 'צריך', 'לי', 'שלי', 'מחשב', 'טכנאי', 'תוכנה', 'מבער', 'המבער', 'דוד', 'מדי', 'עושה', 'משנה', 'משנים', 'מחליף', 'פנל', 'פאנל', 'the', 'parameter', 'how', 'what']);
/** The word itself, and without one or two leading prefix letters ("בתקשורת" also as "תקשורת"). */
const forms = (w: string) => [w, ...(/^[והבלמשכ][א-ת]{3,}$/.test(w) ? [w.slice(1)] : []), ...(/^[ושכמ][הבלמ][א-ת]{3,}$/.test(w) ? [w.slice(2)] : []),
  ...(/אוורור|איוורור|מאווררים/.test(w) ? ['שטיפ'] : []), ...(/^ה?חמצן$/.test(w) ? ['o2'] : [])];

/** Best parameters for a free sentence: numbers it names, then a known field subject, then shared rare words. */
export function rankParams(list: ParamText[], q: string, max = 10): string[] {
  const known = (no: string) => list.some((p) => p.no === no);
  const asked = numbersIn(q, known);
  if (asked.length) return asked.slice(0, max);
  const main = topicParams(q);
  const topic = (main.length ? main : subjectParams(q)).filter(known);
  const typed = [...new Set((q.toLowerCase().match(/[\p{L}\d]{2,}/gu) ?? []))].filter((w) => !forms(w).some((f) => STOP.has(f))).map(forms);
  const hay = list.map((p) => ({ no: p.no, title: p.title.toLowerCase(), text: p.text.toLowerCase() }));
  const score = new Map<string, number>();
  for (const w of typed) {
    const inTitle = hay.filter((h) => w.some((f) => h.title.includes(f)));
    const any = hay.filter((h) => w.some((f) => h.title.includes(f) || h.text.includes(f)));
    if (!any.length) continue;
    const rare = Math.log(1 + list.length / any.length);
    for (const h of any) score.set(h.no, (score.get(h.no) ?? 0) + rare * (inTitle.includes(h) ? 2 : 1));
  }
  const sorted = [...score].sort((a, b) => b[1] - a[1] || Number(a[0]) - Number(b[0]));
  const best = sorted[0]?.[1] ?? 0;
  // With a known subject, only the strongest word matches follow it, so a wrong guess never hides the right card.
  const byWord = sorted.filter(([, s]) => s >= best * (topic.length ? 0.9 : 0.6)).slice(0, topic.length ? 3 : max).map(([no]) => no);
  return [...new Set([...topic, ...byWord])].slice(0, max);
}
