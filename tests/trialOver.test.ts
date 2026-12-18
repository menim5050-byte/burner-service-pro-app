import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearTrialOver, markTrialOver, trialOverMarked } from '../src/data/api';

// After a trial ends, the "about" window stays on the phone after a reload (Meni 18.12).
const store = new Map<string, string>();
const fake = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } };
const g = globalThis as unknown as { localStorage?: unknown };
let had: unknown;

describe('trial-ended mark on the phone', () => {
  beforeEach(() => { had = g.localStorage; g.localStorage = fake; store.clear(); });
  afterEach(() => { g.localStorage = had; });
  it('is not set on a fresh phone', () => { expect(trialOverMarked()).toBe(''); });
  it('stays after it is set (a reload reads it again)', () => { markTrialOver(); expect(trialOverMarked()).toBe('over'); });
  it('an invalid link keeps its own wording after a reload', () => { markTrialOver('invalid'); expect(trialOverMarked()).toBe('invalid'); });
  it('an old or unknown value counts as not set', () => { store.set('bsp-trial-over', '1'); expect(trialOverMarked()).toBe(''); });
  it('is gone after "I have a user name" or a new trial link', () => { markTrialOver(); clearTrialOver(); expect(trialOverMarked()).toBe(''); });
  it('no storage on the phone: no crash, not set', () => { g.localStorage = undefined; expect(() => markTrialOver()).not.toThrow(); expect(trialOverMarked()).toBe(''); });
});
