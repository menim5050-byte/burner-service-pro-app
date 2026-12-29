import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Meni 29.12.2026: two phones on one account. Leaving one phone must not close the other.
const calls: unknown[] = [];
let fail = false;
let during: (() => void) | null = null;
const token = (id: string, n = 1) => JSON.stringify({ access_token: `h.${btoa(JSON.stringify({ session_id: id, n }))}.s` });
vi.mock('../src/data/client', () => ({
  isDemoMode: false,
  supabase: { auth: { signOut: async (o: unknown) => { calls.push(o); during?.(); if (fail) throw new Error('Failed to fetch'); return { error: null }; } } },
}));
import * as api from '../src/data/api';

const store: Record<string, string> = {};
const fake = Object.create({
  getItem: (k: string) => store[k] ?? null, removeItem: (k: string) => { delete store[k]; delete fake[k]; }, key: (i: number) => Object.keys(store)[i] ?? null,
}) as Record<string, unknown>;
Object.defineProperty(fake, 'length', { get: () => Object.keys(store).length, enumerable: false });
const put = (k: string, v = 'x') => { store[k] = v; fake[k] = v; };
const g = globalThis as unknown as { localStorage?: unknown };
let had: unknown;

describe('sign-out on one phone', () => {
  beforeEach(() => { had = g.localStorage; g.localStorage = fake; calls.length = 0; fail = false; during = null; for (const k of Object.keys(store)) { delete store[k]; delete fake[k]; } put('sb-abc-auth-token', token('A')); put('bsp-cache-v2:u:units'); put('other'); });
  afterEach(() => { g.localStorage = had; });
  it('asks the server to close only this sign-in', async () => {
    await api.signOutHere();
    expect(calls).toEqual([{ scope: 'local' }]);
    expect(Object.keys(store)).toEqual(['other']);
  });
  it('clears this phone also when the server cannot be reached', async () => {
    fail = true;
    await api.signOutHere();
    expect(Object.keys(store)).toEqual(['other']);
  });
  it('a new sign-in made while the old one closes stays', async () => {
    during = () => put('sb-abc-auth-token', token('B'));
    await api.signOutHere();
    expect(store['sb-abc-auth-token']).toBe(token('B'));
  });
  it('the same sign-in, renewed while closing, is removed', async () => {
    fail = true; during = () => put('sb-abc-auth-token', token('A', 2));
    await api.signOutHere();
    expect(Object.keys(store)).toEqual(['other']);
  });
  it('knows when this phone itself is leaving', async () => {
    let seen = false; during = () => { seen = api.isLeavingHere(); };
    expect(api.isLeavingHere()).toBe(false);
    await api.signOutHere();
    expect(seen).toBe(true); expect(api.isLeavingHere()).toBe(false);
  });
  it('no sign-out for all phones exists', () => { expect('signOut' in api).toBe(false); });
});
