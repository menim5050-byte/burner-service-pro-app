// AI assistant pilot (Meni, 8.12.2026). Pure logic shared by the server function (supabase/functions/ask) and the tests.
// Rule that keeps the book-sync gate: the model never writes professional text. It only points at items that are
// already published and verified (guide steps, book items, fault codes) and may add short connecting notes, which the
// app shows apart and labels "הסבר עוזר, לא מהספר". The app renders every pointed item from its own verified copy.
import { findForbidden, isActionRequest } from '../engine/phrases';

export type AskTopic = 'mmt' | 'lamtec';
export const ASK_TOPICS: AskTopic[] = ['mmt', 'lamtec'];
export type AskStatus = 'answered' | 'not_in_book' | 'out_of_scope' | 'refer' | 'error';
export type AskBlock = { kind: 'ref'; ref: string } | { kind: 'note'; text: string };
export interface AskAnswer { status: AskStatus; blocks: AskBlock[]; left?: number }

export const QUESTION_MAX = 500;
export const MODEL = 'claude-opus-5-5';

/** Same referral text as the fault engine (decide.ts MSG.refer). */
export const REFER_TEXT = 'פעולה בציוד נעשית רק על ידי איש שירות מוסמך, לפי נוהל האתר. אפשר לתעד את השאלה.';

// ── Rows as read from the DB (with the user's own sign-in, so RLS decides what may be used) ──────────────────
export interface MmtEntryRow { id: string; kind: string; title_he: string; body_he: string; effect_he: string | null; printed_page: number }
export interface MmtGuideRow { id: string; title_he: string; intro_he: string; warning_he: string; steps: { he: string; page: number }[]; printed_page: number }
export interface CodeRow {
  id: string; canonical_code: string; original_text: string; explanation_he: string; printed_page: number;
  fault_code_checks?: { text_he: string } | null;
}

/** Referable ids: "step:<guide>:<n>" (n from 1), "item:<id>", "code:<id>". */
export const stepRef = (guide: string, n: number) => `step:${guide}:${n}`;

export interface Catalog { text: string; ids: Set<string> }

const oneLine = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

export function mmtCatalog(guides: MmtGuideRow[], entries: MmtEntryRow[], gaps: string[]): Catalog {
  const ids = new Set<string>();
  const out: string[] = ['ספר: M.M.T. 452 (בדיקת מפלס קיבולית), חוברת הכיול, עמודים 4-5.', ''];
  for (const g of guides) {
    out.push(`מדריך: ${oneLine(g.title_he)} (עמ' ${g.printed_page})`);
    if (g.intro_he) out.push(`  פתיחה: ${oneLine(g.intro_he)}`);
    if (g.warning_he) out.push(`  אזהרה: ${oneLine(g.warning_he)}`);
    g.steps.forEach((s, k) => { const id = stepRef(g.id, k + 1); ids.add(id); out.push(`[${id}] (עמ' ${s.page}) ${oneLine(s.he)}`); });
    out.push('');
  }
  out.push('פריטים:');
  for (const e of entries) {
    const id = `item:${e.id}`; ids.add(id);
    out.push(`[${id}] (עמ' ${e.printed_page}) ${oneLine(e.title_he)}: ${oneLine(e.body_he)}${e.effect_he ? ` | מה עושים: ${oneLine(e.effect_he)}` : ''}`);
  }
  if (gaps.length) { out.push('', 'מה שחסר בספר (אי אפשר להפנות לזה):'); gaps.forEach((g) => out.push(`- ${oneLine(g)}`)); }
  return { text: out.join('\n'), ids };
}

/** Codes written in the question ("H009", "009", "9") as canonical codes ("H009"). */
export function codesInQuestion(q: string): string[] {
  const found = new Set<string>();
  for (const m of q.matchAll(/(?<![\p{L}\d])[Hh]?(\d{1,3})(?!\d)/gu)) found.add(`H${m[1]!.padStart(3, '0')}`);
  return [...found];
}

/** Hebrew word stems for a rough keyword match (one leading prefix letter removed). */
function stems(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}]{3,}/gu) ?? []).map((w) => (/^[והבלמשכ][א-ת]{3,}$/.test(w) ? w.slice(1) : w));
}

