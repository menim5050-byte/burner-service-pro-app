// AI assistant pilot (Meni, 8.12.2026). Pure logic shared by the server function (supabase/functions/ask) and the tests.
// Rule that keeps the book-sync gate: the model never writes professional text. It only points at items that are
// already published and verified (guide steps, book items, fault codes) and may add short connecting notes, which the
// app shows apart and labels "הסבר עוזר, לא מהספר". The app renders every pointed item from its own verified copy.
import { findForbidden, isActionRequest } from '../engine/phrases';

/** 'all' = one entry point (Meni, 8.12.2026): the assistant looks in all four books itself. */
export type AskTopic = 'all' | 'mmt' | 'lamtec' | 'hmi' | 'rwf';
export const ASK_TOPICS: AskTopic[] = ['all', 'mmt', 'lamtec', 'hmi', 'rwf'];
type BookTopic = 'mmt' | 'hmi' | 'rwf';
/** Book of each book topic (rows in hmi_guides / hmi_entries). */
export const TOPIC_DOC: Record<BookTopic, 'S2' | 'S4' | 'S5'> = { mmt: 'S5', hmi: 'S2', rwf: 'S4' };
const BOOK_HEADER: Record<BookTopic, string> = {
  mmt: 'ספר: M.M.T. 452 (בדיקת מפלס קיבולית), חוברת הכיול, עמודים 4-5.',
  hmi: 'ספר: UNICAL DE 3 8000, הוראות הפעלה של לוח הדוד (HMI, Weintek MT8090XE + PLC), 00340127.',
  rwf: 'ספר: Siemens RWF55, בקר העומס של המבער (בדוד: RWF55.50A9CB, בלי Profibus), CC1U7867en.',
};
export type AskStatus = 'answered' | 'not_in_book' | 'out_of_scope' | 'refer' | 'error';
export type AskBlock = { kind: 'ref'; ref: string } | { kind: 'note'; text: string };
export interface AskAnswer { status: AskStatus; blocks: AskBlock[]; left?: number }

export const QUESTION_MAX = 500;
export const MODEL = 'claude-opus-5-5';

/** Same referral text as the fault engine (decide.ts MSG.refer). */
export const REFER_TEXT = 'פעולה בציוד נעשית רק על ידי איש שירות מוסמך, לפי נוהל האתר. אפשר לתעד את השאלה.';

// ── Rows as read from the DB (with the user's own sign-in, so RLS decides what may be used) ──────────────────
export interface BookEntryRow { id: string; kind: string; title_he: string; body_he: string; effect_he: string | null; printed_page: number }
export interface BookGuideRow { id: string; title_he: string; intro_he: string; warning_he: string; steps: { he: string; page: number }[]; printed_page: number }
export interface CodeRow {
  id: string; canonical_code: string; original_text: string; explanation_he: string; printed_page: number;
  fault_code_checks?: { text_he: string } | null;
}

/** Referable ids: "step:<guide>:<n>" (n from 1), "item:<id>", "code:<id>". */
export const stepRef = (guide: string, n: number) => `step:${guide}:${n}`;

/** text = stable part (cached); detail = part that depends on the question (sent with the question). */
export interface Catalog { text: string; ids: Set<string>; detail?: string }

const oneLine = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();

