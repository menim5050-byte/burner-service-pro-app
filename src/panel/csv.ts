// Reads the files that the boiler panel writes to a USB stick (S2 §3.6: "in CSV format").
// The book does not describe the inside of the files, so nothing about it is assumed: what cannot be
// read for certain (date order, units, meaning of a column) is reported as unknown.

/** The five SAVE DATA rows of the PANEL DATA BACK-UP page (S2 §3.6, page 13), in the order of the page. */
export const PANEL_KINDS = [
  { kind: 'events', en: 'Event/Alarm', he: 'אירועים והתראות' },
  { kind: 'steam_pressure', en: 'Steam Pressure Trend', he: 'מגמת לחץ קיטור' },
  { kind: 'burner_load', en: 'Burner Load Trend', he: 'מגמת עומס מבער' },
  { kind: 'conductivity', en: 'Boiler water conductivity trend', he: 'מגמת מוליכות מי הדוד' },
  { kind: 'level_pump', en: 'Boiler water level + Pump speed trend', he: 'מגמת מפלס מי הדוד ומהירות המשאבה' },
] as const;
export type PanelKind = (typeof PANEL_KINDS)[number]['kind'];

export const MAX_RAW_BYTES = 40 * 1024 * 1024;
export type FileProblem = 'empty' | 'too_big' | 'not_text';
export class PanelFileError extends Error {
  readonly problem: FileProblem;
  constructor(problem: FileProblem) { super(problem); this.problem = problem; }
}

/** UTF-16 without a mark: the zero bytes sit almost only on one side of each pair (1 = little endian, 0 = big endian). */
function wide(bytes: Uint8Array, zeroSide: 0 | 1): boolean {
  const n = Math.min(bytes.length, 2000) & ~1; let on = 0; let off = 0;
  for (let i = 0; i < n; i++) if (bytes[i] === 0) { if (i % 2 === zeroSide) on++; else off++; }
  return n >= 4 && on > n * 0.4 && off < n * 0.01;
}

/** Bytes → text. The encoding is not in the book: byte order mark first, then UTF-8, then the Western Windows page. */
export function decodeFile(bytes: Uint8Array): string {
  if (!bytes.length) throw new PanelFileError('empty');
  if (bytes.length > MAX_RAW_BYTES) throw new PanelFileError('too_big');
  let text: string;
  if (bytes[0] === 0xff && bytes[1] === 0xfe) text = new TextDecoder('utf-16le').decode(bytes);
  else if (bytes[0] === 0xfe && bytes[1] === 0xff) text = new TextDecoder('utf-16be').decode(bytes);
  else if (wide(bytes, 1)) text = new TextDecoder('utf-16le').decode(bytes);
  else if (wide(bytes, 0)) text = new TextDecoder('utf-16be').decode(bytes);
  else {
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { text = new TextDecoder('windows-1252').decode(bytes); }
  }
  // Old end-of-file marks and zero padding at the end are not part of the table.
  // eslint-disable-next-line no-control-regex
  text = text.replace(/[\u0000\u001a]+$/, '');
  // A zero, or many control characters, inside the text: a database, picture or archive was picked instead.
  // eslint-disable-next-line no-control-regex
  const odd = text.match(/[\u0000-\u0008\u000e-\u001f]/g)?.length ?? 0;
  if (text.includes('\u0000') || odd > text.length / 1000 + 1) throw new PanelFileError('not_text');
  if (!text.trim()) throw new PanelFileError('empty');
  return text;
}

/** Calls `row` for every non-empty line of the table without keeping the rows. Returns false when the quote marks do
 *  not pair up (a stray " would swallow lines): the caller then reads the file again with `quotes` off. */
export function eachRow(text: string, delimiter: string, row: (cells: string[]) => void, quotes = true): boolean {
  let cells: string[] = []; let cell = ''; let quoted = false; let closed = false; let start = true;
  const next = () => { cells.push(cell); cell = ''; start = true; closed = false; };
  const end = () => { next(); if (cells.some((c) => c.trim())) row(cells); cells = []; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else { quoted = false; closed = true; }
    } else if (quotes && c === '"' && start) { quoted = true; start = false; }
    else if (delimiter && c === delimiter) next();
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; end(); }
    else { if (closed && c !== ' ') return false; cell += c; start = false; }
  }
  if (quoted) return false;
  if (cell || cells.length) end();
  return true;
}

