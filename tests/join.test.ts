import { describe, expect, it } from 'vitest';
import { emailUsername, isOwnerEmail, makeCustomerPassword, parseJoinHash, parseLinkHash } from '../src/data/api';

// Personal customer link and e-mail sign-in (Meni, 24.12.2026).
describe('e-mail to user name', () => {
  it('matches the database formula and ignores case and spaces', async () => {
    const expected = 'm-5b1b3d63023636fb9e28722c';   // sha-256 of the lower-case address, first 24 hex
    expect(await emailUsername('  David@Example.org ')).toBe(expected);
    expect(expected).toMatch(/^[a-z0-9][a-z0-9._-]{1,29}$/);   // allowed by customers.username
  });
});

describe('owner phone', () => {
  it('only the real address of the owner counts as the owner', () => {
    expect(isOwnerEmail('owner@example.org')).toBe(true);
    for (const e of [`m-${'a1'.repeat(12)}@customers.example.com`, 'trial-0123456789@customers.example.com', 'field.technician@example.com', '', null, undefined]) expect(isOwnerEmail(e)).toBe(false);
  });
});

describe('personal link', () => {
  const user = `m-${'a1'.repeat(12)}`;
  it('generated password fits the link', () => {
    for (let i = 0; i < 200; i++) {
      const pw = makeCustomerPassword();
      expect(pw).toMatch(/^[a-hjkmnp-z2-9]{10}$/);
      expect(parseJoinHash(`#join=${user}.${pw}`)).toEqual({ username: user, password: pw });
    }
  });
  it('tells a personal link from a trial link and refuses anything else', () => {
    expect(parseLinkHash(`#join=${user}.abcde23456`)?.kind).toBe('join');
    expect(parseLinkHash(`#trial=trial-0123456789.${'0f'.repeat(16)}`)?.kind).toBe('trial');
    expect(parseLinkHash(`#join=someone.abcde23456`)).toBeNull();
    expect(parseLinkHash('#type=recovery&access_token=x')).toBeNull();
    expect(parseLinkHash('')).toBeNull();
  });
});
