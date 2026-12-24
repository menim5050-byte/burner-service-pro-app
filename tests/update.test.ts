import { describe, expect, it } from 'vitest';
import { compareVersions } from '../src/data/update';

describe('new version check', () => {
  const page = (h: string) => `<script type="module" crossorigin src="./assets/index-${h}.js"></script>`;
  it('another main file = a new version', () => {
    expect(compareVersions('https://x.io/app/assets/index-AAA_1-b.js', page('CCC'))).toBe('new');
    expect(compareVersions('https://x.io/app/assets/index-AAA_1-b.js', page('AAA_1-b'))).toBe('same');
  });
  it('an error page or a development build is never a new version', () => {
    expect(compareVersions('https://x.io/app/assets/index-A.js', '<h1>Sign in to Wi-Fi</h1>')).toBe('unknown');
    expect(compareVersions('http://localhost/src/main.tsx', page('A'))).toBe('unknown');
  });
});
