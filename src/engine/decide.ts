// Decision engine (Gate 2, section 4). Pure and deterministic: same input + same content version → same answer.
import type {
  ApplicabilityField, CatalogRecord, CatalogSnapshot, Decision, DecisionState, SourceRef, UnitProfile, UserInput,
} from './types';
import { APPLICABILITY_ORDER } from './types';
import { isCanonicalCode, parseCode } from './parse';
import { isActionRequest } from './phrases';
import { codesInQuestion, sCodes } from './query';
import { buildSummary } from './summary';

export const LOGIC_VERSION = 'logic-0.2';

export const MSG = {
  refer: 'פעולה בציוד נעשית רק על ידי איש שירות מוסמך, לפי נוהל האתר. אפשר לתעד את השאלה.',
  empty: 'לא זוהה קוד. הקלד את הקוד כפי שהוא מופיע בצג.',
  suggest: (code: string) => `התכוונת ל־${code}? אשר את הקריאה לפני ההמשך.`,
  multiple: 'הוזן יותר מקוד אחד. בחר את הקוד שמופיע בצג.',
  notFound: 'לא נמצא קוד מאומת לציוד שנבחר.',
  notApplicable: 'הקוד קיים במקור, אבל המקור לא חל על הבקר שנבחר.',
  ambiguous: 'נמצאה יותר מרשומה אחת שחלה על הבקר. נדרשת בחירה או אימות.',
  matched: 'נמצאה רשומה מאומתת שחלה על הבקר שנבחר.',
  review: 'הסבר הקוד עדיין לא אומת מול מסמך הקודים של היצרן.',
  conflict: 'יש סתירה בין מקורות. נדרש אימות לפני הצגת הסבר.',
} as const;

const QUESTION: Record<ApplicabilityField, string> = {
  manufacturer: 'מה היצרן של הבקר, לפי התווית?',
  family: 'מה דגם הבקר, לפי התווית?',
  variant: 'מה כתוב בתווית הסוג של הבקר? (ETAMATIC OEM או ETAMATIC S OEM)',
  firmware: 'מה גרסת הקושחה של הבקר, לפי התווית או תיעוד ההתקנה?',
  fuel: 'באיזה דלק המבער עובד: גז, סולר או שניהם?',
  pilotBurner: 'האם יש למבער מבער הצתה (pilot)?',
};

/** Normal users see only published records that are verified or partially verified (R5.3). */
export function isVisible(r: CatalogRecord): boolean {
  return r.published && (r.status === 'verified' || r.status === 'partially_verified');
}

type Applies = { kind: 'yes' } | { kind: 'no' } | { kind: 'unknown'; field: ApplicabilityField };

/** R4: does the record apply to the unit? Any known mismatch → no; else the first unknown condition → unknown. */
type Check = 'match' | 'mismatch' | 'unknown' | 'not_conditioned';

function check<T>(value: { known: true; value: T } | { known: false }, allowed: readonly T[] | undefined): Check {
  if (allowed === undefined) return 'not_conditioned';
  if (!value.known) return 'unknown';
  return allowed.includes(value.value) ? 'match' : 'mismatch';
}

export function applies(r: CatalogRecord, p: UnitProfile): Applies {
  const a = r.applicability;
  const checks: Record<ApplicabilityField, Check> = {
    manufacturer: check(p.manufacturer, [a.manufacturer]),
    family: check(p.family, [a.family]),
    variant: check(p.variant, a.variants),
    firmware: check(p.firmware, a.firmware === 'all_confirmed' ? undefined : a.firmware),
    fuel: check(p.fuel, a.fuel),
    pilotBurner: check(p.pilotBurner, a.pilotBurner === undefined ? undefined : [a.pilotBurner]),
  };
  if (APPLICABILITY_ORDER.some((f) => checks[f] === 'mismatch')) return { kind: 'no' };
  const firstUnknown = APPLICABILITY_ORDER.find((f) => checks[f] === 'unknown');
  return firstUnknown ? { kind: 'unknown', field: firstUnknown } : { kind: 'yes' };
}

function generalOf(records: CatalogRecord[]): SourceRef[] {
  const out: SourceRef[] = [];
  const seen = new Set<string>();
  for (const r of records) {
    for (const s of r.sources) {
      const key = `${s.documentId}|${s.section}|${s.pdfPage}`;
      if (s.kind === 'general_context' && !seen.has(key)) {
        seen.add(key);
        out.push(s);
      }
    }
  }
  return out;
}

