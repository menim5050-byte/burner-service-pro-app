// Raw code parsing (Gate 2, section 3). The raw text is never changed here.
// Allowed normalisation: trim and upper-case only. The prefix letter and leading zeros are never removed.
// S3 §10.4 lists 3-digit codes. The display shows them as H### (e.g. H004, H010) and, for some codes, S### (S013, S121...).
// The meaning of the H/S letter is not explained in the manual, so S### is matched only through approved aliases.

import { codesInQuestion, freeNumbers, sCodes, tidy } from './query';

export type ParseResult =
  | { kind: 'empty' }
  | { kind: 'direct'; code: string } // P3: exactly H or S + 3 digits
  | { kind: 'suggestion'; code: string; extraText: boolean } // P4/P5: needs the user's confirmation
  | { kind: 'multiple'; codes: string[] }; // P6

const DIRECT = /^[HS]\d{3}$/;
const WITH_PREFIX = /(?<![\p{L}\d])H[\s.:־-]{0,2}(\d{1,3})(?![\da-z])/giu;
const DIGITS_ONLY = /(?<![\p{L}\d])(\d{1,3})(?!\d)/gu;

export function isCanonicalCode(code: string): boolean {
  return DIRECT.test(code);
}

function toSuggestion(digits: string): string {
  return 'H' + digits.padStart(3, '0');
}

export function parseCode(rawText: string): ParseResult {
  const trimmed = rawText.trim();
  if (trimmed === '') return { kind: 'empty' };

  const upper = trimmed.toUpperCase();
  if (DIRECT.test(upper)) return { kind: 'direct', code: upper };

  // Prefer tokens that carry the prefix; numbers without a prefix are considered only when there is none, and never a
  // boiler number, a flame intensity or another measurement (Meni, 29.12.2026).
  const clean = tidy(trimmed).toUpperCase();
  const prefixed = clean.search(WITH_PREFIX) >= 0 ? codesInQuestion(trimmed) : [];
  const s = prefixed.length ? [] : sCodes(upper);
  if (s.length > 1) return { kind: 'multiple', codes: s };
  if (s.length) return { kind: 'suggestion', code: s[0]!, extraText: true };
  const candidates = prefixed.length > 0 ? prefixed : freeNumbers(trimmed).map(toSuggestion);
  const distinct = [...new Set(candidates)];

  if (distinct.length === 0) return { kind: 'empty' };
  if (distinct.length > 1) return { kind: 'multiple', codes: distinct };

  const code = distinct[0] as string;
  const extraText = clean.replace(WITH_PREFIX, '').replace(DIGITS_ONLY, '').trim() !== '';
  return { kind: 'suggestion', code, extraText };
}
