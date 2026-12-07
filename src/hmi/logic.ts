import { ITEM_SCREENS } from './screens';
// Search and display rules for the HMI module. Same rules as the burner engine:
// Hebrew text is shown only for verified items; otherwise the book's English text and page, marked pending.
import { hasChangeWord, isActionRequest } from '../engine/phrases';
import type { HmiCatalog, HmiItem, HmiKind } from './types';

export const isVisible = (i: HmiItem) => i.status === 'verified' || i.status === 'partially_verified';
// Hebrew is shown for every visible item (Meni, 7.12.2026: "תרגם כל חלון"); unapproved text is labelled as a draft.
export const showHebrew = (i: HmiItem) => isVisible(i) && i.titleHe.trim() !== '';

const norm = (s: string) => s.toLowerCase().replace(/[’'".,:;()\-–/+]/g, ' ').replace(/\s+/g, ' ').trim();

export type HmiSearch =
  | { kind: 'refer' }
  | { kind: 'results'; items: HmiItem[] };

/** Every word of the query must appear in the English or (verified) Hebrew text. An action request is referred, never answered. */
export function searchHmi(cat: HmiCatalog, query: string, kind?: HmiKind): HmiSearch {
  if (isActionRequest(query)) return { kind: 'refer' };
  const words = norm(query).split(' ').filter(Boolean);
  const items = cat.items.filter((i) => isVisible(i) && (!kind || i.kind === kind)).filter((i) => {
    const hay = norm([i.titleEn, i.bodyEn, i.section ?? '', showHebrew(i) ? `${i.titleHe} ${i.bodyHe}` : ''].join(' '));
    return words.every((w) => hay.includes(w));
  });
  // "לשנות Set-point …": a change word together with a settable field is a request to act, not a question.
  // The field's own name ("… Set Point", "Increase control time") does not count as the change word.
  const q = norm(query);
  const named = cat.items.filter((i) => i.access === 'write' && q.includes(norm(i.titleEn)));
  if (named.length > 0) {
    const rest = named.reduce((acc, i) => acc.replace(norm(i.titleEn), ' '), q);
    if (hasChangeWord(rest)) return { kind: 'refer' };
  }
  return { kind: 'results', items };
}

export const HMI_DOC = 'S2 UNICAL 00340127';  // same label the live mapper builds from source_documents

/** Book pages whose screenshots belong to an item: a panel page covers its pages up to the next section;
 *  a setting field shows the nearest screen at or before its page (§4.7 has one screen every 2–3 pages). */
/** The book screenshots for an item: an explicit list (see screens.ts), or for a panel page every picture up to the next page. */
export function imagePages(cat: HmiCatalog, i: HmiItem): { from: number; to: number; ids?: string[] } | null {
  const ids = ITEM_SCREENS[i.id];
  if (ids) return { from: 1, to: 999, ids };
  if (i.kind === 'page') {
    const next = cat.items.filter((p) => p.kind === 'page' && p.printedPage > i.printedPage).map((p) => p.printedPage).sort((a, b) => a - b)[0];
    return { from: i.printedPage, to: (next ?? i.printedPage + 3) - 1 };
  }
  return null; // no mapped screenshot: show none rather than a guess
}
