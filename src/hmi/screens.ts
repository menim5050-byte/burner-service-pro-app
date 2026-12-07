// Which panel screenshot(s) from the book (S2 UNICAL 00340127) belong to each HMI item.
// Checked by hand against every screenshot, 7.12.2026 (Meni asked: "the matching screen, per the book").
// Parameters: the screen on which the field itself appears. Alarms: the screen of the same topic first
// (the book has no picture per alarm), then the panel's alarm page where every alarm is listed.

/** Hebrew name of each screenshot, as titled on the panel. */
export const SCREEN_NAMES: Record<string, string> = {
  'S2-p005-1': 'דף ההתראות (ALARM)',
  'S2-p006-1': 'היסטוריית התראות',
  'S2-p007-1': 'היסטוריית אירועי 72 שעות (EVENT)',
  'S2-p018-1': 'מבט כללי על המערכת (BOILER)',
  'S2-p032-1': 'פיקוד ידני 1 מתוך 2: משאבות הזנה',
  'S2-p034-1': 'פיקוד ידני 2 מתוך 2: ניקוזים ושסתום נגד הצפה',
  'S2-p036-1': 'פטור 72 שעות (EXEMPTION 72h)',
  'S2-p040-1': 'הגדרות דוד 1 מתוך 8 (BOILER SETTING 1/8)',
  'S2-p041-1': 'חלון בקרת מילוי המים (WATER LOAD SETTING)',
  'S2-p041-2': 'חלון בחירת משאבה (PUMP CHOICE)',
  'S2-p043-1': 'הגדרות דוד 2 מתוך 8',
  'S2-p044-1': 'הגדרות דוד 3 מתוך 8',
  'S2-p046-1': 'הגדרות דוד 4 מתוך 8: ניקוז תחתון',
  'S2-p048-1': 'הגדרות דוד 5 מתוך 8: ניקוז עליון ומוליכות',
  'S2-p050-1': 'הגדרות דוד 6 מתוך 8: נקודות עבודה',
  'S2-p052-1': 'הגדרות דוד 7 מתוך 8: שעון התנעה',
  'S2-p054-1': 'הגדרות דוד 8 מתוך 8: מכל קונדנס ו־DCS',
};

const ALARMS = 'S2-p005-1';
const GENERAL = 'S2-p018-1';
const EX72 = 'S2-p036-1';

export const ITEM_SCREENS: Record<string, string[]> = {
  // Boiler setting 1/8 (§4.7.1): header fields and the water-load fields.
  'HMI-PR-01': ['S2-p040-1'], 'HMI-PR-02': ['S2-p040-1'], 'HMI-PR-03': ['S2-p040-1'],
  'HMI-PR-04': [EX72, 'S2-p040-1'], // the 72h deadline: its own page first
  'HMI-PR-05': ['S2-p040-1'], 'HMI-PR-06': ['S2-p040-1'], 'HMI-PR-07': ['S2-p040-1'],
  // PID pop-up opened from "PUMP INVERTER PID ADJUSTMENT" (p.41).
  'HMI-PR-08': ['S2-p041-1', 'S2-p040-1'], 'HMI-PR-09': ['S2-p041-1', 'S2-p040-1'],
  'HMI-PR-10': ['S2-p041-1', 'S2-p040-1'], 'HMI-PR-11': ['S2-p041-1', 'S2-p040-1'],
  'HMI-PR-12': ['S2-p043-1'], 'HMI-PR-13': ['S2-p043-1'],
  'HMI-PR-14': ['S2-p044-1'], 'HMI-PR-15': ['S2-p044-1'], 'HMI-PR-16': ['S2-p044-1'],
  'HMI-PR-17': ['S2-p044-1'], 'HMI-PR-18': ['S2-p044-1'],
  'HMI-PR-19': ['S2-p046-1'], 'HMI-PR-20': ['S2-p046-1'], 'HMI-PR-21': ['S2-p046-1'], 'HMI-PR-22': ['S2-p046-1'],
  'HMI-PR-23': ['S2-p048-1'], 'HMI-PR-24': ['S2-p048-1'], 'HMI-PR-25': ['S2-p048-1'], 'HMI-PR-26': ['S2-p048-1'],
  'HMI-PR-27': ['S2-p050-1'], 'HMI-PR-28': ['S2-p050-1'], 'HMI-PR-29': ['S2-p050-1'],
  'HMI-PR-30': ['S2-p050-1'], 'HMI-PR-31': ['S2-p050-1'],
  'HMI-PR-32': ['S2-p052-1'], 'HMI-PR-33': ['S2-p052-1'], 'HMI-PR-34': ['S2-p052-1'], 'HMI-PR-35': ['S2-p052-1'],
  'HMI-PR-36': ['S2-p054-1'], 'HMI-PR-37': ['S2-p054-1'], 'HMI-PR-38': ['S2-p054-1'],
  'HMI-PR-39': ['S2-p054-1'], 'HMI-PR-40': ['S2-p054-1'],
  // Alarms: topic screen, then the alarm page.
  'HMI-AL-01': [ALARMS],
  'HMI-AL-02': ['S2-p054-1', 'S2-p034-1', ALARMS], // anti-flood valve time-out (8/8) + manual control of the valve
  'HMI-AL-03': [EX72, 'S2-p007-1', ALARMS], 'HMI-AL-04': [EX72, 'S2-p007-1', ALARMS], 'HMI-AL-05': [EX72, ALARMS],
  'HMI-AL-06': ['S2-p054-1', ALARMS],
  'HMI-AL-07': ['S2-p032-1', ALARMS], 'HMI-AL-08': ['S2-p032-1', ALARMS],
  'HMI-AL-09': [GENERAL, ALARMS],
  'HMI-AL-10': [GENERAL, ALARMS], 'HMI-AL-11': [GENERAL, ALARMS],
  'HMI-AL-12': ['S2-p054-1', ALARMS], 'HMI-AL-13': ['S2-p054-1', ALARMS],
  'HMI-AL-14': [GENERAL, ALARMS], 'HMI-AL-15': [GENERAL, ALARMS], 'HMI-AL-16': [GENERAL, ALARMS],
  'HMI-AL-17': ['S2-p048-1', ALARMS], // conductivity set point for boiler block (5/8)
  'HMI-AL-18': [GENERAL, ALARMS], 'HMI-AL-19': [GENERAL, ALARMS], 'HMI-AL-20': [GENERAL, ALARMS], 'HMI-AL-21': [GENERAL, ALARMS],
  'HMI-AL-22': ['S2-p044-1', ALARMS], // maximum pressure pre-alarm set point (3/8)
  'HMI-AL-23': [GENERAL, ALARMS], 'HMI-AL-24': [GENERAL, ALARMS],
  'HMI-AL-25': ['S2-p032-1', ALARMS], 'HMI-AL-26': ['S2-p032-1', ALARMS],
  'HMI-AL-27': ['S2-p034-1', ALARMS], 'HMI-AL-28': ['S2-p034-1', ALARMS],
  'HMI-AL-29': [GENERAL, ALARMS], 'HMI-AL-30': [GENERAL, ALARMS],
};
