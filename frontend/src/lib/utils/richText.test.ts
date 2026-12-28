import { describe, expect, it } from 'vitest';
import {
  ALLOWED_BLOCK_PROPERTY_KEYS,
  MAX_CALLOUT_TITLE_LENGTH,
  MAX_CODE_LANGUAGE_LENGTH,
  MAX_IMAGE_ALT_LENGTH,
  composeCodeBlock,
  getCalloutTitleProperty,
  getImageAltProperty,
  getTodoCheckedProperty,
  parseCodeBlock,
  parseInlineSegments,
  resolveBlockPropertiesForCommit,
  sanitizeBlockPropertiesForType,
  withCalloutTitleProperty,
  withCodeLanguageProperty,
  withImageAltProperty,
  withTodoCheckedProperty,
} from './inlineFormat';
import { parseMarkdownTable, parseMarkdownToBlocks } from './markdownBlocks';
import {
  DEFAULT_COL_WIDTH,
  MAX_COL_WIDTH,
  MAX_ROW_HEIGHT,
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
  MIN_COL_WIDTH,
  MIN_ROW_HEIGHT,
  parseTableContent,
} from './tableModel';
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

  it('clamps string property lengths in with*Property helpers', () => {
    const longLang = '  ' + 'TS'.repeat(25) + '  ';
    expect(withCodeLanguageProperty({}, longLang)).toEqual({
      language: 'ts'.repeat(MAX_CODE_LANGUAGE_LENGTH / 2),
    });
    expect(withImageAltProperty({}, 'a'.repeat(300)).alt).toHaveLength(MAX_IMAGE_ALT_LENGTH);
    expect(withCalloutTitleProperty({}, 'b'.repeat(90)).title).toHaveLength(MAX_CALLOUT_TITLE_LENGTH);
  });

  it('sanitizes properties strictly for all 16 BlockType values', () => {
    const noisyProps = {
      checked: true,
      language: '  TypeScript  ',
      alt: '  Diagram  ',
      title: '  Heads up  ',
      columnWidths: [10, 1200, 'bad', NaN, Infinity, ...Array<number>(25).fill(200)],
      rowHeights: [5, 900, null, ...Array<number>(25).fill(50)],
      hasHeaderRow: false,
      unknownKey: 'drop-me',
    };

    const noPropTypes: BlockType[] = [
      'TEXT',
      'H1',
      'H2',
      'H3',
      'H4',
      'H5',
      'H6',
      'BULLETED_LIST',
      'NUMBERED_LIST',
      'QUOTE',
      'DIVIDER',
    ];
    expect(Object.keys(ALLOWED_BLOCK_PROPERTY_KEYS)).toHaveLength(16);
    for (const type of noPropTypes) {
      expect(ALLOWED_BLOCK_PROPERTY_KEYS[type]).toEqual([]);
      expect(sanitizeBlockPropertiesForType(type, noisyProps)).toEqual({});
    }

    expect(sanitizeBlockPropertiesForType('TODO', noisyProps)).toEqual({ checked: true });
    expect(sanitizeBlockPropertiesForType('TODO', { checked: 'yes' })).toEqual({});

    expect(sanitizeBlockPropertiesForType('CODE', noisyProps)).toEqual({ language: 'typescript' });
    expect(sanitizeBlockPropertiesForType('CODE', { language: 'x'.repeat(50) })).toEqual({
      language: 'x'.repeat(MAX_CODE_LANGUAGE_LENGTH),
    });
    expect(sanitizeBlockPropertiesForType('CODE', { language: '   ' })).toEqual({});

    expect(sanitizeBlockPropertiesForType('IMAGE', noisyProps)).toEqual({ alt: 'Diagram' });
    expect(sanitizeBlockPropertiesForType('IMAGE', { alt: 'y'.repeat(300) })).toEqual({
      alt: 'y'.repeat(MAX_IMAGE_ALT_LENGTH),
    });

    expect(sanitizeBlockPropertiesForType('CALLOUT', noisyProps)).toEqual({ title: 'Heads up' });
    expect(sanitizeBlockPropertiesForType('CALLOUT', { title: 'z'.repeat(80) })).toEqual({
      title: 'z'.repeat(MAX_CALLOUT_TITLE_LENGTH),
    });

    const sanitizedTable = sanitizeBlockPropertiesForType('TABLE', noisyProps);
    expect(sanitizedTable.hasHeaderRow).toBe(false);
    expect(sanitizedTable.columnWidths).toHaveLength(MAX_TABLE_COLUMNS);
    expect((sanitizedTable.columnWidths as number[])[0]).toBe(MIN_COL_WIDTH);
    expect((sanitizedTable.columnWidths as number[])[1]).toBe(MAX_COL_WIDTH);
    expect(sanitizedTable.rowHeights).toHaveLength(MAX_TABLE_ROWS);
    expect((sanitizedTable.rowHeights as number[])[0]).toBe(MIN_ROW_HEIGHT);
    expect((sanitizedTable.rowHeights as number[])[1]).toBe(MAX_ROW_HEIGHT);
    expect(Object.keys(sanitizedTable).sort()).toEqual([
      'columnWidths',
      'hasHeaderRow',
      'rowHeights',
    ]);
    expect(
      sanitizeBlockPropertiesForType('TABLE', {
        columnWidths: [NaN, 'nope'],
        rowHeights: [Infinity],
        hasHeaderRow: 'true',
      }),
    ).toEqual({});
  });

  it('resolves BlockEditor commit properties and emits {} to clear stale keys on edit', () => {
    expect(
      resolveBlockPropertiesForCommit({
        mode: 'edit',
        submittedType: 'TEXT',
        initialProperties: { checked: true },
      }),
    ).toEqual({});
    expect(
      resolveBlockPropertiesForCommit({
        mode: 'edit',
        submittedType: 'DIVIDER',
        initialProperties: { alt: 'Old image' },
      }),
    ).toEqual({});
    expect(
      resolveBlockPropertiesForCommit({
        mode: 'edit',
        submittedType: 'H2',
        initialProperties: { title: 'Old callout' },
      }),
    ).toEqual({});
    expect(
      resolveBlockPropertiesForCommit({
        mode: 'edit',
        submittedType: 'TEXT',
        initialProperties: { columnWidths: [180, 180], hasHeaderRow: true },
      }),
    ).toEqual({});
    expect(
      resolveBlockPropertiesForCommit({
        mode: 'edit',
        submittedType: 'TODO',
        initialProperties: { language: 'java' },
      }),
    ).toEqual({ checked: false });
    expect(
      resolveBlockPropertiesForCommit({
        mode: 'edit',
        submittedType: 'CALLOUT',
        initialProperties: { alt: 'pic' },
        draftCalloutTitle: 'T'.repeat(80),
      }),
    ).toEqual({ title: 'T'.repeat(MAX_CALLOUT_TITLE_LENGTH) });
    expect(
      resolveBlockPropertiesForCommit({
        mode: 'create',
        submittedType: 'TEXT',
        initialProperties: null,
      }),
    ).toBeNull();
    expect(
      resolveBlockPropertiesForCommit({
        mode: 'create',
        submittedType: 'TABLE',
        initialProperties: { language: 'sql' },
        tableColumnCount: 25,
      }),
    ).toEqual({
      columnWidths: Array<number>(MAX_TABLE_COLUMNS).fill(DEFAULT_COL_WIDTH),
      hasHeaderRow: true,
    });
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

  it('clamps pasted CODE language, IMAGE alt, and oversized TABLE dimensions to backend limits', () => {
    const longLang = 'a'.repeat(45);
    const longAlt = 'b'.repeat(300);
    const headers = Array.from({ length: 24 }, (_, i) => `H${i + 1}`);
    const sep = headers.map(() => '---');
    const dataRows = Array.from({ length: 23 }, (_, r) =>
      headers.map((_, c) => `R${r + 1}C${c + 1}`),
    );
    const oversizedTable = [
      `| ${headers.join(' | ')} |`,
      `| ${sep.join(' | ')} |`,
      ...dataRows.map((row) => `| ${row.join(' | ')} |`),
    ].join('\n');

    const md = [
      `\`\`\`${longLang}\nconsole.log(1);\n\`\`\``,
      '',
      `![${longAlt}](https://example.com/big.png)`,
      '',
      oversizedTable,
    ].join('\n');

    const blocks = parseMarkdownToBlocks(md);
    expect(blocks.map((b) => b.type)).toEqual(['CODE', 'IMAGE', 'TABLE']);
    expect(blocks[0].properties).toEqual({ language: 'a'.repeat(MAX_CODE_LANGUAGE_LENGTH) });
    expect(blocks[1].properties).toEqual({ alt: 'b'.repeat(MAX_IMAGE_ALT_LENGTH) });

    const parsedTable = parseTableContent(blocks[2].content);
    expect(parsedTable?.headers).toHaveLength(MAX_TABLE_COLUMNS);
    expect(parsedTable?.rows).toHaveLength(MAX_TABLE_ROWS - 1);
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
