// Is a newer version of the app on the site? The page names its main file with a hash, so another name = another version.
const MAIN = /assets\/index-[\w-]+\.js/;

export type UpdateState = 'new' | 'same' | 'unknown';

/** Unknown (no signal, an error page, a development build) never counts as a new version. */
export function compareVersions(running: string, page: string): UpdateState {
  const a = MAIN.exec(running)?.[0]; const b = MAIN.exec(page)?.[0];
  return !a || !b ? 'unknown' : a === b ? 'same' : 'new';
}

export async function checkUpdate(): Promise<UpdateState> {
  try {
    const running = Array.from(document.scripts, (s) => s.src).join(' ');
    const res = await fetch('./', { cache: 'no-store', signal: AbortSignal.timeout(8_000) });
    return res.ok ? compareVersions(running, await res.text()) : 'unknown';
  } catch { return 'unknown'; }
}
