// Panel screenshots from the boiler book (S2), served as static files with the site (Meni, 7.12.2026:
// the manufacturer publishes the book). Index: public/hmi-images/index.json.
import type { HmiImage } from './types';

interface Entry { id: string; page: number; width: number; height: number; file: string }
let index: Promise<Entry[]> | null = null;
const base = () => import.meta.env.BASE_URL ?? './';

export function loadHmiImages(from: number, to: number): Promise<HmiImage[]> {
  index ??= fetch(`${base()}hmi-images/index.json`).then((r) => {
    if (!r.ok) throw new Error(`index ${r.status}`);
    return r.json() as Promise<{ images: Entry[] }>;
  }).then((d) => d.images).catch((e) => { index = null; throw e; });
  return index.then((all) => all.filter((m) => m.page >= from && m.page <= to)
    .map((m) => ({ id: m.id, printedPage: m.page, pdfPage: m.page, width: m.width, height: m.height, src: `${base()}${m.file}` })));
}
