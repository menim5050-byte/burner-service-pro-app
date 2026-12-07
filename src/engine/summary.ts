// Technician summary (Gate 2, section 5): seen / proven / missing / hand to.
import type {
  ApplicabilityField, CatalogRecord, SourceRef, SummaryItem, TechnicianSummary, UnitProfile, UserInput,
} from './types';
import { APPLICABILITY_ORDER } from './types';

export const HAND_TO = 'איש שירות מוסמך לבקר ולמבער, לפי נוהל האתר.';
export const RETRY_NOTE = 'הצלחה בניסיון חוזר אינה אישור תקינות.';

const STAGE_HE: Record<UserInput['stage'], string> = {
  before_ignition: 'לפני הצתה',
  around_ignition: 'סביב הצתה',
  during_operation: 'במהלך עבודה',
  restart_attempt: 'סביב ניסיון התנעה חוזר',
  unknown: 'לא ידוע',
};

export const FIELD_HE: Record<ApplicabilityField, string> = {
  manufacturer: 'יצרן הבקר',
  family: 'משפחת הבקר',
  variant: 'וריאנט הבקר (OEM / S OEM)',
  firmware: 'גרסת קושחה',
  fuel: 'סוג דלק',
  pilotBurner: 'האם יש מבער הצתה',
};

const REPORT_HE: Record<UserInput['fieldReports'][number]['kind'], string> = {
  flame_seen_by_eye: 'דיווח: נראתה להבה בעין (לא אות להבה שהבקר אישר)',
  valves_closed: 'דיווח: נסגרו ברזים',
  retry_succeeded: 'דיווח: המבער נדלק בניסיון חוזר',
  parameter_change_reported: 'דיווח: שינוי פרמטר בעבר (אירוע היסטורי מדווח, ללא הערכה)',
  other: 'דיווח שטח',
};

function sourceLabel(s: SourceRef): string {
  return `${s.documentId} ${s.section}, עמוד מודפס ${s.printedPage} / PDF ${s.pdfPage}`;
}

export interface SummaryContext {
  profile: UnitProfile;
  input: UserInput;
  matched?: CatalogRecord;
  generalSources: SourceRef[];
  ruleId: string;
  logicVersion: string;
  contentVersion: string;
}

export function buildSummary(ctx: SummaryContext): TechnicianSummary {
  const { input, profile, matched } = ctx;
  const seen: SummaryItem[] = [];
  const proven: SummaryItem[] = [];
  const missing: SummaryItem[] = [];

  // seen – what was observed or reported (S1, S2, S3, S4, S6)
  seen.push({ textHe: 'קוד כפי שהוזן', quote: input.rawText, class: 'field_reported' });
  if (input.displayKind !== 'unknown') {
    const kind = input.displayKind === 'current' ? 'תקלה נוכחית' : 'רשומת היסטוריה';
    const idx = input.historyIndex !== undefined ? ` מספר ${input.historyIndex}` : '';
    seen.push({ textHe: `סוג תצוגה: ${kind}${idx}`, class: 'field_reported' });
  }
  seen.push({ textHe: `שלב לפי הדיווח: ${STAGE_HE[input.stage]}`, class: 'field_reported' });
  if (input.modeAbbrev) seen.push({ textHe: 'קיצור מצב בצג', quote: input.modeAbbrev, class: 'field_reported' });
  if (input.opHours) {
    seen.push({ textHe: `מונה שעות עבודה: ${input.opHours.value} [h] (מונה, לא תאריך)`, class: 'field_reported' });
  }
  for (const r of input.fieldReports) {
    const textHe = r.kind === 'retry_succeeded' ? `${REPORT_HE[r.kind]}. ${RETRY_NOTE}` : REPORT_HE[r.kind];
    seen.push({ textHe, quote: r.text, class: 'field_reported' });
  }
  if (input.question) seen.push({ textHe: 'שאלה שתועדה', quote: input.question, class: 'field_reported' });

  // proven – only items with a source and page (S1)
  for (const s of ctx.generalSources) {
    proven.push({ textHe: `הקשר כללי, לא הגדרת הקוד: ${sourceLabel(s)}`, class: 'proven_in_manual', source: s });
  }
  if (matched) {
    for (const s of matched.sources.filter((x) => x.kind === 'code_definition')) {
      proven.push({ textHe: `הגדרת הקוד ${matched.canonicalCode}: ${sourceLabel(s)}`, class: 'proven_in_manual', source: s });
    }
  }

  // missing
  for (const f of APPLICABILITY_ORDER) {
    const v = profile[f];
    if (!v.known) missing.push({ textHe: `חסר: ${FIELD_HE[f]} (${v.reason})`, class: 'pending_verification' });
  }
  if (input.displayKind === 'unknown') missing.push({ textHe: 'חסר: תקלה נוכחית או רשומת היסטוריה', class: 'pending_verification' });
  if (input.stage === 'unknown') missing.push({ textHe: 'חסר: שלב האירוע', class: 'pending_verification' });
  if (!matched) missing.push({ textHe: 'חסר: הגדרת קוד מאומתת ממסמך יצרן שחל על היחידה', class: 'pending_verification' });

  // hypotheses (S5)
  const hypotheses: SummaryItem[] = input.hypotheses.map((h) => ({
    textHe: 'השערה (לא נבדקה)', quote: h, class: 'pending_verification',
  }));

  return {
    seen, proven, missing, hypotheses,
    handTo: HAND_TO,
    meta: { ruleId: ctx.ruleId, logicVersion: ctx.logicVersion, contentVersion: ctx.contentVersion, isDemo: profile.isDemo },
  };
}
