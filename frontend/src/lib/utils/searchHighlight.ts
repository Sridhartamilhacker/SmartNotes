export interface HighlightSegment {
  text: string;
  matched: boolean;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractQueryTerms(query: string): string[] {
  const cleaned = query
    .replace(/[+\-@<>()~*"\\]/g, ' ')
    .trim();
  if (!cleaned) return [];

  const unique = new Set<string>();
  for (const raw of cleaned.split(/\s+/)) {
    const term = raw.trim();
    if (term.length >= 2) unique.add(term);
  }
  return [...unique].sort((a, b) => b.length - a.length);
}

/** Splits text into plain and matched segments for safe declarative highlight rendering. */
export function splitHighlightSegments(text: string, query: string): HighlightSegment[] {
  if (!text) return [];
  const terms = extractQueryTerms(query);
  if (terms.length === 0) return [{ text, matched: false }];

  const pattern = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi');
  const parts = text.split(pattern);
  const lowerTerms = new Set(terms.map((t) => t.toLowerCase()));

  return parts
    .filter((part) => part.length > 0)
    .map((part) => ({
      text: part,
      matched: lowerTerms.has(part.toLowerCase()),
    }));
}

/**
 * Normalizes whitespace in a snippet, centers the preview window around the first
 * matched keyword when longer than `maxLength`, and returns highlightable segments.
 */
export function buildHighlightedSnippet(
  rawSnippet: string,
  query: string,
  maxLength = 140,
): HighlightSegment[] {
  const normalized = (rawSnippet ?? '').replace(/\s+/g, ' ').trim();
  if (!normalized) return [];

  if (normalized.length <= maxLength) {
    return splitHighlightSegments(normalized, query);
  }

  const terms = extractQueryTerms(query);
  const lower = normalized.toLowerCase();
  let firstMatchIdx = -1;

  for (const term of terms) {
    const idx = lower.indexOf(term.toLowerCase());
    if (idx !== -1 && (firstMatchIdx === -1 || idx < firstMatchIdx)) {
      firstMatchIdx = idx;
    }
  }

  let start = 0;
  if (firstMatchIdx > 0) {
    start = Math.max(0, firstMatchIdx - Math.floor(maxLength * 0.35));
    if (start + maxLength > normalized.length) {
      start = Math.max(0, normalized.length - maxLength);
    }
  }

  let slice = normalized.slice(start, start + maxLength).trim();
  if (start > 0) slice = `…${slice}`;
  if (start + maxLength < normalized.length) slice = `${slice}…`;

  return splitHighlightSegments(slice, query);
}
