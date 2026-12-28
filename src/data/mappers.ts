// Pure mapping from DB rows to engine types. No network here, so it is unit-tested.
import type { HmiCatalog, HmiGuide, HmiItem } from '../hmi/types';
import type { BookParam, CatalogRecord, FieldCase, CatalogSnapshot, Fuel, Known, SourceRef, UnitProfile, Variant } from '../engine/types';

export interface SourceDocRow { id: string; title: string; publication_no: string | null; pdf_page_offset: number }
export interface FaultCodeRow {
  id: string; content_version: string; code_space: CatalogRecord['codeSpace']; canonical_code: string;
  approved_aliases: string[]; original_text: string; explanation_he: string;
  applicability: CatalogRecord['applicability']; status: CatalogRecord['status']; published: boolean;
  conflict_note: string | null; source_document_id: string; section: string; printed_page: number; pdf_page: number;
  /** Book text under the code (S3 §10.4), joined by the server; null when the book gives only the description. */
  checks_see?: string | null;
  fault_code_checks?: { text_en: string; text_he: string; param_refs?: string[] | null } | null;
}
/** A LAMTEC parameter explained by the book (S3), named in the book text under fault codes. */
export interface ParamRow {
  id: string; param_no: string; source_document_id: string; section: string; printed_page: number; pdf_page: number;
  title_en: string | null; title_he: string | null; min_value: string | null; max_value: string | null; default_value: string | null;
  text_en: string; text_he: string;
}
/** A field case (not from the books), linked to fault_codes ids. */
export interface FieldCaseRow {
  id: string; codes: string[]; unit_label: string; case_date: string; author: string; title_he: string; seen_he: string;
  book_he: string; outside_he: string; checks_he: string; traps_he: string; outcome_he: string | null; sort: number;
  resolution_he?: string | null; symptoms?: string[] | null; status?: 'open' | 'closed' | null;
  field_case_checks?: { done_on: string; done_by: string; check_he: string; result_he: string; id?: number; site_action?: boolean | null }[] | null;
}
export interface UnitRow {
  id: string; site_id: string; tag: string; manufacturer: string | null; family: string | null;
  variant: Variant | null; firmware: string | null; fuel: Fuel | null; pilot_burner: boolean | null;
  identified_from: 'type_plate' | 'manual' | 'site_doc' | 'user_report' | null; unknown_reasons: Record<string, string>;
  /** The site (company) the unit belongs to, joined by the server. */
  sites?: { name: string; phone?: string | null } | null;
}

/** Same label the prototype uses, e.g. "S3 LAMTEC DLT2008-16-aEN-067". */
export function docLabel(d: SourceDocRow | undefined, id: string): string {
  if (!d) return id;
  const maker = d.title.split(' ')[0];
  return [id, maker, d.publication_no].filter(Boolean).join(' ');
}

export class CatalogIntegrityError extends Error {}

