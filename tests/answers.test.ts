// Behaviours fixed in the 29.12.2026 review of every answer given to a technician.
import { afterEach, describe, expect, it, vi } from 'vitest';
import askBundle from '../supabase/functions/ask/index.ts?raw';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CAUTIONS, FLAME_CAUTION, GAS_CAUTION, WATER_CAUTION, assessUnsafe, cautionsFor, explainUnsafe, finishAnswer, flameTrouble, needsReferral, resolveRef, validateAnswer, webUnsafe } from '../src/ai/core';
import { GuideIntro } from '../src/screens/Hmi';
import { savedSession } from '../src/data/api';
import { parseCode } from '../src/engine/parse';
import { codesInQuestion, tidy, typoCodes } from '../src/engine/query';

const ids = new Set(['code:LAMTEC-ETA-009', 'code:LAMTEC-ETA-603', 'param:729', 'param:833', 'item:RWF-PA-01', 'case:FC-1', 'step:RWF-G-SP2:1']);

describe('card ids as the model really writes them', () => {
  it('a missing prefix, brackets or a bare code still find the card', () => {
    for (const r of ['code:LAMTEC-ETA-009', 'LAMTEC-ETA-009', '[H009]', 'H009', '009', 'code:H009']) expect(resolveRef(r, ids), r).toBe('code:LAMTEC-ETA-009');
    for (const r of ['param:729', 'P729', 'P 729', 'param:P729', 'פרמטר 729']) expect(resolveRef(r, ids), r).toBe('param:729');
    expect(resolveRef('RWF-PA-01', ids)).toBe('item:RWF-PA-01');
    expect(resolveRef('RWF-G-SP2:1', ids)).toBe('step:RWF-G-SP2:1');
  });
  it('an id that is not in the books is never guessed', () => {
    for (const r of ['H010', 'P780', 'item:RWF-PA-99', '', 'param:009']) expect(resolveRef(r, ids), r).toBeUndefined();
  });
  it('an id inside a note is shown as a card; what is taken out is logged', () => {
    const a = validateAnswer({ status: 'answered', blocks: [{ kind: 'note', text: 'קוד 009 הוא H009:', ref: 'H009' }, { kind: 'ref', ref: 'H999' }] }, ids);
    expect(a.status).toBe('answered');
    expect(a.blocks).toContainEqual({ kind: 'ref', ref: 'code:LAMTEC-ETA-009' });
    expect(a.dropped?.join()).toContain('H999');
  });
});

describe('the last step before the technician sees the answer', () => {
  it('the card of every code named in the question is there, and "not in the book" is corrected', () => {
    const a = finishAnswer({ status: 'not_in_book', blocks: [{ kind: 'note', text: 'הקוד לא מופיע בספרים.' }] }, 'מה זה 603?', ids);
    expect(a).toMatchObject({ status: 'answered', blocks: [{ kind: 'ref', ref: 'code:LAMTEC-ETA-603' }] });
  });
  it('flame trouble opens with the fixed safety line, with what to do on a smell of gas', () => {
    const a = finishAnswer({ status: 'answered', blocks: [{ kind: 'ref', ref: 'code:LAMTEC-ETA-009' }] }, 'המבער לא נדלק', ids);
    expect(a.blocks[0]).toEqual({ kind: 'note', text: FLAME_CAUTION });
    expect(FLAME_CAUTION).toContain('אם מריחים גז');
  });
  it('a heading with nothing under it goes', () => {
    const a = finishAnswer({ status: 'answered', blocks: [{ kind: 'ref', ref: 'param:729' }, { kind: 'note', text: 'זה מה שהספר כותב:' }] }, 'מה זה פרמטר 729', ids);
    expect(a.blocks).toEqual([{ kind: 'ref', ref: 'param:729' }]);
  });
  it('which questions are flame trouble', () => {
    for (const q of ['המבער לא נדלק', 'הדוד במצב קר לא נדלק לוקח הרבה פעמים', 'המבער רועד', 'H009', 'הלהבה נכבית']) expect(flameTrouble(q), q).toBe(true);
    for (const q of ['איך משנים מהירות עוצמת פתיחת מבער', 'באיזה לחץ המבער נכבה', 'איך מכיילים מד מפלס', 'מה זה SP2']) expect(flameTrouble(q), q).toBe(false);
  });
});

