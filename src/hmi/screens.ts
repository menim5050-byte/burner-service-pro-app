// Which panel screenshot(s) from the book (S2 UNICAL 00340127) belong to each HMI item.
// Checked by hand against every screenshot, 7.12.2026 (Meni asked: "the matching screen, per the book").
// Rule (Meni, 7.12.2026): every item shows the book screen dedicated to its TOPIC, not a screen where the value only
// appears in the top status strip. Alarms: the topic screen first (the book has no picture per alarm), then the panel's
// alarm page (S2-p005-1, empty in the book). The book's picture for 4.3.4 (water level trend, p.27) is a copy of the
// conductivity trend picture, so it is not used.

/** Hebrew name of each screenshot, as titled on the panel. */
export const SCREEN_NAMES: Record<string, string> = {
  'S2-p005-1': 'דף ההתראות (ALLARMI; בספר הדף ריק)',
  'S2-p006-1': 'היסטוריית התראות',
  'S2-p007-1': 'היסטוריית אירועי 72 שעות (EVENT)',
  'S2-p008-1': 'חלון הזנת ערך (מקלדת, MIN/MAX)',
  'S2-p009-1': 'הגדרות הפאנל (PANEL SETTING)',
  'S2-p010-1': 'הגדרות הפאנל: זמזם ובהירות מסך',
  'S2-p013-1': 'גיבוי נתונים ל־USB (PANEL DATA BACK-UP)',
  'S2-p017-1': 'דף הלוגו (מקשי הניווט הראשיים)',
  'S2-p018-1': 'מבט כללי על המערכת (BOILER)',
  'S2-p022-1': 'תפריט המגמות (BOILER GENERAL TREND)',
  'S2-p023-1': 'מגמת לחץ הקיטור (BOILER PRESSURE)',
  'S2-p025-1': 'מגמת עומס המבער (BORNER LOAD)',
  'S2-p026-1': 'מגמת מוליכות מי הדוד (BOILER WATER CONDUCTIVITY)',
  'S2-p032-1': 'פיקוד ידני 1 מתוך 2: משאבות הזנה',
  'S2-p034-1': 'פיקוד ידני 2 מתוך 2: ניקוזים ושסתום נגד הצפה',
  'S2-p036-1': 'פטור 72 שעות (EXEMPTION 72h)',
  'S2-p040-1': 'הגדרות דוד 1 מתוך 8: משאבות ומפלס עבודה',
  'S2-p041-1': 'חלון בקרת מילוי המים (WATER LOAD SETTING)',
  'S2-p041-2': 'חלון בחירת משאבה (PUMP CHOICE)',
  'S2-p043-1': 'הגדרות דוד 2 מתוך 8: עצירת משאבה במפלס מקסימום',
  'S2-p044-1': 'הגדרות דוד 3 מתוך 8: התרעות מפלס ולחץ',
  'S2-p046-1': 'הגדרות דוד 4 מתוך 8: ניקוז תחתון',
  'S2-p048-1': 'הגדרות דוד 5 מתוך 8: ניקוז עליון ומוליכות',
  'S2-p050-1': 'הגדרות דוד 6 מתוך 8: נקודות עבודה',
  'S2-p052-1': 'הגדרות דוד 7 מתוך 8: שעון הדוד',
  'S2-p054-1': 'הגדרות דוד 8 מתוך 8: מכל קונדנס ו־DCS',
  'S2-p056-1': 'חזית לוח הדוד כפי שהיא נראית: המפתח TEST SICUREZZE, הלחצנים והנורות (עמוד 56)',
  'S2-p057-1': 'חזית לוח הדוד: מפסקים, בוררים, לחצנים ונורות (סעיף 5.1)',
  // Siemens RWF55 (S4)
  'S4-p011-1': 'תווית לדוגמה מהספר: RWF55.60A9 (עם Profibus). בדוד שלכם: RWF55.50A9 (בלי Profibus)',
  'S4-p020-1': 'בקר חימום: הדלקה ב־HYS1 וכיבוי ב־HYS3 (איור 6)',
  'S4-p020-2': 'בקר קירור: HYS4 ו־HYS6 (איור 7)',
  'S4-p021-1': 'מבער מווסת, מוצא 3 מצבים: אזורים 1, 2, 3 (איור 8)',
  'S4-p022-1': 'מבער מווסת, מוצא אנלוגי (איור 9)',
  'S4-p023-1': 'מבער דו־דרגתי, מוצא 3 מצבים (איור 10)',
  'S4-p024-1': 'מבער דו־דרגתי, מוצא אנלוגי (איור 11)',
  'S4-p027-1': 'החלפת נקודת עבודה SP1/SP2 או הזזה אנלוגית (איור 12)',
  'S4-p031-1': 'עקומת חימום לפי טמפרטורת חוץ: At1/Ht1, At2/Ht2 (איור 16)',
  'S4-p032-1': 'סף התגובה q (איור 17)',
  'S4-p033-1': 'התנעה קרה של המתקן (איור 18)',
  'S4-p035-1': 'הגנה מהלם תרמי TSS (איור 19)',
  'S4-p054-1': 'פונקציות התראה lk1 עד lk6 ביחס לנקודת העבודה (איור 28)',
  'S4-p054-2': 'פונקציות התראה lk7 ו־lk8, ערך גבול קבוע (איור 29)',
  'S4-p060-1': 'איך עובד הכיוונון העצמי (איור 30)',
  'S4-p062-1': 'עקומות התנעה: Pb קטן/גדול, rt/dt קטן/גדול, כיוון אופטימלי (איורים 33 עד 37)',
  'S4-p036-1': 'חזית הבקר: צגים, נוריות ומקשים (איור 20)',
  'S4-p036-2': 'המקש חץ למטה: הקטנת ערך (חלק מאיור 20)',
  'S4-p036-3': 'המקש חץ למעלה: הגדלת ערך (חלק מאיור 20)',
  'S4-p036-4': 'המקש ESC (חלק מאיור 20)',
  'S4-p036-5': 'המקש Enter (חלק מאיור 20)',
  'S4-p036-6': 'הנוריות בחזית ומה כל אחת מסמנת (חלק מאיור 20)',
  'S4-p036-7': 'שני הצגים והנורית USB (חלק מאיור 20)',
  'S4-p036-8': 'סמל התקשורת דרך הממשק (חלק מאיור 20)',
  'S4-p038-1': 'הצג בהדלקה: מקפים כ־5 שניות (איור 21)',
  'S4-p038-2': 'התצוגה הבסיסית והמעבר בין הרמות (איור 22)',
  'S4-p042-1': 'כיוונון עצמי: tUnE בצג הירוק (איור 23)',
  'S4-p043-1': 'גרסת תוכנה (איור 24)',
  'S4-p043-2': 'בדיקת צג: כל המקטעים דולקים (איור 25)',
  'S4-p044-1': 'הרמות OPr, PArA ו־ConF ומקשי הניווט (איור 26)',
  'S4-p045-1': 'תצוגת פרמטר: שם בירוק, ערך באדום',
  'S4-p076-1': '9999 מהבהב בצג העליון',
  'S4-p076-2': 'סמל התקשורת מהבהב',
  'S4-p076-3': 'הנקודה העשרונית הימנית דולקת (USB)',
  // MMT 452 level probe (S5)
  'S5-p004-5': 'פרק 4 בספר: הבדיקה מכוילת מהמפעל; ריק = \u20664mA\u2069, מלא = \u206620mA\u2069',
  'S5-p004-1': 'ראש הבדיקה: הנורית, הלחצן MODE והלחצן OK',
  'S5-p004-2': 'סעיף 4.1 בספר: לפני שמתחילים (סדר הצבעים, מצב המתנה, זיכרון)',
  'S5-p004-3': 'סעיף 4.2 בספר: קליטת ריק, נורית ירוקה',
  'S5-p004-4': 'סעיף 4.3 בספר: קליטת מלא, נורית כחולה',
  'S5-p005-1': 'סעיף 4.4 בספר: כיול, נורית צהובה',
  'S5-p005-2': 'סעיף 4.5 בספר: נורית אדומה, אזהרה או תקלה',
};

