import { describe, expect, it } from 'vitest';
import { chunks, langOf, pickVoice, placeAfterChange, toSpoken } from '../src/speech/text';

describe('reading aloud: what the voice says', () => {
  it('says a code digit by digit and keeps other numbers', () => {
    expect(toSpoken('קוד H009.')).toBe('קוד H 0 0 9.');
    expect(toSpoken('טלפון 0528280234')).toBe('טלפון 0 5 2 8 2 8 0 2 3 4');
    expect(toSpoken('ערך 0.5 בשעה 09:05, 07.12.2026, H147')).toBe('ערך 0.5 בשעה 09:05, 07.12.2026, H147');
  });
  it('says ranges only where they are ranges', () => {
    expect(toSpoken('זרם \u20664...20mA\u2069 כרגיל')).toBe('זרם 4 עד 20 מיליאמפר כרגיל');
    expect(toSpoken('0.0...HYS3, נרשמת: …CHECK')).toBe('0.0 עד HYS3, נרשמת: …CHECK');
    expect(toSpoken('0-20 שניות**, ניתן')).toBe('0 עד 20 שניות, ניתן');
    expect(toSpoken('מהדקים 5-6 סגורים')).toBe('מהדקים 5-6 סגורים');
  });
  it('says signs by name and never drops a minus', () => {
    expect(toSpoken('בטווח \u200e-50% עד \u200e+50% ערך')).toBe('בטווח מינוס 50% עד פלוס 50% ערך');
    expect(toSpoken('לחץ גז < מינימום')).toBe('לחץ גז קטן מ־ מינימום');
    expect(toSpoken('20 mA = 1500 °C')).toBe('20 מיליאמפר שווה 1500 מעלות צלזיוס');
  });
  it('says a minus that the Hebrew text writes after the number', () => {
    expect(toSpoken('1999- מהבהב בצג')).toBe('מינוס 1999 מהבהב בצג');
    expect(toSpoken('40-...120, ברירת מחדל 10-')).toBe('מינוס 40 עד 120, ברירת מחדל מינוס 10');
    expect(toSpoken('1999-...0.0, ברירת מחדל 5-')).toBe('מינוס 1999 עד 0.0, ברירת מחדל מינוס 5');
  });
  it('keeps English text English', () => {
    expect(toSpoken('-1999 flashing', 'en')).toBe('minus 1999 flashing');
    expect(toSpoken('Oil pressure < min 4...20 mA', 'en')).toBe('Oil pressure less than min 4 to 20 mA');
  });
  it('cuts long text into short parts without losing a word', () => {
    const t = 'בדוק את עוצמת הלהבה, את הניקיון ואת הכבל '.repeat(20) + '. סוף 4.5 bar.';
    const c = chunks(t);
    expect(c.every((x) => x.length <= 180)).toBe(true);
    expect(c.join(' ').replace(/\s+/g, '')).toBe(toSpoken(t).replace(/\s+/g, ''));
  });
  it('keeps a list number and a label with their text', () => {
    expect(chunks('1. לבדוק את הלהבה. 2. לבדוק את החיווט.')).toEqual(['1. לבדוק את הלהבה.', '2. לבדוק את החיווט.']);
    expect(chunks('מקור: ספר היצרן, עמוד 77')).toEqual(['מקור: ספר היצרן, עמוד 77']);
  });
  it('goes on after text was added, stops when the text was replaced', () => {
    expect(placeAfterChange(['א', 'ב'], ['א', 'תמונה', 'ב', 'ג'])).toBe(2);
    expect(placeAfterChange(['צעד 1', 'מקור'], ['צעד 2', 'מקור'])).toBe(-1);
  });
  it('picks the language and a Hebrew voice in every spelling', () => {
    expect([langOf('H009'), langOf('kW'), langOf('זמן SETPOINT'), langOf('Flame signal does not appear')]).toEqual(['he', 'he', 'he', 'en']);
    const v = (lang: string, localService = true) => ({ lang, localService });
    expect(pickVoice([v('en-US'), v('iw_IL')], 'he')?.lang).toBe('iw_IL');
    expect(pickVoice([v('he-IL', false), v('he_IL')], 'he')?.localService).toBe(true);
    expect(pickVoice([v('en-US'), v('hy-AM')], 'he')).toBeUndefined();
  });
});
