/**
 * Horizontal strips (tab bars, section navs) scroll sideways on phones. Chrome doesn't scroll a focused
 * element into view when even a few pixels of it show, so a keyboard user could land on a tab they can't
 * read (FE-QA-003, WCAG 2.4.11). `revealInStrip` scrolls the nearest sideways-scrolling ancestor just enough;
 * `keepFocusInStrip` is the matching `onFocus` handler (focus events bubble in React).
 */
import type { FocusEvent } from "react";

const MARGIN = 4; // room for the 2 px focus outline and its offset

function sidewaysScroller(el: HTMLElement, stop: HTMLElement | null): HTMLElement | null {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const ox = getComputedStyle(node).overflowX;
    if ((ox === "auto" || ox === "scroll") && node.scrollWidth > node.clientWidth) return node;
    if (node === stop) break;
  }
  return null;
}

export function revealInStrip(el: HTMLElement, stop: HTMLElement | null = null) {
  const strip = sidewaysScroller(el, stop);
  if (!strip) return;
  const e = el.getBoundingClientRect();
  const s = strip.getBoundingClientRect();
  if (e.left - MARGIN < s.left) strip.scrollBy({ left: e.left - MARGIN - s.left });
  else if (e.right + MARGIN > s.right) strip.scrollBy({ left: e.right + MARGIN - s.right });
}

export function keepFocusInStrip(e: FocusEvent<HTMLElement>) {
  if (e.target instanceof HTMLElement) revealInStrip(e.target, e.currentTarget.parentElement);
}