/** `params` = null when the parameter list could not be read: then no parameter is called a book gap. */
export function rowsToCatalog(rows: FaultCodeRow[], docs: SourceDocRow[], params: ParamRow[] | null = null, cases: FieldCaseRow[] | null = null): CatalogSnapshot {
  if (rows.length === 0) return { contentVersion: '', records: [], generalSources: [] };
  const versions = new Set(rows.map((r) => r.content_version));
  if (versions.size !== 1) throw new CatalogIntegrityError(`more than one content version: ${[...versions].join(', ')}`);
  const byId = new Map(docs.map((d) => [d.id, d]));
  const paramByNo = new Map((params ?? []).map((p) => {
    const doc = byId.get(p.source_document_id);
    if (doc && p.pdf_page !== p.printed_page + doc.pdf_page_offset) {
      throw new CatalogIntegrityError(`P ${p.param_no}: pdf page ${p.pdf_page} ≠ printed ${p.printed_page} + ${doc.pdf_page_offset}`);
    }
    const source: SourceRef = { documentId: docLabel(doc, p.source_document_id), section: p.section, printedPage: p.printed_page, pdfPage: p.pdf_page, kind: 'code_definition' };
    return [p.param_no, { titleEn: p.title_en, titleHe: p.title_he, min: p.min_value, max: p.max_value, def: p.default_value, en: p.text_en, he: p.text_he, source }] as const;
  }));
  const toParams = (refs: string[] | null | undefined): BookParam[] | undefined =>
    params === null || !refs?.length ? undefined : refs.map((no) => { const b = paramByNo.get(no); return b ? { no, book: b } : { no }; });
  const allCases: FieldCase[] = [...(cases ?? [])].sort((a, b) => a.sort - b.sort || a.id.localeCompare(b.id)).map(rowToCase);
  const casesByCode = new Map<string, FieldCase[]>();
  for (const fc of allCases) for (const code of fc.codes) casesByCode.set(code, [...(casesByCode.get(code) ?? []), fc]);
  const records: CatalogRecord[] = rows.map((r) => {
    const doc = byId.get(r.source_document_id);
    // A page pair that disagrees with the document's offset is a data error, never shown silently.
    if (doc && r.pdf_page !== r.printed_page + doc.pdf_page_offset) {
      throw new CatalogIntegrityError(`${r.canonical_code}: pdf page ${r.pdf_page} ≠ printed ${r.printed_page} + ${doc.pdf_page_offset}`);
    }
    const src: SourceRef = { documentId: docLabel(doc, r.source_document_id), section: r.section, printedPage: r.printed_page, pdfPage: r.pdf_page, kind: 'code_definition' };
    return {
      recordId: r.id, codeSpace: r.code_space, canonicalCode: r.canonical_code, approvedAliases: r.approved_aliases ?? [],
      originalText: r.original_text, explanationHe: r.explanation_he ?? '', applicability: r.applicability,
      sources: [src], status: r.status, published: r.published, isDemo: false,
      ...(r.conflict_note ? { conflictNote: r.conflict_note } : {}),
      ...(r.fault_code_checks ? { bookChecks: withParams({ en: r.fault_code_checks.text_en, he: r.fault_code_checks.text_he, ...(r.checks_see ? { see: r.checks_see } : {}) }, toParams(r.fault_code_checks.param_refs)) } : {}),
      ...(casesByCode.get(r.id) ? { fieldCases: casesByCode.get(r.id)! } : {}),
    };
  });
  return { contentVersion: rows[0]!.content_version, records, generalSources: [], ...(params?.length ? { params: [...paramByNo].map(([no, book]) => ({ no, book })).sort((a, b) => Number(a.no) - Number(b.no)) } : {}), ...(cases ? { fieldCases: allCases } : {}) };
}

const nz = (s: string | null | undefined): string | null => (s && s.trim() ? s.trim() : null);
export function rowToCase(c: FieldCaseRow): FieldCase {
  return {
    id: c.id, unit: c.unit_label, date: c.case_date, author: c.author, title: c.title_he, codes: c.codes ?? [], seen: c.seen_he, book: c.book_he,
    outside: c.outside_he, checks: c.checks_he.split(/\r?\n/).map((x) => x.trim()).filter(Boolean), traps: c.traps_he,
    outcome: nz(c.outcome_he), resolution: nz(c.resolution_he), symptoms: (c.symptoms ?? []).filter((x) => x.trim()),
    status: c.status === 'closed' ? 'closed' : 'open',
    done: [...(c.field_case_checks ?? [])].sort((a, b) => a.done_on.localeCompare(b.done_on) || (a.id ?? 0) - (b.id ?? 0))
      .map((d) => ({ date: d.done_on, by: d.done_by, check: d.check_he, result: d.result_he, siteAction: d.site_action === true })),
  };
}

function withParams<T extends object>(c: T, p: BookParam[] | undefined): T & { params?: BookParam[] } {
  return p ? { ...c, params: p } : c;
}

function known<T>(v: T | null, reason: string | undefined, source: UnitRow['identified_from']): Known<T> {
  return v === null || v === undefined
    ? { known: false, reason: reason ?? 'לא ידוע' }
    : { known: true, value: v, source: source ?? 'user_report' };
}