/** A drawing that is always shown together with another one (the numbered panel drawing goes with the real panel picture). */
export const SHOW_WITH: Record<string, string> = { 'S2-p057-1': 'S2-p056-1' };

/** The full book page as a picture, so every picture on it (key icons too) is seen. */
export const bookPageFile = (page: number) => `hmi-images/pages/S2-page-${String(page).padStart(3, '0')}.webp`;
export const BOOK_PAGES = 64;

/** What differs between the two book modules that share the HMI screens: the boiler panel (S2) and the Siemens RWF55 load controller (S4). */
export interface BookConfig {
  doc: 'S2' | 'S3' | 'S4' | 'S5';
  /** Only single pages of the book are on the site: no page turning. */
  singlePages?: true;
  /** aria-label of the search box. */
  searchLabel: string;
  /** Tab name for the 'parameter' items (default 'פרמטרים'). */
  parameterTab?: string;
  /** First printed page of the book file (default 1). */
  firstPage?: number;
  /** PDF page = printed page + pdfOffset (default 0). */
  pdfOffset?: number;
  /** Section label of an alarm or parameter item (default: the S2/S4 rules in Hmi.tsx). */
  sectionOf?: (i: { section?: string | undefined; kind: string }) => string;
  title: string;
  intro: string;
  pageFile: (page: number) => string;
  pages: number;
  alarmTab: string;
  alarmPlaceholder: string;
  guidePlaceholder: string;
  effectLabel: string;
  alarmNote: string;
}
export const HMI_BOOK: BookConfig = {
  doc: 'S2', searchLabel: 'חיפוש ב־HMI', title: 'בקר HMI', intro: 'לוח ההפעלה של הדוד: Weintek MT8090XE + PLC, לפי ספר ההפעלה של UNICAL DE 3 8000.',
  pageFile: bookPageFile, pages: BOOK_PAGES, alarmTab: 'התראות',
  alarmPlaceholder: 'מילה מההודעה בפאנל, למשל WATER LEVEL', guidePlaceholder: 'מה רוצים לעשות? למשל מפלס, 72',
  effectLabel: 'מה המערכת עושה',
  alarmNote: 'הספר מתאר גם איך משחררים את ההתראה בלחצן. זה לא מוצג כאן. כל בדיקה וטיפול בציוד נעשה לפי נוהל האתר ועל ידי איש מוסמך.',
};
export const RWF_BOOK: BookConfig = {
  doc: 'S4', searchLabel: 'חיפוש ב־RWF55', title: 'בקר עומס RWF55', intro: 'בקר העומס של המבער Siemens RWF55 (בדוד: RWF55.50A9CB), לפי ספר המשתמש CC1U7867en.',
  pageFile: (page) => `rwf-images/pages/S4-page-${String(page).padStart(3, '0')}.webp`, pages: 92, alarmTab: 'הודעות בצג',
  alarmPlaceholder: 'מה רואים בצג, למשל 9999 או HAnd', guidePlaceholder: 'מה רוצים לעשות? למשל נקודת עבודה, ידני',
  effectLabel: 'מה הספר אומר לעשות',
  alarmNote: 'בדיקה או טיפול בבקר, בחיישנים ובחיווט נעשים רק על ידי איש מוסמך לפי נוהל האתר.',
};
/** Operating chapters of the LAMTEC manual: shown inside the assistant's answers only. */
export const LAM_BOOK: BookConfig = {
  doc: 'S3', searchLabel: 'חיפוש', title: 'בקר המבער LAMTEC', intro: '', singlePages: true, pdfOffset: 1,
  pageFile: (page) => `lamtec-images/pages/S3-page-${String(page).padStart(3, '0')}.webp`, pages: 158,
  alarmTab: '', alarmPlaceholder: '', guidePlaceholder: '', effectLabel: '', alarmNote: '',
};
export const MMT_BOOK: BookConfig = {
  doc: 'S5', searchLabel: 'חיפוש ב־MMT452', title: 'כיול מד המפלס MMT 452',
  intro: 'בדיקת מפלס קיבולית \u2066M.M.T. 452\u2069: איך מכיילים, צעד אחרי צעד, לפי חוברת היצרן (באיטלקית, \u2066452_5xy_man Rev. 2\u2069, פרק 4).',
  pageFile: (page) => `mmt-images/pages/S5-page-${String(page).padStart(3, '0')}.webp`, pages: 5, firstPage: 4, pdfOffset: -3,
  alarmTab: 'צבעי הנורית', parameterTab: 'לחצנים ומוצא',
  alarmPlaceholder: 'איזה צבע רואים? למשל אדום, ירוק', guidePlaceholder: 'מה רוצים לעשות? למשל כיול',
  effectLabel: 'מה עושים',
  alarmNote: 'כל עבודה על בדיקת המפלס, וכל שינוי מפלס בדוד לצורך הכיול, נעשים רק על ידי איש מוסמך לפי נוהל האתר.',
  sectionOf: (i) => `§${i.section ?? '4'}`,
};

