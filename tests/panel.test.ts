import { describe, expect, it } from 'vitest';
import { decodeFile, detectDelimiter, eachRow, inspectPanelFile, PanelFileError } from '../src/panel/csv';
import { pack, sha256Hex, unpack } from '../src/panel/pack';

// Made-up files: no real panel export exists yet. They check the reader, not the panel's format.
const enc = (s: string) => new TextEncoder().encode(s);
const utf16le = (s: string) => { const b = new Uint8Array(2 + s.length * 2); b[0] = 0xff; b[1] = 0xfe; for (let i = 0; i < s.length; i++) { b[2 + i * 2] = s.charCodeAt(i) & 255; b[3 + i * 2] = s.charCodeAt(i) >> 8; } return b; };
const rowsOf = (t: string, d: string) => { const out: string[][] = []; eachRow(t, d, (r) => { out.push(r); }); return out; };
const problem = (b: Uint8Array) => { try { decodeFile(b); return null; } catch (e) { return e instanceof PanelFileError ? e.problem : 'other'; } };

describe('panel USB files: decoding', () => {
  it('reads UTF-8 (with and without mark), UTF-16 and Western Windows text', () => {
    expect(decodeFile(enc('\ufeffa,b'))).toBe('a,b');
    expect(decodeFile(enc('°C,ב'))).toBe('°C,ב');
    expect(decodeFile(utf16le('a;b\r\n1;2'))).toBe('a;b\r\n1;2');
    expect(decodeFile(new Uint8Array([0x31, 0xb0, 0x43]))).toBe('1°C');
  });
  it('reads UTF-16 without a mark, and ignores an old end-of-file mark or zero padding', () => {
    expect(decodeFile(utf16le('Date;V\r\n1;2').slice(2))).toBe('Date;V\r\n1;2');
    expect(decodeFile(enc('a,b\n1,2\u001a'))).toBe('a,b\n1,2');
    expect(decodeFile(enc('a,b\u0000\u0000'))).toBe('a,b');
  });
  it('refuses an empty file and a file that is not text', () => {
    expect(problem(new Uint8Array())).toBe('empty');
    expect(problem(enc(' \n\n'))).toBe('empty');
    expect(problem(enc('SQLite format 3\u0000\u0001'))).toBe('not_text');
  });
});

describe('panel USB files: table', () => {
  it('quoted fields, doubled quotes, line breaks inside a field, blank lines', () => {
    expect(rowsOf('a,"b, c","d ""e"""\r\n\r\n1,"x\ny",3', ',')).toEqual([['a', 'b, c', 'd "e"'], ['1', 'x\ny', '3']]);
  });
  it('a quote mark that is never closed, or closes lines later, does not swallow rows', () => {
    expect(inspectPanelFile('d,v\n01/09/2026,"5 bar\n15/09/2026,6\n16/09/2026,7')).toMatchObject({ rows: 4, dates: { from: '2026-09-01', to: '2026-09-16' } });
    expect(inspectPanelFile('d,v\n01/09/2026,"5 bar\n15/09/2026,"6 bar\n16/09/2026,7')).toMatchObject({ rows: 4, dates: { from: '2026-09-01', to: '2026-09-16' } });
  });
  it('decimal commas do not become columns', () => {
    const t = 'Date;Time;P\n14/03/2026;10:00;5,3\n14/03/2026;10:01;5,4';
    expect(detectDelimiter(t)).toBe(';');
    expect(inspectPanelFile(t)).toMatchObject({ rows: 3, columns: 3, dates: { from: '2026-03-14', to: '2026-03-14' } });
    expect(inspectPanelFile(t).sample[1]).toEqual(['14/03/2026', '10:00', '5,3']);
  });
  it('one column stays one column', () => { expect(inspectPanelFile('a\nb')).toMatchObject({ delimiter: '', rows: 2, columns: 1, dates: null }); });
});

describe('panel USB files: dates are never guessed', () => {
  const file = (...d: string[]) => inspectPanelFile(['Date,V', ...d.map((x) => `${x},1`)].join('\n')).dates;
  it('year first', () => expect(file('2026-09-30 10:00', '2026-10-02 10:00')).toEqual({ from: '2026-09-30', to: '2026-10-02' }));
  it('day first, proven by a number above 12', () => expect(file('02/10/2026', '30/09/2026')).toEqual({ from: '2026-09-30', to: '2026-10-02' }));
  it('month first, proven by a number above 12', () => expect(file('09/30/2026', '10/02/2026')).toEqual({ from: '2026-09-30', to: '2026-10-02' }));
  it('unknown when day and month cannot be told apart, contradict, are short or impossible', () => {
    expect(file('03/04/2026', '05/04/2026')).toBeNull();
    expect(file('13/04/2026', '04/13/2026')).toBeNull();
    expect(file('13/04/26')).toBeNull();
    expect(file('31/02/2026')).toBeNull();
  });
  it('unknown when some lines have no full date', () => {
    expect(file('30/09/2026', '01/10/26', '02/10/26')).toBeNull();
    expect(inspectPanelFile('a,1\nb,1\nc,1\nd,1\ne,1\n30/09/2026,1').dates).toBeNull();
    expect(inspectPanelFile('d,1\n30/09/2026,1\nend,1').dates).toBeNull();
  });
  it('a print date in the heading is not part of the range', () => {
    const t = ['24/12/2026,report', 'Date,V', ...Array.from({ length: 20 }, (_, i) => `${String(i + 1).padStart(2, '0')}/09/2026,1`)].join('\n');
    expect(inspectPanelFile(t).dates).toEqual({ from: '2026-09-01', to: '2026-09-20' });
  });
  it('a stray date in a text column is not a date column', () => {
    const t = ['h,x', ...Array.from({ length: 50 }, (_, i) => `${i === 7 ? '2026-01-01' : 'abc'},1`)].join('\n');
    expect(inspectPanelFile(t).dates).toBeNull();
  });
});

describe('panel USB files: storage', () => {
  it('the stored copy gives back exactly the same bytes', async () => {
    const raw = Uint8Array.from({ length: 200_000 }, (_, i) => (i * 7919) % 256);
    const back = await unpack(await pack(raw));
    expect(await sha256Hex(back)).toBe(await sha256Hex(raw));
    expect(await sha256Hex(enc('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});
