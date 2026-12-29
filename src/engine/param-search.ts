// Finds LAMTEC parameters by everyday words (Meni, 29.12.2026: a question about how fast the burner rises did not
// reach P 729). Shared by the parameters screen and the assistant's server function. Only picks which verified
// parameters to show; it writes no professional text.

export interface ParamText { no: string; title: string; text: string }

/** Whole Hebrew words, with up to three leading prefix letters ("ובמבער"), so "האטימות" is not "האטה". */
const words = (list: string) => new RegExp(`(?<![\\p{L}])[ושכלבמה]{0,3}(?:${list})(?![\\p{L}])`, 'iu');
/** How fast or how strongly. */
const SPEED = words('קצב|רצב|קצה|מהירות|מהר|מהיר|מהירה|לאט|איטי|איטית|האטה|הדרגה|הדרגתי|הדרגתית|פתאום|פתאומי|פתאומית|חזק|חזקה|עוצמה|עוצמת|אגרסיבי|אגרסיבית|מתון|מתונה|בת אחת|speed|rate|slow|slowly|fast');
/** The burner going up, down or opening. */
const MOVE = words('עליה|עלייה|עליית|עלית|עולה|עולים|עלה|עלתה|עלו|עלות|יעלה|תעלה|יעלו|מטפס|מטפסת|טפס|מזנק|מזנקת|זינוק|ירידה|ירידת|יורד|יורדת|ירד|ירדה|רדת|ירידות|פתיחה|פתיחת|פתיחות|פותח|פותחת|פתוח|יפתח|תפתח|נפתח|נפתחת|היפתח|ייפתח|תיפתח|הפתח|מגיע|מגיעה|הגיע|יגיע|מעבר|עובר|עוברת|עבור|יעבור|מגביר|מגבירים|הגביר|הגברה|הגברת|האצה|מאיץ|תגובה|תגובת|מגיב|ramp|rise|rises');
/** Words that already say both; the first pair stands alone, the others need the burner named. */
const RAMP = words('רמפה|רמפת|ramp');
const JUMP = words('קופץ|קופצת|קפץ|קופצים|קפיצה|קפיצות|קפיצת|מזנק|מזנקת|זינוק');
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

/** Known parameter numbers written inside a sentence. Two digits only right after P / פרמטר ("18 בר" is no parameter);
 *  `marked` asks for that prefix always. */
export function numbersIn(q: string, known: (no: string) => boolean, marked = false): string[] {
  const hits = [...q.matchAll(/(?<![\p{L}\d.,])([ובהלמש]{0,2}-?p[\s.-]*|[ובהלמש]{0,2}פרמטר(?:ים)?\s+(?:מספר\s+|מס['׳]?\s+)?|[ובהלמש]?-?)(\d{2,3})(?![\d.,]\d|\d)/giu)];
  return [...new Set(hits.filter((m) => known(m[2]!) && ((m[2]!.length === 3 && !marked) || /p|פרמטר/i.test(m[1]!))).map((m) => m[2]!))];
}

const STOP = new Set(['איזה', 'איזו', 'איך', 'מה', 'של', 'את', 'אני', 'עם', 'על', 'זה', 'יש', 'אין', 'לא', 'כמה', 'למה', 'מתי', 'איפה', 'אם', 'גם', 'רק', 'כל', 'או', 'אבל', 'הוא', 'היא',
  'קובע', 'קובעת', 'פרמטר', 'פרמטרים', 'בקר', 'למטק', 'lamtec', 'etamatic', 'אפשר', 'ניתן', 'רוצה', 'צריך', 'לי', 'שלי', 'מחשב', 'טכנאי', 'תוכנה', 'מבער', 'המבער', 'דוד', 'מדי', 'עושה', 'משנה', 'משנים', 'מחליף', 'פנל', 'פאנל', 'the', 'parameter', 'how', 'what']);
/** The word itself, and without one or two leading prefix letters ("בתקשורת" also as "תקשורת"). */
const forms = (w: string) => [w, ...(/^[והבלמשכ][א-ת]{3,}$/.test(w) ? [w.slice(1)] : []), ...(/^[ושכמ][הבלמ][א-ת]{3,}$/.test(w) ? [w.slice(2)] : []),
  ...(/אוורור|איוורור|אוורר/.test(w) ? ['שטיפ'] : [])];

/** Best parameters for a free sentence: numbers it names, then a known field subject, then shared rare words. */
export function rankParams(list: ParamText[], q: string, max = 10): string[] {
  const known = (no: string) => list.some((p) => p.no === no);
  const asked = numbersIn(q, known);
  if (asked.length) return asked.slice(0, max);
  const topic = topicParams(q).filter(known);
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