const ALARMS = 'S2-p005-1';
const GENERAL = 'S2-p018-1';
const EX72 = 'S2-p036-1';
const PRESS = 'S2-p023-1';

export const ITEM_SCREENS: Record<string, string[]> = {
  // Fields of the top status strip: their topic screen.
  'HMI-PG-4.2S': [GENERAL],                        // boiler and burner states, shown in the bar of the general page
  'HMI-PR-01': [PRESS, GENERAL],                   // boiler pressure
  'HMI-PR-02': ['S2-p025-1', GENERAL],             // burner load
  'HMI-PR-03': ['S2-p048-1', 'S2-p026-1'],         // conductivity: conductivity settings (5/8) + conductivity trend
  'HMI-PR-04': [EX72],                             // 72h deadline
  'HMI-PR-05': ['S2-p040-1', 'S2-p044-1'],         // water level: working level set point (1/8) + level pre-alarms (3/8)
  'HMI-PR-06': ['S2-p050-1', 'S2-p052-1'],         // actual set point: set point pages
  // Water level control (1/8) and its PID pop-up.
  'HMI-PR-07': ['S2-p040-1'],
  'HMI-PR-08': ['S2-p041-1', 'S2-p040-1'], 'HMI-PR-09': ['S2-p041-1', 'S2-p040-1'],
  'HMI-PR-10': ['S2-p041-1', 'S2-p040-1'], 'HMI-PR-11': ['S2-p041-1', 'S2-p040-1'],
  'HMI-PR-12': ['S2-p043-1'], 'HMI-PR-13': ['S2-p043-1'],
  'HMI-PR-14': ['S2-p044-1'], 'HMI-PR-15': ['S2-p044-1'], 'HMI-PR-16': ['S2-p044-1'],
  'HMI-PR-17': ['S2-p044-1', PRESS], 'HMI-PR-18': ['S2-p044-1', PRESS],
  'HMI-PR-19': ['S2-p046-1'], 'HMI-PR-20': ['S2-p046-1'], 'HMI-PR-21': ['S2-p046-1'], 'HMI-PR-22': ['S2-p046-1'],
  'HMI-PR-23': ['S2-p048-1'], 'HMI-PR-24': ['S2-p048-1'], 'HMI-PR-25': ['S2-p048-1'], 'HMI-PR-26': ['S2-p048-1'],
  'HMI-PR-27': ['S2-p050-1', 'S2-p052-1'], 'HMI-PR-28': ['S2-p050-1'], 'HMI-PR-29': ['S2-p050-1'],
  'HMI-PR-30': ['S2-p050-1'], 'HMI-PR-31': ['S2-p050-1'],
  'HMI-PR-32': ['S2-p052-1'], 'HMI-PR-33': ['S2-p050-1', 'S2-p052-1'], 'HMI-PR-34': ['S2-p050-1', 'S2-p052-1'], 'HMI-PR-35': ['S2-p052-1'],
  'HMI-PR-36': ['S2-p054-1'], 'HMI-PR-37': ['S2-p054-1'], 'HMI-PR-38': ['S2-p054-1'],
  'HMI-PR-39': ['S2-p054-1'], 'HMI-PR-40': ['S2-p054-1'],
  // Alarms: topic screen, then the alarm page.
  'HMI-AL-01': [ALARMS],
  'HMI-AL-02': ['S2-p054-1', 'S2-p034-1', ALARMS],          // anti-flood valve time-out (8/8) + manual control of the valve
  'HMI-AL-03': [EX72, 'S2-p056-1', 'S2-p057-1', 'S2-p007-1', ALARMS], 'HMI-AL-04': [EX72, 'S2-p056-1', 'S2-p057-1', 'S2-p007-1', ALARMS], 'HMI-AL-05': [EX72, ALARMS],
  'HMI-AL-06': ['S2-p054-1', ALARMS],                       // customer DCS (8/8)
  'HMI-AL-07': ['S2-p032-1', ALARMS], 'HMI-AL-08': ['S2-p032-1', ALARMS],
  'HMI-AL-09': ['S2-p040-1', GENERAL, ALARMS],              // inverter exclusion selection (1/8)
  'HMI-AL-10': ['S2-p040-1', GENERAL, ALARMS], 'HMI-AL-11': ['S2-p040-1', GENERAL, ALARMS], // pump choice, filling
  'HMI-AL-12': ['S2-p054-1', ALARMS], 'HMI-AL-13': ['S2-p054-1', ALARMS],
  'HMI-AL-14': [GENERAL, 'S2-p044-1', ALARMS], 'HMI-AL-15': [GENERAL, 'S2-p044-1', ALARMS],
  'HMI-AL-16': [GENERAL, 'S2-p043-1', ALARMS],
  'HMI-AL-17': ['S2-p048-1', 'S2-p026-1', ALARMS],          // salinity: conductivity block set point (5/8)
  'HMI-AL-18': [PRESS, GENERAL, ALARMS],
  'HMI-AL-19': [GENERAL, 'S2-p056-1', 'S2-p057-1', ALARMS], 'HMI-AL-20': [GENERAL, ALARMS], 'HMI-AL-21': [GENERAL, ALARMS],
  'HMI-AL-22': ['S2-p044-1', PRESS, ALARMS],                // maximum pressure pre-alarm set point (3/8)
  'HMI-AL-23': [GENERAL, ALARMS], 'HMI-AL-24': [GENERAL, ALARMS],
  'HMI-AL-25': ['S2-p032-1', ALARMS], 'HMI-AL-26': ['S2-p032-1', ALARMS],
  'HMI-AL-27': ['S2-p034-1', ALARMS], 'HMI-AL-28': ['S2-p034-1', ALARMS],
  'HMI-AL-29': [PRESS, ALARMS],                             // steam pressure analogue signal
  'HMI-AL-30': ['S2-p040-1', GENERAL, ALARMS],              // water level analogue signal
};