/** A session-only variant chosen by the technician is a user report; it never changes the DB row. */
export function unitToProfile(u: UnitRow, variantOverride: Variant | null = null): UnitProfile {
  const r = u.unknown_reasons ?? {};
  return {
    unitId: u.id,
    manufacturer: known(u.manufacturer, r.manufacturer, u.identified_from),
    family: known(u.family, r.family, u.identified_from),
    variant: variantOverride ? { known: true, value: variantOverride, source: 'user_report' } : known(u.variant, r.variant, u.identified_from),
    firmware: known(u.firmware, r.firmware, u.identified_from),
    fuel: known(u.fuel, r.fuel, u.identified_from),
    pilotBurner: known(u.pilot_burner, r.pilot_burner, u.identified_from),
    isDemo: false,
  };
}

// ── HMI (S2) ────────────────────────────────────────────────────────────────

export interface HmiRow {
  id: string; content_version: string; kind: HmiItem['kind']; title_en: string; title_he: string; body_en: string; body_he: string;
  effect_en: string | null; effect_he: string | null; access: 'read' | 'write' | null; section: string | null;
  source_document_id: string; printed_page: number; pdf_page: number; status: HmiItem['status']; published: boolean;
}

export function rowsToHmi(rows: HmiRow[], docs: SourceDocRow[], gaps: string[] = []): HmiCatalog {
  if (rows.length === 0) return { contentVersion: '', items: [], gaps };
  const byId = new Map(docs.map((d) => [d.id, d]));
  const versions = new Set(rows.map((r) => r.content_version));
  if (versions.size !== 1) throw new CatalogIntegrityError(`HMI: expected one content version, got ${[...versions].join(', ')}`);
  const items: HmiItem[] = rows.map((r) => {
    const doc = byId.get(r.source_document_id);
    if (doc && r.pdf_page !== r.printed_page + doc.pdf_page_offset) {
      throw new CatalogIntegrityError(`${r.id}: pdf page ${r.pdf_page} ≠ printed ${r.printed_page} + ${doc.pdf_page_offset}`);
    }
    return {
      id: r.id, kind: r.kind, titleEn: r.title_en, titleHe: r.title_he ?? '', bodyEn: r.body_en ?? '', bodyHe: r.body_he ?? '',
      ...(r.effect_en ? { effectEn: r.effect_en, effectHe: r.effect_he ?? '' } : r.kind === 'page' && r.effect_he ? { effectHe: r.effect_he } : {}), // page: effect_he = explanation NOT from the book
      ...(r.access ? { access: r.access } : {}), ...(r.section ? { section: r.section } : {}),
      documentId: docLabel(doc, r.source_document_id), printedPage: r.printed_page, pdfPage: r.pdf_page, status: r.status, isDemo: false,
    };
  });
  return { contentVersion: rows[0]!.content_version, items, gaps };
}

export interface HmiGuideRow {
  id: string; content_version: string; title_he: string; title_en: string; intro_he: string; warning_he: string;
  steps: { he: string; image: string | null; page: number; en?: string | null; field?: boolean | null }[]; section: string; source_document_id: string;
  printed_page: number; pdf_page: number; sort: number; status: HmiItem['status']; published: boolean;
}

export function rowsToGuides(rows: HmiGuideRow[], docs: SourceDocRow[]): HmiGuide[] {
  const byId = new Map(docs.map((d) => [d.id, d]));
  return [...rows].sort((a, b) => a.sort - b.sort).map((r) => {
    if (!Array.isArray(r.steps) || r.steps.length === 0) throw new CatalogIntegrityError(`${r.id}: guide without steps`);
    for (const s of r.steps) {
      if (typeof s.he !== 'string' || s.he.trim() === '' || typeof s.page !== 'number') throw new CatalogIntegrityError(`${r.id}: bad step`);
    }
    return {
      id: r.id, titleHe: r.title_he, titleEn: r.title_en, introHe: r.intro_he ?? '', warningHe: r.warning_he ?? '',
      steps: r.steps.map((s) => ({ he: s.he, image: s.image ?? null, page: s.page, ...(typeof s.en === 'string' && s.en ? { en: s.en } : {}), ...(s.field === true ? { field: true as const } : {}) })), section: r.section,
      documentId: docLabel(byId.get(r.source_document_id), r.source_document_id), printedPage: r.printed_page, pdfPage: r.pdf_page, status: r.status,
    };
  });
}
