// The text blocks of the screen, in reading order, taken from what is really shown (closed windows are not read).
import { langOf } from './text';

export interface Block { text: string; lang: 'he' | 'en'; range: Range }

/** Not content: typing fields, tabs, enlarged pictures, and everything marked data-noread. */
const SKIP = 'script,style,svg,img,input,textarea,select,nav,[role=tab],[role=dialog],[aria-hidden=true],[data-noread]';

export function readBlocks(root: HTMLElement): Block[] {
  const out: Block[] = [];
  let text = ''; let first: Node | null = null; let last: Node | null = null;
  const flush = () => {
    const t = text.replace(/[^\S\n]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
    if (first && last && /[\p{L}\p{N}]/u.test(t)) {
      const range = document.createRange(); range.setStartBefore(first); range.setEndAfter(last);
      out.push({ text: t, lang: langOf(t), range });
    }
    text = ''; first = last = null;
  };
  const add = (n: Node, t: string) => { text += t; if (t.trim()) { first ??= n; last = n; } };
  const walk = (el: Element) => {
    if (el.matches(SKIP)) return;
    const css = getComputedStyle(el);
    if (css.display === 'none' || css.visibility === 'hidden') return;
    const own = css.display !== 'contents' && !css.display.startsWith('inline');
    if (own) flush();
    const say = el.getAttribute('data-say');
    if (say) { add(el, say); if (own) flush(); return; }
    // The number a list shows is written on the screen but is not part of the page text.
    if (css.display === 'list-item' && css.listStyleType === 'decimal' && el.parentElement) add(el, `${[...el.parentElement.children].indexOf(el) + 1}. `);
    const keepLines = css.whiteSpace.startsWith('pre');
    const closed = el instanceof HTMLDetailsElement && !el.open;
    for (const c of el.childNodes) {
      if (c.nodeType === Node.TEXT_NODE) add(c, keepLines ? c.nodeValue ?? '' : (c.nodeValue ?? '').replace(/\s+/g, ' '));
      else if (c instanceof Element && (!closed || c.tagName === 'SUMMARY')) { if (c.tagName === 'BR') text += '\n'; else walk(c); }
    }
    if (own) flush();
  };
  walk(root);
  return out;
}