// Siemens RWF55 (S4). Every RWF item is listed (an empty list = no cut-out picture; the full book page is still shown),
// so the page-range fallback never mixes in pictures from the other book.
const RP = 'S4-p036-1', RNAV = 'S4-p038-2', RLEV = 'S4-p044-1', RPAR = 'S4-p045-1';
const RWF_SCREENS: Record<string, string[]> = {
  'RWF-MS-01': ['S4-p076-1', RP], 'RWF-MS-02': ['S4-p076-1', RP], 'RWF-MS-03': ['S4-p076-2'], 'RWF-MS-04': ['S4-p076-3'],
  'RWF-MS-05': [RP], 'RWF-MS-06': ['S4-p042-1'], 'RWF-MS-07': ['S4-p038-1'],
  'RWF-PG-1.3': [RP], 'RWF-PG-2.1': ['S4-p011-1'], 'RWF-PG-5.1': ['S4-p020-1', 'S4-p020-2'],
  'RWF-PG-5.2': ['S4-p021-1', 'S4-p022-1', 'S4-p023-1', 'S4-p024-1'], 'RWF-PG-5.3': [], 'RWF-PG-5.4': ['S4-p027-1'],
  'RWF-PG-5.5': ['S4-p031-1'], 'RWF-PG-5.6': ['S4-p032-1'], 'RWF-PG-5.7': ['S4-p033-1'], 'RWF-PG-5.8': ['S4-p035-1'],
  'RWF-PG-6.1': [RP], 'RWF-PG-6.2': ['S4-p038-1', RNAV], 'RWF-PG-6.3': [RNAV, RP],
  'RWF-PG-6.4': [RP], 'RWF-PG-6.5': [RP], 'RWF-PG-6.6': ['S4-p042-1'], 'RWF-PG-6.7': ['S4-p043-1', 'S4-p043-2'], 'RWF-PG-7': [RLEV, RPAR],
  'RWF-PG-8': [RLEV], 'RWF-PG-9.1': ['S4-p060-1', 'S4-p042-1'], 'RWF-PG-9.2': ['S4-p062-1'], 'RWF-PG-13': ['S4-p076-1', 'S4-p076-2', 'S4-p076-3'],
};
for (let n = 1; n <= 16; n++) RWF_SCREENS[`RWF-PA-${String(n).padStart(2, '0')}`] = [RPAR, RLEV];
for (let n = 1; n <= 42; n++) RWF_SCREENS[`RWF-CF-${String(n).padStart(2, '0')}`] = [RLEV];
// Parameters whose meaning the book draws in a figure: show that figure first (Meni: the picture of the topic).
const RWF_TOPIC: Record<string, string[]> = {
  'RWF-PA-01': ['S4-p062-1'], 'RWF-PA-02': ['S4-p062-1'], 'RWF-PA-03': ['S4-p062-1'], 'RWF-PA-04': ['S4-p021-1'],
  'RWF-PA-06': ['S4-p020-1'], 'RWF-PA-07': ['S4-p023-1'], 'RWF-PA-08': ['S4-p020-1'], 'RWF-PA-09': ['S4-p020-2'],
  'RWF-PA-10': ['S4-p020-2'], 'RWF-PA-11': ['S4-p020-2'], 'RWF-PA-12': ['S4-p032-1'],
  'RWF-PA-13': ['S4-p031-1'], 'RWF-PA-14': ['S4-p031-1'], 'RWF-PA-15': ['S4-p031-1'], 'RWF-PA-16': ['S4-p031-1'],
  'RWF-CF-17': ['S4-p060-1'], 'RWF-CF-20': ['S4-p035-1'], 'RWF-CF-21': ['S4-p035-1'], 'RWF-CF-22': ['S4-p035-1'], 'RWF-CF-23': ['S4-p035-1'],
  'RWF-CF-24': ['S4-p054-1', 'S4-p054-2'], 'RWF-CF-25': ['S4-p054-1', 'S4-p054-2'], 'RWF-CF-26': ['S4-p054-1', 'S4-p054-2'],
};
for (const [id, figs] of Object.entries(RWF_TOPIC)) RWF_SCREENS[id] = [...figs, ...RWF_SCREENS[id]!];
Object.assign(ITEM_SCREENS, RWF_SCREENS);

