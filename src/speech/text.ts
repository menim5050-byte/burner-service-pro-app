// What the voice says for a text on the screen (Meni, 28.12.2026: a button that reads everything written).
// Only signs a voice cannot say are replaced by their name. Words and numbers are never changed.

const HEBREW = /[\u0590-\u05FF]/;

/** Pure English text (a book line without a translation) gets an English voice; everything else is Hebrew. */
export const langOf = (t: string): 'he' | 'en' => (!HEBREW.test(t) && /[A-Za-z]{3}/.test(t) && /[a-z]{3}|[A-Za-z]{3,}\s+[A-Za-z]{2,}/.test(t) ? 'en' : 'he');

const N = String.raw`\d+(?:[.,]\d+)?`;
const UNIT = String.raw`שניות|שנייה|דקות|שעות|ימים|%|mA|mbar|bar|kW|°C|V\b`;
const NAMES: [RegExp, string][] = [[/(\d)\s?mA\b/g, '$1 מיליאמפר'], [/(\d)\s?mbar\b/g, '$1 מיליבר'], [/(\d)\s?bar\b/g, '$1 בר'], [/(\d)\s?kW\b/g, '$1 קילוואט'], [/(\d)\s?V\b/g, '$1 וולט'], [/°\s?C\b/g, ' מעלות צלזיוס']];

const SAY = {
  he: { to: 'עד', minus: 'מינוס', plus: 'פלוס', eq: 'שווה', lt: 'קטן מ־', gt: 'גדול מ־', sec: 'סעיף' },
  en: { to: 'to', minus: 'minus', plus: 'plus', eq: 'equals', lt: 'less than', gt: 'greater than', sec: 'section' },
};

export function toSpoken(text: string, lang: 'he' | 'en' = 'he'): string {
  const w = SAY[lang];
  let t = text.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
  // The Hebrew texts write a negative number with the sign after it ("40-...120", "1999-"), so it looks right on the screen.
  if (lang === 'he') t = t.replace(new RegExp(`(?<![\\w.,-])(${N})[-−](?=\\.{3}|…|[\\s,.;:)]|$)`, 'g'), `${w.minus} $1`);
  t = t.replace(/(^|[\s(]|\.{3}|…)[-−](?=\s?\d)/g, `$1${w.minus} `);
  // A range is said "עד": three dots between numbers or parameter names (SPL...SPH), or a hyphen between numbers that a unit follows.
  t = t.replace(new RegExp(`(\\w)\\s?(?:\\.{3}|…)\\s?(?=(?:${w.minus} )?\\w)`, 'g'), `$1 ${w.to} `);
  t = t.replace(new RegExp(`(?<![\\w.,-])(${N})\\s?[-–]\\s?(${N})(?=\\s?(?:${UNIT}))`, 'g'), `$1 ${w.to} $2`);
  // Codes and phone numbers digit by digit, so H009 is not said "H 9".
  t = t.replace(/(?<!\d[.,:/]|\d)0\d+(?![.,:/]?\d)/g, (m) => ` ${m.split('').join(' ')}`);
  if (lang === 'he') for (const [re, to] of NAMES) t = t.replace(re, to);
  return t
    .replace(/\[-\]/g, ' ')
    .replace(/\+\s?\/\s?[-−]|±/g, ` ${w.plus} ${w.minus} `).replace(/−/g, ` ${w.minus} `)
    .replace(/\+/g, ` ${w.plus} `).replace(/=/g, ` ${w.eq} `).replace(/</g, ` ${w.lt} `).replace(/>/g, ` ${w.gt} `)
    .replace(/§/g, ` ${w.sec} `).replace(/[·|–—]/g, ', ').replace(/[*▲▼✕←→"[\]]/g, ' ')
    .replace(/[^\S\n]+/g, ' ').replace(/ ([,.;:])/g, '$1').replace(/(^|\n)[\s,]+/g, '$1').trim();
}

/** Short parts, cut at a sentence end (the "1." of a list stays with its line): phones cut a long reading in the middle. */
export function chunks(text: string, lang: 'he' | 'en' = 'he', max = 180): string[] {
  const out: string[] = [];
  for (const s of toSpoken(text, lang).split(/\n+|(?<=[.!?])(?<!(?:^|\s)\d+\.)\s+/)) {
    let rest = s.trim();
    while (rest.length > max) {
      const head = rest.slice(0, max);
      const sign = Math.max(...[', ', '; ', ': '].map((x) => head.lastIndexOf(x))) + 1;
      const at = sign > 0 ? sign : head.lastIndexOf(' ') > 0 ? head.lastIndexOf(' ') : max;
      out.push(rest.slice(0, at).trim()); rest = rest.slice(at).trim();
    }
    if (/[\p{L}\p{N}]/u.test(rest)) out.push(rest);
  }
  return out;
}

export interface VoiceLike { lang: string; localService: boolean }
/** Phones write Hebrew as he-IL, he_IL or the old iw-IL. A voice stored on the device also works without internet. */
export function pickVoice<V extends VoiceLike>(voices: V[], lang: 'he' | 'en'): V | undefined {
  const re = lang === 'he' ? /^(he|iw)([-_]|$)/i : /^en([-_]|$)/i;
  const fit = voices.filter((v) => re.test(v.lang));
  return fit.find((v) => v.localService) ?? fit[0];
}

/** Where the reading stands after the screen changed: text may be added, but if anything already read is gone, it is another text (-1). */
export function placeAfterChange(read: string[], now: string[]): number {
  let i = -1;
  for (const t of read) { i = now.indexOf(t, i + 1); if (i < 0) return -1; }
  return i;
}
