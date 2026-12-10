// Stage 4 (Meni, 10.12.2026): photos and video from the phone. Everything is shrunk ON THE PHONE before it is sent:
// a photo becomes one JPEG (longest side 1280 px), a video becomes up to 6 stills taken at even times. Nothing is
// stored on the server (not in the question log either).
export interface AskImage { media_type: 'image/jpeg'; data: string; label: string }
export const MAX_IMAGES = 6;
const PHOTO_SIDE = 1280;
const STILL_SIDE = 960;

function toJpeg(src: CanvasImageSource, w: number, h: number, side: number): string {
  const k = Math.min(1, side / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8).split(',')[1] ?? '';
}

export async function photoToImage(file: File, label: string): Promise<AskImage> {
  const bmp = await createImageBitmap(file);
  try { return { media_type: 'image/jpeg', data: toJpeg(bmp, bmp.width, bmp.height, PHOTO_SIDE), label }; } finally { bmp.close(); }
}

/** Even times over the clip, skipping the very first and last 3% (black frames). Seconds, one decimal. */
export function stillTimes(duration: number, n: number): number[] {
  if (!(duration > 0) || n < 1) return [];
  const a = duration * 0.03; const b = duration * 0.97;
  if (n === 1) return [Math.round(((a + b) / 2) * 10) / 10];
  return Array.from({ length: n }, (_, i) => Math.round((a + ((b - a) * i) / (n - 1)) * 10) / 10);
}

/** Some phones never fire a video event for a clip they cannot decode: stop waiting after a few seconds. */
function within<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, bad) => setTimeout(() => bad(new Error('timeout')), ms))]);
}

export async function videoToStills(file: File, n: number, labelOf: (t: number) => string): Promise<AskImage[]> {
  const url = URL.createObjectURL(file);
  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
  try {
    v.load();
    await within(new Promise<void>((ok, bad) => { v.onloadeddata = () => ok(); v.onerror = () => bad(new Error('video')); }), 10_000);
    const out: AskImage[] = [];
    for (const t of stillTimes(v.duration, n)) {
      await within(new Promise<void>((ok, bad) => { v.onseeked = () => ok(); v.onerror = () => bad(new Error('video')); v.currentTime = t; }), 6_000);
      out.push({ media_type: 'image/jpeg', data: toJpeg(v, v.videoWidth, v.videoHeight, STILL_SIDE), label: labelOf(t) });
    }
    return out;
  } finally { URL.revokeObjectURL(url); v.removeAttribute('src'); v.load(); }
}