/** Tab or ";" before ",": a file with decimal commas also has "," on every line. '' = one column. */
export function detectDelimiter(text: string): string {
  const lines = text.slice(0, 20_000).split(/\r\n|\n|\r/).filter((l) => l.trim()).slice(0, 30).map((l) => l.replace(/"[^"]*"/g, ''));
  return ['\t', ';', ','].find((d) => lines.filter((l) => l.includes(d)).length >= Math.max(1, lines.length * 0.8)) ?? '';
}

const DATE = /^\s*(\d{4}|\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{1,2})(?=$|[\sT,])/;
const iso = (y: number, m: number, d: number): string | null => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return y >= 2000 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? t.toISOString().slice(0, 10) : null;
};

/** Dates of one column. Only a column where every line has a full date, after a short heading, gives a range:
 *  a line without a date starts the count again, so a date in the heading is never taken as data.
 *  The order day/month is accepted only when the file itself proves it (a number above 12). */
class DateColumn {
  private rows = 0; private hits = 0;
  private yearFirst = 0; private dayFirst = false; private monthFirst = false;
  private readonly seen = new Set<string>();
  add(value: string): void {
    this.rows++;
    const m = DATE.exec(value);
    const [, a, b, c] = (m ?? ['', '', '', '']) as [string, string, string, string];
    if (!m || (a.length === 4) === (c.length === 4)) {   // no date, or a two-digit year that does not say where the year is
      this.hits = 0; this.yearFirst = 0; this.dayFirst = false; this.monthFirst = false; this.seen.clear();
      return;
    }
    this.hits++;
    if (a.length === 4) this.yearFirst++;
    else { if (+a > 12) this.dayFirst = true; if (+b > 12) this.monthFirst = true; }
    this.seen.add(`${+a}-${+b}-${+c}`);
  }
  range(): { from: string; to: string } | null {
    const mixed = this.yearFirst > 0 && this.yearFirst < this.hits;
    const heading = this.rows - this.hits;
    if (!this.hits || heading > 10 || heading > this.rows / 2 || mixed || (!this.yearFirst && this.dayFirst === this.monthFirst)) return null;
    const days: string[] = [];
    for (const s of this.seen) {
      const [a, b, c] = s.split('-').map(Number) as [number, number, number];
      const day = this.yearFirst ? iso(a, b, c) : this.dayFirst ? iso(c, b, a) : iso(c, a, b);
      if (!day) return null;
      days.push(day);
    }
    days.sort();
    return { from: days[0]!, to: days[days.length - 1]! };
  }
}

export interface PanelFileInfo {
  delimiter: string;
  /** Non-empty lines, a heading line included (the book does not say if there is one). */
  rows: number;
  columns: number;
  /** First lines, as written in the file. */
  sample: string[][];
  /** Null when there is no date column, or when day and month cannot be told apart. */
  dates: { from: string; to: string } | null;
}

export function inspectPanelFile(text: string, sampleRows = 8): PanelFileInfo {
  const delimiter = detectDelimiter(text);
  const read = (quotes: boolean): PanelFileInfo | null => {
    const dateCols = Array.from({ length: 4 }, () => new DateColumn());
    const sample: string[][] = [];
    let rows = 0; let columns = 0;
    const ok = eachRow(text, delimiter, (r) => {
      rows++; columns = Math.max(columns, r.length);
      if (sample.length < sampleRows) sample.push(r);
      dateCols.forEach((d, i) => d.add(r[i] ?? ''));
    }, quotes);
    if (!ok) return null;
    return { delimiter, rows, columns, sample, dates: dateCols.map((d) => d.range()).find((x) => x) ?? null };
  };
  return read(true) ?? read(false)!;
}
