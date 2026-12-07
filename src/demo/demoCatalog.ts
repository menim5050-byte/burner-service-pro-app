// DEMO DATA ONLY. Synthetic records for tests and demo screens. Not manufacturer knowledge.
// The only real reference is a page pointer to S1 (LAMTEC Quick Reference DLT2015-22-aEN-007, §4,
// printed page 6 / PDF page 7) as general context. No manual text is copied here.
import type { CatalogRecord, CatalogSnapshot, Known, SourceRef, UnitProfile } from '../engine/types';

export const S1_SECTION4_CONTEXT: SourceRef = {
  documentId: 'S1 LAMTEC DLT2015-22-aEN-007',
  section: '§4',
  printedPage: 6,
  pdfPage: 7,
  kind: 'general_context',
};

const DEMO_CODE_DEF: SourceRef = {
  documentId: 'DEMO-CODE-LIST',
  section: 'DEMO',
  printedPage: 1,
  pdfPage: 1,
  kind: 'code_definition',
};

export function demoRecord(overrides: Partial<CatalogRecord> = {}): CatalogRecord {
  return {
    recordId: 'DEMO-H009',
    codeSpace: 'main_controller',
    canonicalCode: 'H009',
    approvedAliases: [],
    originalText: 'DEMO wording – not the manufacturer text',
    explanationHe: 'הסבר דמו בלבד',
    applicability: { manufacturer: 'LAMTEC', family: 'ETAMATIC OEM', variants: ['OEM'], firmware: 'all_confirmed' },
    sources: [DEMO_CODE_DEF, S1_SECTION4_CONTEXT],
    status: 'verified',
    published: true,
    isDemo: true,
    ...overrides,
  };
}

export const DEMO_H004: CatalogRecord = demoRecord({
  recordId: 'DEMO-H004',
  canonicalCode: 'H004',
  applicability: { manufacturer: 'LAMTEC', family: 'ETAMATIC OEM', firmware: 'all_confirmed' },
  sources: [DEMO_CODE_DEF],
});

export const DEMO_X001: CatalogRecord = demoRecord({ recordId: 'DEMO-X001', canonicalCode: 'X001', status: 'draft', published: false });

export function demoCatalog(h009: CatalogRecord = demoRecord()): CatalogSnapshot {
  return { contentVersion: 'demo-content-0.1', records: [h009, DEMO_H004, DEMO_X001], generalSources: [] };
}

const plate = <T>(value: T): Known<T> => ({ known: true, value, source: 'type_plate' });
const unknown = (reason: string): Known<never> => ({ known: false, reason });

export function demoProfile(overrides: Partial<UnitProfile> = {}): UnitProfile {
  return {
    unitId: 'DEMO-UNIT-01',
    manufacturer: plate('LAMTEC'),
    family: plate('ETAMATIC OEM'),
    variant: plate('OEM'),
    firmware: unknown('לא צולמה תווית'),
    fuel: unknown('לא ידוע'),
    pilotBurner: unknown('לא ידוע'),
    isDemo: true,
    ...overrides,
  };
}

export { plate, unknown };
