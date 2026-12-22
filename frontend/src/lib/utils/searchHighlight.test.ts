import { describe, expect, it } from 'vitest';
import { buildHighlightedSnippet, splitHighlightSegments } from './searchHighlight';

describe('searchHighlight', () => {
  it('highlights case-insensitive matching terms without crashing on regex characters', () => {
    const segments = splitHighlightSegments('Learn Spring Boot (v4) fast', 'spring (v4)');
    expect(segments.filter((s) => s.matched).map((s) => s.text)).toEqual(['Spring', 'v4']);
  });

  it('ignores single-character and operator-only queries', () => {
    expect(splitHighlightSegments('Hello World', '+++ -- a')).toEqual([
      { text: 'Hello World', matched: false },
    ]);
  });

  it('normalizes whitespace and centers long snippets around the first match', () => {
    const prefix = 'Introductory filler text repeated cleanly. '.repeat(4);
    const snippet = `${prefix}MariaDB FULLTEXT inverted index makes search fast.${' trailing note'.repeat(8)}`;
    const segments = buildHighlightedSnippet(snippet, 'fulltext', 90);
    const joined = segments.map((s) => s.text).join('');

    expect(joined.startsWith('…')).toBe(true);
    expect(joined.endsWith('…')).toBe(true);
    expect(segments.some((s) => s.matched && s.text.toLowerCase() === 'fulltext')).toBe(true);
  });
});
