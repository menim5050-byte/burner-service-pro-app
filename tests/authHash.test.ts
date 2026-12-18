import { describe, expect, it } from 'vitest';
import { readAuthHash } from '../src/data/authHash';

describe('readAuthHash (owner reset link, Meni 18.12)', () => {
  it('sees a password-reset landing', () => {
    expect(readAuthHash('#access_token=x&expires_in=3600&refresh_token=y&token_type=bearer&type=recovery')).toEqual({ recovery: true, linkError: false });
  });
  it('sees an expired link', () => {
    expect(readAuthHash('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid')).toEqual({ recovery: false, linkError: true });
  });
  it('ignores a trial link and an empty hash', () => {
    expect(readAuthHash('#trial=trial-abc.0123')).toEqual({ recovery: false, linkError: false });
    expect(readAuthHash('')).toEqual({ recovery: false, linkError: false });
  });
  it('does not match a look-alike type', () => {
    expect(readAuthHash('#type=recoveryX')).toEqual({ recovery: false, linkError: false });
  });
  it('needs a token, not only the word recovery (code-doctor 18.12)', () => {
    expect(readAuthHash('#type=recovery')).toEqual({ recovery: false, linkError: false });
  });
});
