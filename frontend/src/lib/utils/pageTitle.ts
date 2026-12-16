export interface ParsedPageTitle {
  icon: string | null;
  text: string;
}

const EMOJI_CHAR_RE = /\p{Extended_Pictographic}/u;

/**
 * Splits a leading emoji grapheme from a page title so the UI can render it
 * in the clickable page-icon slot while storing a single canonical title string.
 */
export function parsePageTitle(rawTitle: string): ParsedPageTitle {
  const trimmed = rawTitle.trimStart();
  if (!trimmed) {
    return { icon: null, text: '' };
  }

  let firstGrapheme = '';
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    const first = segmenter.segment(trimmed)[Symbol.iterator]().next();
    if (!first.done && first.value) {
      firstGrapheme = first.value.segment;
    }
  } else {
    firstGrapheme = Array.from(trimmed)[0] ?? '';
  }

  if (firstGrapheme && EMOJI_CHAR_RE.test(firstGrapheme)) {
    const rest = trimmed.slice(firstGrapheme.length).trimStart();
    return { icon: firstGrapheme, text: rest };
  }

  return { icon: null, text: rawTitle };
}

/**
 * Combines an optional leading emoji and title text into the canonical title string
 * persisted by the backend.
 */
export function composePageTitle(icon: string | null, text: string): string {
  const cleanText = text.trim();
  if (icon && cleanText) {
    return `${icon} ${cleanText}`;
  }
  if (icon) {
    return icon;
  }
  return cleanText || 'Untitled';
}
