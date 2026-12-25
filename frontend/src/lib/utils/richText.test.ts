import { describe, expect, it } from 'vitest';
import {
  composeCodeBlock,
  getCalloutTitleProperty,
  getImageAltProperty,
  getTodoCheckedProperty,
  parseCodeBlock,
  parseInlineSegments,
  withCalloutTitleProperty,
  withCodeLanguageProperty,
  withImageAltProperty,
  withTodoCheckedProperty,
} from './inlineFormat';
import { parseMarkdownTable, parseMarkdownToBlocks } from './markdownBlocks';
import {
  BLOCK_TYPE_LABELS,
  SLASH_COMMANDS,
  detectSlashQuery,
  filterSlashCommands,
  isRichTextBlockType,
  stripSlashToken,
} from './slashCommand';
import type { BlockType } from '../api/pages';

const ALL_BLOCK_TYPES: BlockType[] = [
  'TEXT',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'BULLETED_LIST',
  'NUMBERED_LIST',
  'TODO',
  'QUOTE',
  'CALLOUT',
  'CODE',
  'DIVIDER',
  'TABLE',
  'IMAGE',
];

describe('inlineFormat', () => {
  it('parses bold, italic, strike, code, and formula segments', () => {
    const segs = parseInlineSegments('Hello **world** *hi* ~~old~~ `x` $a+b$');
    expect(segs.find((s) => s.text === 'world')?.bold).toBe(true);
    expect(segs.find((s) => s.text === 'hi')?.italic).toBe(true);
    expect(segs.find((s) => s.text === 'old')?.strike).toBe(true);
    expect(segs.find((s) => s.text === 'x')?.code).toBe(true);
    expect(segs.find((s) => s.text === 'a+b')?.formula).toBe(true);
  });

  it('prefers properties.language and still unwraps legacy fenced code blocks', () => {
    expect(parseCodeBlock('const x = 1;', { language: 'TypeScript' })).toEqual({
      language: 'typescript',
      code: 'const x = 1;',
    });

    const composed = composeCodeBlock('TypeScript', 'const x = 1;');
    expect(composed).toBe('```typescript\nconst x = 1;\n```');
    expect(parseCodeBlock(composed)).toEqual({ language: 'typescript', code: 'const x = 1;' });
    expect(parseCodeBlock(composed, { language: 'javascript' })).toEqual({
      language: 'javascript',
      code: 'const x = 1;',
    });
  });

  it('updates and clears language, alt, title, and todo checked properties cleanly', () => {
    expect(withCodeLanguageProperty({ alt: 'demo' }, 'Java')).toEqual({
      alt: 'demo',
      language: 'java',
    });
    expect(withCodeLanguageProperty({ language: 'java' }, null)).toEqual({});

    expect(getImageAltProperty({ alt: ' Diagram ' })).toBe('Diagram');
    expect(withImageAltProperty({ width: 100 }, 'Cover')).toEqual({ width: 100, alt: 'Cover' });
    expect(withImageAltProperty({ alt: 'Cover' }, '')).toEqual({});

    expect(getCalloutTitleProperty({ title: ' Note ' })).toBe('Note');
    expect(withCalloutTitleProperty({ icon: 'info' }, 'Heads up')).toEqual({
      icon: 'info',
      title: 'Heads up',
    });
    expect(withCalloutTitleProperty({ title: 'Heads up' }, '   ')).toEqual({});

    expect(getTodoCheckedProperty(null)).toBe(false);
    expect(getTodoCheckedProperty({ checked: true })).toBe(true);
    expect(withTodoCheckedProperty({ note: 'x' }, true)).toEqual({ note: 'x', checked: true });
    expect(withTodoCheckedProperty({ checked: true }, false)).toEqual({ checked: false });
  });
});