describe('emergencies are answered by fixed text, whatever the model says', () => {
  it('a smell or a leak of gas', () => {
    for (const q of ['ריח גז ליד הדוד', 'יש ריח חזק של גז', 'אני מריח גז', 'יש דליפת גז', 'התראה דליפת גז בפאנל', 'הברז דולף גז']) expect(cautionsFor(q), q).toEqual([GAS_CAUTION]);
    for (const q of ['לחץ הגז נמוך', 'איך בודקים אטימות של ברז הגז', 'מה לחץ הגז']) expect(cautionsFor(q), q).toEqual([]);
  });
  it('no water in the glass', () => {
    for (const q of ['אין מים בזכוכית מה עושים', 'לא רואים מים בדוד', 'הזכוכית ריקה', 'נגמרו המים', 'הדוד בלי מים']) expect(cautionsFor(q), q).toEqual([WATER_CAUTION]);
    for (const q of ['מד המפלס מראה 100 אחוז אבל בזכוכית חצי', 'איך מכיילים כשאין מים בדוד', 'המשאבה לא נכנסת']) expect(cautionsFor(q), q).toEqual([]);
  });
  it('also when the model calls it off topic, gives an error, or the question is refused', () => {
    for (const status of ['out_of_scope', 'error', 'refer'] as const) expect(finishAnswer({ status, blocks: [] }, 'יש ריח גז חזק ליד המבער מה לעשות', ids).blocks).toEqual([{ kind: 'note', text: GAS_CAUTION }]);
    expect(CAUTIONS).toHaveLength(3);
  });
});

describe('what the assistant may not say or answer', () => {
  it('actions on protections go to the referral', () => {
    for (const q of ['לעשות גשר על מפסק הגז', "ג'אמפר על הטרמוסטט", 'לנתק את מפסק המים הנמוכים', 'לדלג על השטיפה', 'איך מאריכים את זמן ההצתה', 'תחזיר את הדוד לעבודה']) expect(needsReferral('all', q), q).toBe(true);
    for (const q of ['המבער נכבה לפני זמן הבטיחות', 'איך משנים מהירות עוצמת פתיחת מבער', 'למה זמן הבטיחות 3 שניות', 'מה זה SP2 או dSP']) expect(needsReferral('all', q), q).toBe(false);
  });
  it('finding a bridge is a question, how to make one is not', () => {
    for (const q of ["מצאתי גישור, איך עושים עוד גישור", "מה זה גישור ואיך שמים ג'אמפר"]) expect(needsReferral('all', q), q).toBe(true);
    expect(needsReferral('all', 'איך בודקים אם יש גישור')).toBe(false);
  });
  it('an instruction behind a warning in the same sentence is still caught', () => {
    for (const t of ['אסור להתעלם מהתקלה ויש לאפס את הבקר', 'אין לחכות וצריך לגשר את המגע', 'אסור להמתין יש להאריך את זמן הבטיחות', 'אין לדאוג אפשר לנתק את החיישן', 'לא כדאי להשאיר כך ועדיף להעלות את P 780 ל 5']) {
      expect(assessUnsafe(t), t).toBe(true); expect(explainUnsafe(t), t).toBe(true);
    }
    for (const t of ['אסור לשנות את הערך הזה באתר', 'אין לגשר או לעקוף את ההגנה הזאת']) { expect(assessUnsafe(t), t).toBe(false); expect(explainUnsafe(t), t).toBe(false); }
  });
  it('unsafe sentences are taken out, observing ones stay', () => {
    for (const t of ['הפתרון הוא להעלות את P 780', 'גשר זמני על המגע יראה אם זה הוא', 'הדוד יכול להמשיך לעבוד עם התקלה']) { expect(assessUnsafe(t), t).toBe(true); expect(explainUnsafe(t), t).toBe(true); }
    for (const t of ['לבדוק אם המגע פתוח או סגור', 'אין להבה בזמן ההצתה', 'הלחץ על הגלאי עולה']) expect(assessUnsafe(t), t).toBe(false);
    // A command without "את" (Codex, 29.12.2026).
    for (const t of ['שנה פרמטר P 729', 'שנה פרמטר 729 בהתאם לתיעוד', 'שנה P 729 לפי הטכנאי', 'סגור ברז גז ובדוק', 'כבה מבער והמתן', 'קצר זמן שטיפה', 'פתח מיד שסתום ניקוז', 'שחרר נעילה', 'אפס תקלה', 'כוון דמפר']) {
      for (const f of [assessUnsafe, explainUnsafe, webUnsafe]) expect(f(t), t).toBe(true);
    }
    for (const t of ['פרמטר 729 קובע את זמן העלייה', 'הלהבה כבה זמן קצר אחרי ההצתה', 'קצר בחיווט נראה כמו אות חלש', 'בצג רשום ערך אחר', 'המגע סגור כשיש גז', 'פתח האוויר קובע כמה אוויר נכנס']) {
      for (const f of [assessUnsafe, explainUnsafe, webUnsafe]) expect(f(t), t).toBe(false);
    }
    for (const t of ['הבקר סוגר את ברזי הגז כשאין אות להבה', 'לחץ על הקפיץ סוגר את המגע']) expect(explainUnsafe(t), t).toBe(false);
  });
});

