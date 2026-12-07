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
}

/** A panel screenshot from the book (S2), served from the protected server. */
export interface HmiImage { id: string; printedPage: number; pdfPage: number; width: number; height: number; src: string }
