import { describe, expect, it } from 'vitest';
import { composeCodeBlock, parseCodeBlock, parseInlineSegments } from './inlineFormat';
import { parseMarkdownToBlocks } from './markdownBlocks';
import { detectSlashQuery, filterSlashCommands, stripSlashToken } from './slashCommand';

describe('inlineFormat', () => {
  it('parses bold, italic, strike, code, and formula segments', () => {
    const segs = parseInlineSegments('Hello **world** *hi* ~~old~~ `x` $a+b$');
    expect(segs.find((s) => s.text === 'world')?.bold).toBe(true);
    expect(segs.find((s) => s.text === 'hi')?.italic).toBe(true);
    expect(segs.find((s) => s.text === 'old')?.strike).toBe(true);
    expect(segs.find((s) => s.text === 'x')?.code).toBe(true);
    expect(segs.find((s) => s.text === 'a+b')?.formula).toBe(true);
  });

  it('round-trips fenced code block language metadata', () => {
    const composed = composeCodeBlock('TypeScript', 'const x = 1;');
    expect(composed).toBe('```typescript\nconst x = 1;\n```');
    expect(parseCodeBlock(composed)).toEqual({ language: 'typescript', code: 'const x = 1;' });
  });
});

describe('markdownBlocks', () => {
  it('splits headings, fenced code, and paragraphs', () => {
    const blocks = parseMarkdownToBlocks('# Title\n\nParagraph text\n\n```sql\nSELECT 1;\n```');
    expect(blocks.map((b) => b.type)).toEqual(['H1', 'TEXT', 'CODE']);
    expect(blocks[0].content).toBe('Title');
    expect(blocks[2].content).toContain('SELECT 1;');
  });
});

describe('slashCommand', () => {
  it('detects and strips slash queries at caret', () => {
    const match = detectSlashQuery('hello /h2', 9);
    expect(match).toEqual({ slashIndex: 6, query: 'h2' });
    expect(stripSlashToken('hello /h2', match!)).toBe('hello ');
    expect(filterSlashCommands('h2').map((c) => c.type)).toContain('H2');
  });
});