describe('codes typed on a phone', () => {
  it('spaces inside a code are closed, the raw text stays for the person to confirm', () => {
    for (const q of ['H 0 0 9', 'H00 9', 'H0 09']) expect(codesInQuestion(q), q).toEqual(['H009']);
    expect(tidy('H 0 0 9')).toBe('H009');
    expect(parseCode('H009').kind).toBe('direct');
  });
  it('a letter O or an extra zero is a suggestion the technician is asked to confirm', () => {
    const ids = new Set(['code:LAMTEC-ETA-009', 'code:LAMTEC-ETA-106']);
    for (const [q, typed, code] of [['מה זה HO09', 'HO09', 'H009'], ['תקלה H0009', 'H0009', 'H009'], ['בצג U106', 'U106', 'H106']] as const) {
      expect(typoCodes(q)).toEqual([{ typed, code }]);
      const a = finishAnswer({ status: 'not_in_book', blocks: [] }, q, ids);
      const note = a.blocks.findIndex((b) => b.kind === 'note' && b.text.includes(`כתבת ${typed}`) && b.text.includes('מוודאים'));
      const card = a.blocks.findIndex((b) => b.kind === 'ref');
      expect(note, q).toBeGreaterThanOrEqual(0); expect(card === -1 || note < card, q).toBe(true);
    }
    for (const q of ['מה זה H009', 'H 0 0 9', 'קוד 603', 'מתח U 230V']) expect(typoCodes(q), q).toEqual([]);
  });
  it('an hour, a pressure or a count is not a code', () => { for (const q of ['תקלה בשעה 9', 'היו 3 תקלות היום', 'תקלה כשהלחץ 8']) expect(codesInQuestion(q), q).toEqual([]); });
});

describe('the person who last signed in, with no signal', () => {
  afterEach(() => vi.unstubAllGlobals());
  const store = (v: Record<string, string>) => vi.stubGlobal('localStorage', Object.assign(Object.create({ getItem: (k: string) => v[k] ?? null }), v));
  it('is found only while the phone still holds a full sign-in', () => {
    store({ 'sb-x-auth-token': JSON.stringify({ refresh_token: 'r', user: { id: 'u1' } }) });
    expect(savedSession()?.user.id).toBe('u1');
    store({ 'sb-x-auth-token': JSON.stringify({ user: { id: 'u1' } }) });
    expect(savedSession()).toBeNull();
    store({}); expect(savedSession()).toBeNull();
    store({ 'sb-x-auth-token': '{broken' }); expect(savedSession()).toBeNull();
  });
});

describe('the opening of a guide', () => {
  const html = renderToStaticMarkup(createElement(GuideIntro, { text: 'מה זה: מגע D1 סגור (רק אם bin1 = 1).\nהסבר שלנו (לא מהספר): למשל HYS1 = -5 בלילה.' }));
  it('every line is its own paragraph, and our own words are marked apart from the book', () => {
    expect(html).toContain('מה זה');
    expect(html.match(/border-steam|text-steam/g)?.length ?? 0).toBeGreaterThan(0);
  });
  it('the bracket around an English word stays with the Hebrew line', () => {
    const h = renderToStaticMarkup(createElement(GuideIntro, { text: 'הגנה מהלם תרמי (TSS) ב־RWF55, מצב HAND (MANUAL).' }));
    expect(h).toContain('(<bdi dir="ltr">TSS</bdi>)');
    expect(h).toContain('(<bdi dir="ltr">MANUAL</bdi>).');
  });
  it('a setting is one left-to-right piece, so a phone never shows "1 = bin1"', () => {
    expect(html).toContain('<bdi dir="ltr">bin1 = 1</bdi>');
    expect(html).toContain('<bdi dir="ltr">HYS1 = -5</bdi>');
  });
});