describe('markdownBlocks', () => {
  it('splits headings, raw CODE content with language property, and paragraphs', () => {
    const blocks = parseMarkdownToBlocks('# Title\n\nParagraph text\n\n```sql\nSELECT 1;\n```');
    expect(blocks.map((b) => b.type)).toEqual(['H1', 'TEXT', 'CODE']);
    expect(blocks[0].content).toBe('Title');
    expect(blocks[2].content).toBe('SELECT 1;');
    expect(blocks[2].properties).toEqual({ language: 'sql' });
  });

  it('maps H6, lists, TODO, QUOTE, DIVIDER, TABLE, and IMAGE with alt to native block types', () => {
    const md = [
      '###### Small Heading',
      '- [ ] Pending task',
      '* [x] Done task',
      '- Bullet item',
      '+ Another bullet',
      '1. First item',
      '2. Second item',
      '> Quoted line 1',
      '> Quoted line 2',
      '---',
      '| Name | Role |',
      '| --- | --- |',
      '| Ada | Dev |',
      '![Architecture diagram](https://example.com/arch.png)',
    ].join('\n');

    const blocks = parseMarkdownToBlocks(md);
    expect(blocks).toEqual([
      { type: 'H6', content: 'Small Heading' },
      { type: 'TODO', content: 'Pending task', properties: { checked: false } },
      { type: 'TODO', content: 'Done task', properties: { checked: true } },
      { type: 'BULLETED_LIST', content: 'Bullet item' },
      { type: 'BULLETED_LIST', content: 'Another bullet' },
      { type: 'NUMBERED_LIST', content: 'First item' },
      { type: 'NUMBERED_LIST', content: 'Second item' },
      { type: 'QUOTE', content: 'Quoted line 1\nQuoted line 2' },
      { type: 'DIVIDER', content: '---' },
      { type: 'TABLE', content: '| Name | Role |\n| --- | --- |\n| Ada | Dev |' },
      {
        type: 'IMAGE',
        content: 'https://example.com/arch.png',
        properties: { alt: 'Architecture diagram' },
      },
    ]);
  });

  it('parses GFM pipe tables and rejects invalid table content', () => {
    expect(parseMarkdownTable('| Col A | Col B |\n| :--- | ---: |\n| 1 | 2 |\n| 3 |')).toEqual({
      headers: ['Col A', 'Col B'],
      rows: [
        ['1', '2'],
        ['3', ''],
      ],
    });
    expect(parseMarkdownTable('just plain text')).toBeNull();
    expect(parseMarkdownTable('---')).toBeNull();
  });
});

describe('slashCommand', () => {
  it('detects and strips slash queries at caret', () => {
    const match = detectSlashQuery('hello /h2', 9);
    expect(match).toEqual({ slashIndex: 6, query: 'h2' });
    expect(stripSlashToken('hello /h2', match!)).toBe('hello ');
    expect(filterSlashCommands('h2').map((c) => c.type)).toContain('H2');
  });

  it('covers all 16 backend BlockType values with labels, commands, and rich-text classification', () => {
    expect(SLASH_COMMANDS).toHaveLength(16);
    expect(SLASH_COMMANDS.map((c) => c.type)).toEqual(ALL_BLOCK_TYPES);
    expect(Object.keys(BLOCK_TYPE_LABELS)).toHaveLength(16);

    for (const type of ALL_BLOCK_TYPES) {
      expect(BLOCK_TYPE_LABELS[type].length).toBeGreaterThan(0);
    }

    expect(filterSlashCommands('hr').map((c) => c.type)).toContain('DIVIDER');
    expect(filterSlashCommands('task').map((c) => c.type)).toContain('TODO');
    expect(filterSlashCommands('ul').map((c) => c.type)).toContain('BULLETED_LIST');
    expect(filterSlashCommands('ol').map((c) => c.type)).toContain('NUMBERED_LIST');
    expect(filterSlashCommands('note').map((c) => c.type)).toContain('CALLOUT');
    expect(filterSlashCommands('h6').map((c) => c.type)).toContain('H6');
    expect(filterSlashCommands('table').map((c) => c.type)).toContain('TABLE');

    expect(isRichTextBlockType('CODE')).toBe(false);
    expect(isRichTextBlockType('IMAGE')).toBe(false);
    expect(isRichTextBlockType('DIVIDER')).toBe(false);
    expect(isRichTextBlockType('TABLE')).toBe(false);
    expect(isRichTextBlockType('TEXT')).toBe(true);
    expect(isRichTextBlockType('H6')).toBe(true);
    expect(isRichTextBlockType('TODO')).toBe(true);
    expect(isRichTextBlockType('QUOTE')).toBe(true);
    expect(isRichTextBlockType('CALLOUT')).toBe(true);
  });
});
