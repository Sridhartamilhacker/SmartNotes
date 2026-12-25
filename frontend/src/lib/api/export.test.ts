import { describe, expect, it } from 'vitest';
import { parseContentDispositionFileName } from './pages';

describe('parseContentDispositionFileName', () => {
  it('decodes RFC 5987 UTF-8 filename*', () => {
    const header = `attachment; filename="notes.md"; filename*=UTF-8''My%20Notes.md`;
    expect(parseContentDispositionFileName(header)).toBe('My Notes.md');
  });

  it('parses quoted and unquoted filename values', () => {
    expect(parseContentDispositionFileName('attachment; filename="Sprint Plan.md"')).toBe(
      'Sprint Plan.md',
    );
    expect(parseContentDispositionFileName('attachment; filename=notes.md')).toBe('notes.md');
  });

  it('returns fallback when header is missing or blank', () => {
    expect(parseContentDispositionFileName(null, 'fallback.md')).toBe('fallback.md');
    expect(parseContentDispositionFileName('attachment', 'fallback.md')).toBe('fallback.md');
  });
});