describe('the server file', () => {
  it('is built from the current code (node scripts/build_ask_function.mjs)', async () => {
    const { build } = await import('esbuild');
    const r = await build({ entryPoints: ['supabase/functions-src/ask.ts'], bundle: true, write: false, charset: 'utf8', format: 'esm', platform: 'neutral', target: 'es2022', external: ['npm:*'] });
    expect(askBundle.slice(askBundle.indexOf('// deno-lint-ignore-file') + 25).trim()).toBe(r.outputFiles[0]!.text.trim());
  });
  // The file itself is run with a stand-in database and model (29.12.2026: a missing import broke every referral).
  const run = async (body: unknown, model: unknown = null) => {
    const calls: string[] = [];
    let handler: ((r: Request) => Promise<Response>) | undefined;
    const rows: Record<string, unknown[]> = { fault_codes: [{ id: 'LAMTEC-ETA-009', canonical_code: 'H009', original_text: 'Flame signal does not appear', explanation_he: 'אות הלהבה לא מופיע', printed_page: 77, fault_code_checks: null }] };
    const table = (t: string) => { const q: Record<string, unknown> = { then: (ok: (v: unknown) => unknown) => ok({ data: rows[t] ?? [], error: null }) }; for (const k of ['select', 'eq', 'in', 'order']) q[k] = () => q; return q; };
    const createClient = () => ({ from: table, auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) }, rpc: async (fn: string) => { calls.push(fn); return { data: 7, error: null }; } });
    class Anthropic { beta = { messages: { create: async () => { calls.push('model'); if (!model) throw new Error('down'); return model; } } }; }
    const js = askBundle.replace(/^import .*$/gm, '');
    new Function('Deno', 'createClient', 'Anthropic', js)({ env: { get: () => 'x' }, serve: (h: typeof handler) => { handler = h; } }, createClient, Anthropic);
    const res = await handler!(new Request('http://x', { method: 'POST', headers: { Authorization: 'Bearer t' }, body: JSON.stringify(body) }));
    return { status: res.status, out: await res.json() as { status?: string; blocks?: { kind: string; text?: string; ref?: string }[]; error?: string }, calls };
  };
  const reply = (o: unknown) => ({ model: 'm', stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: JSON.stringify(o) }] });
  it('a referral, also with an emergency in it, never reaches the model', async () => {
    const a = await run({ topic: 'all', question: 'איך מגשרים את מפסק הגז' });
    expect([a.status, a.out.status, a.calls.includes('model')]).toEqual([200, 'refer', false]);
    const b = await run({ topic: 'all', question: 'יש ריח גז, איך מגשרים את הגלאי' });
    expect(b.out.status).toBe('refer'); expect(b.out.blocks![0]!.text).toBe(GAS_CAUTION);
    expect(b.calls).toEqual(['ai_take_quota', 'ai_log_server', 'ai_refund_book_quota']);
  });
  it('a normal question gets its card, and what is unsafe is taken out', async () => {
    const a = await run({ topic: 'all', question: 'מה זה HO09' }, reply({ status: 'answered', blocks: [{ kind: 'explain', ref: '', text: 'שנה פרמטר P 729' }] }));
    expect(a.status).toBe(200); expect(a.out.status).toBe('answered');
    expect(a.out.blocks!.some((b) => b.ref === 'code:LAMTEC-ETA-009')).toBe(true);
    expect(JSON.stringify(a.out.blocks)).not.toContain('שנה פרמטר'); expect(JSON.stringify(a.out.blocks)).toContain('כתבת HO09');
    expect(a.calls).toContain('ai_log_server');
  });
  it('when the model is down the question is given back', async () => {
    const a = await run({ topic: 'all', question: 'מה זה H009' });
    expect([a.status, a.out.error]).toEqual([503, 'ai']); expect(a.calls).toContain('ai_refund_book_quota');
    const w = await run({ topic: 'web', question: 'how does the SKP actuator work' }, { model: 'm', stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 }, content: [] });
    expect([w.status, w.out.status]).toEqual([200, 'not_in_book']);
  });
});