/** One book module (MMT 452, boiler panel HMI, RWF55): every guide step and item with its id. */
export function bookCatalog(topic: BookTopic, guides: BookGuideRow[], entries: BookEntryRow[], gaps: string[]): Catalog {
  const ids = new Set<string>();
  const out: string[] = [BOOK_HEADER[topic], ''];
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
  const out: string[] = ['ספר: LAMTEC ETAMATIC OEM (בקר המבער), פרק 10.4 קודי תקלה. כל שורה: מזהה, הקוד בצג, הטקסט באנגלית מהספר, עמוד.', ''];
  for (const r of rows) {
    const id = `code:${r.id}`; ids.add(id);
    out.push(`[${id}] ${r.canonical_code} | ${oneLine(r.original_text)} | עמ' ${r.printed_page}`);
  }
  const detail = [...rows].map((r) => ({ r, s: score(r) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, maxDetailed)
    .map(({ r }) => [`[code:${r.id}] ${r.canonical_code} בעברית: ${oneLine(r.explanation_he)}`,
      ...(r.fault_code_checks?.text_he ? [`  מה הספר אומר לבדוק: ${oneLine(r.fault_code_checks.text_he).slice(0, 900)}`] : [])].join('\n'));
  return { text: out.join('\n'), ids, detail: detail.length ? `פרטים על קודי LAMTEC שאולי קשורים לשאלה:\n${detail.join('\n')}` : '' };
}

export interface BookRows { guides: BookGuideRow[]; entries: BookEntryRow[]; gaps: string[] }
/** All four books in one catalog, in a fixed order so the stable part is cached between questions. */
export function allCatalog(books: Record<BookTopic, BookRows>, codes: CodeRow[], question: string): Catalog {
  const parts = (['hmi', 'rwf', 'mmt'] as const).map((t) => bookCatalog(t, books[t].guides, books[t].entries, books[t].gaps));
  const l = lamtecCatalog(codes, question);
  const ids = new Set<string>([...parts.flatMap((c) => [...c.ids]), ...l.ids]);
  return { text: [...parts.map((c) => c.text), l.text].join('\n\n════════\n\n'), ids, detail: l.detail ?? '' };
}

/** Calibration words are the book procedure itself in the MMT topic, not an action on the boiler. */
const MMT_ALLOWED = /(?<![\p{L}])(?:לכוון|להפעיל|להדליק)(?![\p{L}])/gu;
/** True when the question asks for an action the app never advises (reset, bypass, safety time, return to service ...). */
/** Boiler panel and RWF55: the book's own operating guides (e.g. the 72 h reset, set points) are app content, so only
 *  bypassing a protection, changing safety times or returning to service is refused before the AI. */
const BYPASS = /(?<![\p{L}])(?:גישור|לגשר|מגשרים|bypass|לעקוף|עקיפה|לנטרל|ניטרול|מנטרלים)(?![\p{L}])/iu;
const RETURN = /(?<![\p{L}])(?:להחזיר|מחזירים|נחזיר)(?:\s+\S+){0,4}\s+(?:לעבודה|לפעולה|לשירות)(?![\p{L}])/iu;
const SAFETY_TIME = /(?<![\p{L}])(?:זמן ה?בטיחות|safety time)(?![\p{L}])/iu;
export function needsReferral(topic: AskTopic, question: string): boolean {
  if (topic === 'lamtec') return isActionRequest(question);
  // 'all' (and the book topics): only the hard cases are refused before the AI; the model answers "refer" for the rest.
  if (topic === 'mmt') return isActionRequest(question.replace(MMT_ALLOWED, ' '));
  return BYPASS.test(question) || RETURN.test(question) || (SAFETY_TIME.test(question) && isActionRequest(question));
}

export function systemPrompt(topic: AskTopic): string {
  const what = {
    all: 'four manufacturer books of the same steam boiler: the boiler control panel (UNICAL DE 3 8000 HMI: alarms, settings, screens, trends, burner and pump status), the Siemens RWF55 burner load controller, the LAMTEC ETAMATIC OEM burner controller fault codes, and the M.M.T. 452 water-level probe calibration. Find the right book yourself; the technician does not say which one',
    mmt: 'the calibration booklet of the M.M.T. 452 capacitive water-level probe of the boiler',
    lamtec: 'the fault codes chapter (10.4) of the LAMTEC ETAMATIC OEM burner controller manual',
    hmi: 'the operating instructions of the boiler control panel (UNICAL DE 3 8000 HMI): alarms, settings, screens, trends, burner and pump status',
    rwf: 'the user manual of the Siemens RWF55 burner load controller: display, keys, set point, manual mode, parameters, messages',
  }[topic];
  return [
    `You help field technicians of a steam boiler in Israel. You answer questions about ${what}.`,
    'You answer ONLY by choosing entries from the CATALOG. Every catalog entry was translated from the manufacturer book and checked. You never write technical content yourself.',
    'Output JSON. "blocks" is the answer in reading order:',
    '- {"kind":"ref","ref":"<id>","text":""} points at one catalog entry; <id> is copied exactly from inside the square brackets.',
    '- {"kind":"note","ref":"","text":"<Hebrew>"} is a short connecting sentence in Hebrew (at most 25 words) that only orients the reader, for example "קודם מעירים את הבדיקה, ואז קולטים ריק:".',
    'Notes must never contain a technical fact, number, value, time, setting, cause or instruction that is not written in an entry you reference. When in doubt, leave the note out.',
    'For a procedure, reference every step of it in order. For a fault code, reference the code entry. Reference only what answers the question.',
    'Never suggest resetting, bridging, bypassing, changing safety times or any parameter, or returning the boiler to service.',
    'If the question asks how to reset or unlock a burner fault or lockout, bridge or bypass anything, change a safety time, or return the boiler to service: status "refer"; you may reference the related fault code or alarm entry so the technician sees what the book says, but add no instructions. Operating procedures that are themselves catalog guides (for example the 72 h exemption on the panel) are normal answers.',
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
    status: { type: 'string', enum: ['answered', 'not_in_book', 'out_of_scope', 'refer'] },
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
  let status: AskStatus = r.status === 'answered' || r.status === 'not_in_book' || r.status === 'out_of_scope' || r.status === 'refer' ? r.status : 'error';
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
