// HMI module (boiler panel, UNICAL DE 3 8000, Weintek MT8090XE + PLC). Source S2. Pure types and logic.
import type { RecordStatus } from '../engine/types';

export type HmiKind = 'alarm' | 'parameter' | 'page';

export interface HmiItem {
  id: string;
  kind: HmiKind;
  /** English text exactly as in the book (alarm title / field name / section title). */
  titleEn: string;
  titleHe: string;
  /** Alarm: cause. Parameter: first sentence of the description. Page: empty. */
  bodyEn: string;
  bodyHe: string;
  /** Alarm only: what the system does. */
  effectEn?: string;
  effectHe?: string;
  /** Parameter only. */
  access?: 'read' | 'write';
  /** Page only: section number such as "4.7". */
  section?: string;
  documentId: string;
  printedPage: number;
  pdfPage: number;
  status: RecordStatus;
  isDemo: boolean;
}

export interface HmiCatalog {
  contentVersion: string;
  items: HmiItem[];
  gaps: string[];
  /** Step-by-step guides (how to set, operate, check). */
  guides?: HmiGuide[];
}

/** A panel screenshot from the book (S2), served from the protected server. */
export interface HmiImage { id: string; printedPage: number; pdfPage: number; width: number; height: number; src: string }

/** One step of a guide: Hebrew text, the book screenshot (or none), and the printed page it comes from. */
export interface HmiGuideStep { he: string; image: string | null; page: number; /** The book's own words for this step, when stored. */ en?: string;
  /** Field experience, not from the book (Meni, 20.12.2026): shown apart, with no book page link and no book picture. */ field?: true }

/** A step-by-step guide built from the boiler book (S2). */
export interface HmiGuide {
  id: string;
  titleHe: string;
  /** The book's own heading. */
  titleEn: string;
  introHe: string;
  warningHe: string;
  steps: HmiGuideStep[];
  section: string;
  documentId: string;
  printedPage: number;
  pdfPage: number;
  status: RecordStatus;
}
