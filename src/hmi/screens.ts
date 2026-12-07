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
};

/** A drawing that is always shown together with another one (the numbered panel drawing goes with the real panel picture). */
export const SHOW_WITH: Record<string, string> = { 'S2-p057-1': 'S2-p056-1' };

/** The full book page as a picture, so every picture on it (key icons too) is seen. */
export const bookPageFile = (page: number) => `hmi-images/pages/S2-page-${String(page).padStart(3, '0')}.webp`;
export const BOOK_PAGES = 64;

const ALARMS = 'S2-p005-1';
const GENERAL = 'S2-p018-1';
const EX72 = 'S2-p036-1';
const PRESS = 'S2-p023-1';

export const ITEM_SCREENS: Record<string, string[]> = {
  // Fields of the top status strip: their topic screen.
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
  'HMI-PR-27': ['S2-p050-1', 'S2-p052-1'], 'HMI-PR-28': ['S2-p050-1', 'S2-p052-1'], 'HMI-PR-29': ['S2-p050-1'],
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