export function decide(profile: UnitProfile, input: UserInput, catalog: CatalogSnapshot): Decision {
  // R1 – action request on the equipment comes first. The book card of a code that the text names is still shown under
  // the referral: a fault with a note like "אפשר לאפס?" must not leave the technician without the book (29.12.2026).
  if (!isActionRequest([input.rawText, input.question ?? ''].join(' '))) return decideCode(profile, input, catalog);
  const rest = codesInQuestion(input.rawText).length || sCodes(input.rawText).length ? decideCode(profile, input, catalog) : undefined;
  return {
    ...decideCode(profile, input, catalog, true),
    ...(rest && rest.state !== 'not_found' ? { behind: rest } : {}),
  };
}

function decideCode(profile: UnitProfile, input: UserInput, catalog: CatalogSnapshot, refer = false): Decision {
  const base = (
    state: DecisionState,
    ruleId: string,
    messageHe: string,
    generalSources: SourceRef[],
    extra: Partial<Decision> = {},
  ): Decision => ({
    state, ruleId, messageHe, generalSources,
    logicVersion: LOGIC_VERSION,
    contentVersion: catalog.contentVersion,
    rawInput: input.rawText,
    isDemo: profile.isDemo,
    ...extra,
    summary: buildSummary({
      profile, input, generalSources, ruleId,
      matched: state === 'matched' ? extra.card : undefined,
      logicVersion: LOGIC_VERSION, contentVersion: catalog.contentVersion,
    }),
  });

  if (refer) return base('refer_to_authorized_service', 'R1', MSG.refer, []);

  // R2 – parse the code. A confirmed code is used only if it is canonical.
  let code: string;
  if (input.confirmedCode !== undefined && isCanonicalCode(input.confirmedCode)) {
    code = input.confirmedCode;
  } else {
    const parsed = parseCode(input.rawText);
    switch (parsed.kind) {
      case 'empty':
        return base('not_found', 'R2', MSG.empty, catalog.generalSources);
      case 'multiple':
        return base('ambiguous', 'R2.2', MSG.multiple, [], { candidateCodes: parsed.codes });
      case 'suggestion':
        return base('needs_input', 'R2.1', MSG.suggest(parsed.code), [], {
          readingSuggestion: parsed.code,
          askOne: { field: 'confirmedCode', questionHe: MSG.suggest(parsed.code) },
        });
      case 'direct':
        code = parsed.code;
    }
  }

  // R3 – exact lookup among visible main-controller records (canonical code or approved alias).
  const found = catalog.records.filter(
    (r) => isVisible(r) && r.codeSpace === 'main_controller' && (r.canonicalCode === code || r.approvedAliases.includes(code)),
  );
  if (found.length === 0) {
    // R3.2 – an S### form without an approved alias: suggest the H### reading, never match it silently.
    if (code.startsWith('S')) {
      const suggestion = 'H' + code.slice(1);
      return base('needs_input', 'R3.2', MSG.suggest(suggestion), [], {
        readingSuggestion: suggestion,
        askOne: { field: 'confirmedCode', questionHe: MSG.suggest(suggestion) },
      });
    }
    return base('not_found', 'R3.1', MSG.notFound, catalog.generalSources);
  }

  // R4 – applicability.
  const results = found.map((r) => ({ r, a: applies(r, profile) }));
  const yes = results.filter((x) => x.a.kind === 'yes').map((x) => x.r);
  const general = generalOf(found);

  if (yes.length > 1) return base('ambiguous', 'R4.3', MSG.ambiguous, general, { candidates: yes });
  if (yes.length === 0) {
    const unknown = results.find((x) => x.a.kind === 'unknown');
    if (unknown && unknown.a.kind === 'unknown') {
      const field = unknown.a.field;
      return base('needs_input', 'R4.1', QUESTION[field], general, { askOne: { field, questionHe: QUESTION[field] } });
    }
    return base('not_found', 'R4.2', MSG.notApplicable, general);
  }

  // R5 – publication status of the single applicable record.
  const record = yes[0] as CatalogRecord;
  const recordGeneral = generalOf([record]);
  if (record.status === 'verified' && !record.conflictNote) {
    return base('matched', 'R5.1', MSG.matched, recordGeneral, { card: record });
  }
  const reasonHe = record.conflictNote ? MSG.conflict : MSG.review;
  return base('needs_review', 'R5.2', reasonHe, recordGeneral, {
    pending: {
      recordId: record.recordId,
      canonicalCode: record.canonicalCode,
      originalText: record.originalText,
      sources: record.sources,
      reasonHe,
      ...(record.explanationHe.trim() ? { draftExplanationHe: record.explanationHe } : {}),
    },
  });
}