/** All codes in one compact line each (id, code, book text); full Hebrew text and book checks only for likely codes. */
export function lamtecCatalog(rows: CodeRow[], question: string, maxDetailed = 6): Catalog {
  const ids = new Set<string>();
  const asked = new Set(codesInQuestion(question));
  const qs = new Set(stems(question));
  const score = (r: CodeRow) => {
    if (asked.has(r.canonical_code)) return 1000;
    const words = stems(`${r.explanation_he} ${r.fault_code_checks?.text_he ?? ''} ${r.original_text}`);
    return words.filter((w) => qs.has(w)).length;
  };
  const detailed = new Set([...rows].map((r) => ({ r, s: score(r) })).filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s).slice(0, maxDetailed).map((x) => x.r.id));
  const out: string[] = ['ספר: LAMTEC ETAMATIC OEM, פרק 10.4 קודי תקלה. כל שורה: מזהה, הקוד בצג, הטקסט באנגלית מהספר, עמוד.', ''];
  for (const r of rows) {
    const id = `code:${r.id}`; ids.add(id);
    out.push(`[${id}] ${r.canonical_code} | ${oneLine(r.original_text)} | עמ' ${r.printed_page}`);
    if (detailed.has(r.id)) {
      out.push(`  בעברית: ${oneLine(r.explanation_he)}`);
      if (r.fault_code_checks?.text_he) out.push(`  מה הספר אומר לבדוק: ${oneLine(r.fault_code_checks.text_he).slice(0, 900)}`);
    }
  }
  return { text: out.join('\n'), ids };
}

/** Calibration words are the book procedure itself in the MMT topic, not an action on the boiler. */
const MMT_ALLOWED = /(?<![\p{L}])(?:לכוון|להפעיל|להדליק)(?![\p{L}])/gu;
/** True when the question asks for an action the app never advises (reset, bypass, safety time, return to service ...). */
export function needsReferral(topic: AskTopic, question: string): boolean {
  return isActionRequest(topic === 'mmt' ? question.replace(MMT_ALLOWED, ' ') : question);
}

export function systemPrompt(topic: AskTopic): string {
  const what = topic === 'mmt'
    ? 'the calibration booklet of the M.M.T. 452 capacitive water-level probe of the boiler'
    : 'the fault codes chapter (10.4) of the LAMTEC ETAMATIC OEM burner controller manual';
  return [
    `You help field technicians of a steam boiler in Israel. You answer questions about ${what}.`,
    'You answer ONLY by choosing entries from the CATALOG. Every catalog entry was translated from the manufacturer book and checked. You never write technical content yourself.',
    'Output JSON. "blocks" is the answer in reading order:',
    '- {"kind":"ref","ref":"<id>","text":""} points at one catalog entry; <id> is copied exactly from inside the square brackets.',
    '- {"kind":"note","ref":"","text":"<Hebrew>"} is a short connecting sentence in Hebrew (at most 25 words) that only orients the reader, for example "קודם מעירים את הבדיקה, ואז קולטים ריק:".',
    'Notes must never contain a technical fact, number, value, time, setting, cause or instruction that is not written in an entry you reference. When in doubt, leave the note out.',
    'For a procedure, reference every step of it in order. For a fault code, reference the code entry. Reference only what answers the question.',
    'Never suggest resetting, bridging, bypassing, changing safety times or any parameter, or returning the boiler to service.',
    'status "answered": the catalog answers the question. status "not_in_book": the catalog does not answer it (including what is listed as missing in the book); then add one note saying it is not in the book and is done only by an authorized person according to the site procedure, and reference related entries only if they truly help. status "out_of_scope": the question is not about this equipment; one short Hebrew note.',
    'The technician may write with spelling mistakes, slang or English words. Answer in Hebrew.',
  ].join('\n');
}

/** JSON schema for structured output (every field required, no extra fields). */
export const ANSWER_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['status', 'blocks'],
  properties: {
    status: { type: 'string', enum: ['answered', 'not_in_book', 'out_of_scope'] },
    blocks: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['kind', 'ref', 'text'],
        properties: { kind: { type: 'string', enum: ['ref', 'note'] }, ref: { type: 'string' }, text: { type: 'string' } },
      },
    },
  },
} as const;

const NOTE_MAX = 300;
/** Keeps only what may be shown: known ids (once each), short notes without forbidden phrases. */
export function validateAnswer(raw: unknown, ids: Set<string>): AskAnswer {
  const r = (raw ?? {}) as { status?: unknown; blocks?: unknown };
  let status: AskStatus = r.status === 'answered' || r.status === 'not_in_book' || r.status === 'out_of_scope' ? r.status : 'error';
  if (status === 'error') return { status, blocks: [] };
  const seen = new Set<string>();
  const blocks: AskBlock[] = [];
  let notes = 0;
  for (const b of Array.isArray(r.blocks) ? r.blocks.slice(0, 60) : []) {
    const x = b as { kind?: unknown; ref?: unknown; text?: unknown };
    if (x.kind === 'ref' && typeof x.ref === 'string' && ids.has(x.ref) && !seen.has(x.ref)) {
      seen.add(x.ref); blocks.push({ kind: 'ref', ref: x.ref });
    } else if (x.kind === 'note' && typeof x.text === 'string') {
      const t = x.text.replace(/\s+/g, ' ').trim();
      if (t && t.length <= NOTE_MAX && findForbidden(t).length === 0 && notes < 8) { notes++; blocks.push({ kind: 'note', text: t }); }
    }
  }
  if (status === 'answered' && !blocks.some((b) => b.kind === 'ref')) status = 'not_in_book';
  return { status, blocks };
}