// MMT 452 level probe (S5): every item is listed, so pictures of the other books (same page numbers 4-5) never mix in.
const M4 = 'S5-p004-5', M41 = 'S5-p004-2', M42 = 'S5-p004-3', M43 = 'S5-p004-4', M44 = 'S5-p005-1', M45 = 'S5-p005-2', MPH = 'S5-p004-1';
Object.assign(ITEM_SCREENS, {
  'MMT-PG-4': [M4], 'MMT-PG-4.1': [MPH, M41], 'MMT-PG-4.2': [M42], 'MMT-PG-4.3': [M43], 'MMT-PG-4.4': [M44], 'MMT-PG-4.5': [M45],
  'MMT-LED-01': [M41], 'MMT-LED-02': [M42, M43, M44], 'MMT-LED-03': [M42], 'MMT-LED-04': [M43], 'MMT-LED-05': [M44],
  'MMT-LED-06': [M45, M42, M44], 'MMT-LED-07': [M45], 'MMT-LED-08': [MPH, M41],
  'MMT-F-01': [MPH, M41], 'MMT-F-02': [MPH, M42], 'MMT-F-03': [MPH, M41], 'MMT-F-04': [MPH, M41], 'MMT-F-05': [M41],
  'MMT-F-06': [M4], 'MMT-F-07': [M4], 'MMT-F-08': [M41],
} satisfies Record<string, string[]>);
