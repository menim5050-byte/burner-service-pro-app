import { describe, expect, it } from 'vitest';
import { isTrialEmail, parseTrialHash, trialGate } from '../src/data/api';

// Trial link (Meni, 14.12.2026), fail-closed fix after the Codex review: a trial never opens without a known end.
const now = Date.parse('2026-12-18T10:00:00Z');
const later = new Date(now + 5 * 60_000);
const past = new Date(now - 60_000);

describe('trial gate: fail closed', () => {
  it('server answers with an end in the future: opens with a timer', () => {
    expect(trialGate('ok', { ok: true, end: later }, null, true, now)).toEqual({ kind: 'open', end: later });
  });
  it('server answers with an end in the past: closed', () => {
    expect(trialGate('ok', { ok: true, end: past }, null, true, now)).toEqual({ kind: 'over' });
  });
  it('server says trial_expired: closed', () => {
    expect(trialGate('trial_expired', null, later, true, now)).toEqual({ kind: 'over' });
  });
  it('end lookup failed, end saved on the phone: the saved end decides', () => {
    expect(trialGate('ok', { ok: false }, later, true, now)).toEqual({ kind: 'open', end: later });
    expect(trialGate('ok', { ok: false }, past, true, now)).toEqual({ kind: 'over' });
  });
  it('end lookup failed, nothing saved, trial account: does NOT open (the Codex hole)', () => {
    expect(trialGate('ok', { ok: false }, null, true, now)).toEqual({ kind: 'unknown' });
  });
  it('offline entry of a trial account with nothing saved: does not open', () => {
    expect(trialGate('offline', null, null, true, now)).toEqual({ kind: 'unknown' });
  });
  it('trial account but the server gives no end: does not open', () => {
    expect(trialGate('ok', { ok: true, end: null }, null, true, now)).toEqual({ kind: 'unknown' });
  });
  it('regular customer: unchanged, opens without a timer even if the lookup failed', () => {
    expect(trialGate('ok', { ok: true, end: null }, null, false, now)).toEqual({ kind: 'open', end: null });
    expect(trialGate('ok', { ok: false }, null, false, now)).toEqual({ kind: 'open', end: null });
    expect(trialGate('offline', null, null, false, now)).toEqual({ kind: 'open', end: null });
  });
});

describe('trial link parts', () => {
  it('recognises trial accounts by their user name only', () => {
    expect(isTrialEmail('trial-7ecd042bd0@customers.example.com')).toBe(true);
    expect(isTrialEmail('plant-a@customers.example.com')).toBe(false);
    expect(isTrialEmail('trial-xyz@customers.example.com')).toBe(false);
    expect(isTrialEmail(undefined)).toBe(false);
  });
  it('reads the link without changing anything (safe to call twice, StrictMode)', () => {
    const h = '#trial=trial-0123456789.' + 'a'.repeat(32);
    expect(parseTrialHash(h)).toEqual({ username: 'trial-0123456789', password: 'a'.repeat(32) });
    expect(parseTrialHash(h)).toEqual(parseTrialHash(h));
    expect(parseTrialHash('#trial=bad')).toBeNull();
    expect(parseTrialHash('')).toBeNull();
  });
});

describe('super password answers (Meni 18.12)', () => {
  it('maps the server answers', async () => {
    const { masterAnswer } = await import('../src/data/api');
    expect(masterAnswer('ok')).toBe('ok');
    expect(masterAnswer('master_wrong')).toBe('wrong');
    expect(masterAnswer('master_locked')).toBe('locked');
    expect(masterAnswer('other_device')).toBe('other_device');
    expect(masterAnswer('blocked')).toBe('blocked');
    expect(masterAnswer('not_customer')).toBe('blocked');
    expect(masterAnswer('trial_expired')).toBe('blocked');
    expect(masterAnswer('needs_master')).toBe('error');
    expect(masterAnswer(null)).toBe('error');
  });
});
