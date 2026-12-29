// Burner Service Pro – decision engine contracts (Gate 2, logic-0.1).
// Pure types only. No network, DB, clock, AI or React anywhere in src/engine.

/** A unit attribute that may be unknown. There are no default values. */
export type Known<T> =
  | { known: true; value: T; source: 'type_plate' | 'manual' | 'site_doc' | 'user_report' }
  | { known: false; reason: string };

export type Variant = 'OEM' | 'S_OEM';
export type Fuel = 'gas' | 'oil' | 'dual';

export interface UnitProfile {
  unitId: string;
  manufacturer: Known<string>;
  family: Known<string>;
  variant: Known<Variant>;
  firmware: Known<string>;
  fuel: Known<Fuel>;
  /** Decides whether S1 §4.1 (with pilot) or §4.2 (without pilot) applies. */
  pilotBurner: Known<boolean>;
  isDemo: boolean;
}

/** Profile fields that a record's applicability can depend on, in the order they are asked. */
export const APPLICABILITY_ORDER = ['manufacturer', 'family', 'variant', 'firmware', 'fuel', 'pilotBurner'] as const;
export type ApplicabilityField = (typeof APPLICABILITY_ORDER)[number];

export type Stage = 'before_ignition' | 'around_ignition' | 'during_operation' | 'restart_attempt' | 'unknown';
export type DisplayKind = 'current' | 'history' | 'unknown';

export type FieldReportKind =
  | 'flame_seen_by_eye' // a person's observation, never "flame signal confirmed by the controller"
  | 'valves_closed'
  | 'retry_succeeded'
  | 'parameter_change_reported'
  | 'other';

export interface FieldReport {
  kind: FieldReportKind;
  text: string;
}

export interface UserInput {
  /** Exactly what was typed. Never changed. */
  rawText: string;
  /** Set only after the user confirmed a reading suggestion. */
  confirmedCode?: string;
  displayKind: DisplayKind;
  /** 1–10, per S1 §6.2. */
  historyIndex?: number;
  stage: Stage;
  /** Mode abbreviation as shown on the display (S1 §9.1), stored as text. */
  modeAbbrev?: string;
  /** A counter value, never a date. */
  opHours?: { value: number; unit: 'h' };
  fieldReports: FieldReport[];
  /** Stored separately; never affects the decision. */
  hypotheses: string[];
  question?: string;
}

export type CodeSpace = 'main_controller' | 'o2_trim' | 'boiler_plc';
export type RecordStatus = 'draft' | 'partially_verified' | 'verified' | 'superseded' | 'withdrawn';

export interface SourceRef {
  documentId: string;
  section: string;
  printedPage: number;
  pdfPage: number;
  kind: 'code_definition' | 'general_context';
}

export interface Applicability {
  manufacturer: string;
  family: string;
  variants?: Variant[];
  /** Firmware is always stated: a list, or 'all_confirmed' when approved explicitly for every relevant version (Gate 1, rule 3). */
  firmware: string[] | 'all_confirmed';
  fuel?: Fuel[];
  pilotBurner?: boolean;
}

export interface CatalogRecord {
  recordId: string;
  codeSpace: CodeSpace;
  canonicalCode: string;
  approvedAliases: string[];
  originalText: string;
  explanationHe: string;
  applicability: Applicability;
  sources: SourceRef[];
  status: RecordStatus;
  published: boolean;
  conflictNote?: string;
  isDemo: boolean;
  /** What the book says under the code after its one-line description (causes, checks), with Hebrew. `see` = the book
   *  only says "See S121" and the text is that code's. For a qualified technician (Meni, 8.12.2026). */
  bookChecks?: { en: string; he: string; see?: string; params?: BookParam[] };
  /** Field experience linked to this code (Meni, 10.12.2026), shown apart from the book as "ניסיון שטח (לא מהספר)". */
  fieldCases?: FieldCase[];
}

/** A field case: what was seen, what the book says, out-of-the-box directions (observe/measure only), traps, outcome. */
export interface FieldCase {
  id: string; unit: string; date: string; author: string; title: string; codes: string[];
  seen: string; book: string; outside: string; checks: string[]; traps: string; outcome: string | null;
  /** What was done that solved it; null = not known yet. */
  resolution: string | null;
  symptoms: string[];
  status: 'open' | 'closed';
  /** What was checked on site, when, by whom and what came out (documentation, not instructions). */
  /** siteAction = a site action on a safety item or a setting (bridging, safety time…): shown with a red warning. */
  done: { date: string; by: string; check: string; result: string; siteAction: boolean }[];
}

/** A parameter the book text under a code names (e.g. H009: 774, 775, 788), with the book's own explanation of it.
 *  `book` is missing when the book has no separate description of that parameter (shown as a book gap). Meni, 10.12.2026. */
export interface BookParam {
  no: string;
  book?: { titleEn: string | null; titleHe: string | null; min: string | null; max: string | null; def: string | null; en: string; he: string; source: SourceRef };
}

export interface CatalogSnapshot {
  contentVersion: string;
  records: CatalogRecord[];
  /** Every LAMTEC parameter the app explains, by number, for the parameters screen (Meni, 28.12.2026). */
  params?: BookParam[];
  /** All field cases (also those whose code is not in the catalog), for the field-cases screen and search. */
  fieldCases?: FieldCase[];
  /** Family-level sources shown when nothing matched. */
  generalSources: SourceRef[];
}

export type DecisionState =
  | 'matched'
  | 'needs_input'
  | 'ambiguous'
  | 'not_found'
  | 'needs_review'
  | 'refer_to_authorized_service';

export type ItemClass = 'proven_in_manual' | 'field_reported' | 'pending_verification';

export interface SummaryItem {
  /** Text the engine wrote. Checked against the forbidden-phrase list. */
  textHe: string;
  /** The user's own words, shown verbatim in quotes. Not engine text. */
  quote?: string;
  class: ItemClass;
  source?: SourceRef;
}

export interface TechnicianSummary {
  seen: SummaryItem[];
  proven: SummaryItem[];
  missing: SummaryItem[];
  hypotheses: SummaryItem[];
  handTo: string;
  meta: { ruleId: string; logicVersion: string; contentVersion: string; isDemo: boolean };
}

/** Shown in needs_review: the original wording and sources only, never the unverified Hebrew explanation (Meni, 7.12.2026). */
export interface PendingRecordView {
  recordId: string;
  canonicalCode: string;
  originalText: string;
  sources: SourceRef[];
  reasonHe: string;
  /** Hebrew translation not yet approved by Meni. Shown labelled as such (Meni, 7.12.2026: "תרגם כל הסבר"). */
  draftExplanationHe?: string;
}

export interface Decision {
  state: DecisionState;
  ruleId: string;
  logicVersion: string;
  contentVersion: string;
  rawInput: string;
  /** R1 only: what the book says about the code named in the same text, shown under the referral. */
  behind?: Decision;
  /** Engine message for the user, in Hebrew. */
  messageHe: string;
  readingSuggestion?: string;
  card?: CatalogRecord;
  pending?: PendingRecordView;
  candidates?: CatalogRecord[];
  candidateCodes?: string[];
  askOne?: { field: ApplicabilityField | 'confirmedCode'; questionHe: string };
  generalSources: SourceRef[];
  summary: TechnicianSummary;
  isDemo: boolean;
}
