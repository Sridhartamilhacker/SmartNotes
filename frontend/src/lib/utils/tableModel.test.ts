import { describe, expect, it } from 'vitest';
import {
  DEFAULT_COL_WIDTH,
  DEFAULT_ROW_HEIGHT,
  MAX_COL_WIDTH,
  MAX_ROW_HEIGHT,
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
  MIN_COL_WIDTH,
  MIN_ROW_HEIGHT,
  addTableColumn,
  addTableRow,
  clampTableModel,
  createDefaultTable,
  getTableProperties,
  parseTableContent,
  removeTableColumn,
  removeTableRow,
  serializeTableContent,
  updateTableCell,
  withTableProperties,
} from './tableModel';

describe('tableModel', () => {
  it('creates a clean 3x3 default table with default column widths and header enabled', () => {
    const { model, properties } = createDefaultTable();
    expect(model).toEqual({
      headers: ['Column 1', 'Column 2', 'Column 3'],
      rows: [
        ['', '', ''],
        ['', '', ''],
      ],
    });
    expect(properties).toEqual({
      columnWidths: [DEFAULT_COL_WIDTH, DEFAULT_COL_WIDTH, DEFAULT_COL_WIDTH],
      rowHeights: [],
      hasHeaderRow: true,
    });
  });

  it('round-trips escaped pipes, multiline cells (<br> / <br/>), and empty cells', () => {
    const original = {
      headers: ['Name | Alias', 'Notes'],
      rows: [
        ['Ada', 'Line 1\nLine 2\nLine 3'],
        ['', 'a | b | c'],
        ['', ''],
      ],
    };

    const markdown = serializeTableContent(original);
    expect(markdown).toBe(
      [
        '| Name \\| Alias | Notes |',
        '| --- | --- |',
        '| Ada | Line 1<br>Line 2<br>Line 3 |',
        '|  | a \\| b \\| c |',
        '|  |  |',
      ].join('\n'),
    );

    expect(parseTableContent(markdown)).toEqual(original);
    expect(parseTableContent('| H |\n| --- |\n| one<br/>two |')).toEqual({
      headers: ['H'],
      rows: [['one\ntwo']],
    });
  });

  it('normalizes ragged rows on parse and serialize and rejects invalid tables', () => {
    expect(parseTableContent('| A | B | C |\n| :--- | :---: | ---: |\n| 1 |\n| 2 | 3 | 4 | 5 |')).toEqual({
      headers: ['A', 'B', 'C'],
      rows: [
        ['1', '', ''],
        ['2', '3', '4'],
      ],
    });

    const ragged = {
      headers: ['A', 'B', 'C'],
      rows: [['1'], ['2', '3', '4', 'extra']],
    };
    expect(serializeTableContent(ragged)).toBe(
      ['| A | B | C |', '| --- | --- | --- |', '| 1 |  |  |', '| 2 | 3 | 4 |'].join('\n'),
    );

    expect(parseTableContent('')).toBeNull();
    expect(parseTableContent('just plain text')).toBeNull();
    expect(parseTableContent('| only header |')).toBeNull();
    expect(parseTableContent('| a | b |\n| not | sep |')).toBeNull();
    expect(parseTableContent('---')).toBeNull();
  });

  it('always produces non-blank valid GFM even when headers array is empty', () => {
    const out = serializeTableContent({ headers: [], rows: [] });
    expect(out.trim().length).toBeGreaterThan(0);
    expect(parseTableContent(out)).toEqual({ headers: ['Column 1'], rows: [] });
  });

  it('reads, clamps, and safely ignores malformed table properties', () => {
    const props = getTableProperties(
      {
        columnWidths: [10, 9999, 'bad', NaN, 240.6],
        rowHeights: [5, 800, null, Infinity],
        hasHeaderRow: false,
      },
      5,
      4,
    );

    expect(props).toEqual({
      columnWidths: [MIN_COL_WIDTH, MAX_COL_WIDTH, DEFAULT_COL_WIDTH, DEFAULT_COL_WIDTH, 241],
      rowHeights: [MIN_ROW_HEIGHT, MAX_ROW_HEIGHT, DEFAULT_ROW_HEIGHT, DEFAULT_ROW_HEIGHT],
      hasHeaderRow: false,
    });

    const defaults = getTableProperties(null, 2, 3);
    expect(defaults).toEqual({
      columnWidths: [DEFAULT_COL_WIDTH, DEFAULT_COL_WIDTH],
      rowHeights: [DEFAULT_ROW_HEIGHT, DEFAULT_ROW_HEIGHT, DEFAULT_ROW_HEIGHT],
      hasHeaderRow: true,
    });
  });

  it('preserves unrelated keys in withTableProperties and omits empty rowHeights', () => {
    const merged = withTableProperties(
      { customFlag: true, meta: { author: 'Ada' }, rowHeights: [50, 60] },
      { columnWidths: [20, 1200], rowHeights: [], hasHeaderRow: true },
    );

    expect(merged).toEqual({
      customFlag: true,
      meta: { author: 'Ada' },
      columnWidths: [MIN_COL_WIDTH, MAX_COL_WIDTH],
      hasHeaderRow: true,
    });
    expect('rowHeights' in merged).toBe(false);
  });

  it('updates header and data cells immutably using visual row index', () => {
    const { model } = createDefaultTable();
    const withHeader = updateTableCell(model, 0, 1, 'Role');
    const withCell = updateTableCell(withHeader, 2, 2, 'Active');

    expect(model.headers[1]).toBe('Column 2');
    expect(model.rows[1][2]).toBe('');
    expect(withCell.headers[1]).toBe('Role');
    expect(withCell.rows[1][2]).toBe('Active');
    expect(updateTableCell(withCell, 9, 0, 'noop')).toBe(withCell);
    expect(updateTableCell(withCell, 0, 9, 'noop')).toBe(withCell);
  });

  it('keeps columnWidths and rowHeights aligned across add/remove mutations and enforces min 1x1 data grid', () => {
    const seed = {
      model: {
        headers: ['A', 'B'],
        rows: [
          ['1', '2'],
          ['3', '4'],
        ],
      },
      properties: {
        columnWidths: [140, 260],
        rowHeights: [42, 60, 90],
        hasHeaderRow: true,
      },
    };

    const addedCol = addTableColumn(seed.model, seed.properties);
    expect(addedCol.model.headers).toEqual(['A', 'B', 'Column 3']);
    expect(addedCol.model.rows).toEqual([
      ['1', '2', ''],
      ['3', '4', ''],
    ]);
    expect(addedCol.properties.columnWidths).toEqual([140, 260, DEFAULT_COL_WIDTH]);
    expect(addedCol.properties.rowHeights).toEqual([42, 60, 90]);

    const removedCol = removeTableColumn(addedCol.model, addedCol.properties, 1);
    expect(removedCol.model.headers).toEqual(['A', 'Column 3']);
    expect(removedCol.model.rows).toEqual([
      ['1', ''],
      ['3', ''],
    ]);
    expect(removedCol.properties.columnWidths).toEqual([140, DEFAULT_COL_WIDTH]);

    const addedRow = addTableRow(removedCol.model, removedCol.properties);
    expect(addedRow.model.rows).toHaveLength(3);
    expect(addedRow.properties.rowHeights).toEqual([42, 60, 90, DEFAULT_ROW_HEIGHT]);

    // Remove data row index 0 -> visual row index 1 (height 60)
    const removedRow = removeTableRow(addedRow.model, addedRow.properties, 0);
    expect(removedRow.model.rows).toEqual([
      ['3', ''],
      ['', ''],
    ]);
    expect(removedRow.properties.rowHeights).toEqual([42, 90, DEFAULT_ROW_HEIGHT]);

    // Shrink down to 1 column x 1 data row and verify guards
    const oneCol = removeTableColumn(removedRow.model, removedRow.properties, 0);
    const blockedCol = removeTableColumn(oneCol.model, oneCol.properties, 0);
    expect(blockedCol.model.headers).toHaveLength(1);
    expect(blockedCol.properties.columnWidths).toHaveLength(1);

    const oneRow = removeTableRow(oneCol.model, oneCol.properties, 1);
    const blockedRow = removeTableRow(oneRow.model, oneRow.properties, 0);
    expect(blockedRow.model.rows).toHaveLength(1);
    expect(blockedRow.properties.rowHeights).toEqual([42, 90]);
  });

  it('enforces MAX_TABLE_COLUMNS (20) and MAX_TABLE_ROWS (20 visual = 1 header + 19 data) caps', () => {
    const atColLimit = {
      model: {
        headers: Array.from({ length: MAX_TABLE_COLUMNS }, (_, i) => `C${i + 1}`),
        rows: [Array<string>(MAX_TABLE_COLUMNS).fill('')],
      },
      properties: {
        columnWidths: Array<number>(MAX_TABLE_COLUMNS).fill(DEFAULT_COL_WIDTH),
        rowHeights: [DEFAULT_ROW_HEIGHT, DEFAULT_ROW_HEIGHT],
        hasHeaderRow: true,
      },
    };
    const colResult = addTableColumn(atColLimit.model, atColLimit.properties);
    expect(colResult.model).toBe(atColLimit.model);
    expect(colResult.properties).toBe(atColLimit.properties);
    expect(colResult.model.headers).toHaveLength(MAX_TABLE_COLUMNS);

    const atRowLimit = {
      model: {
        headers: ['C1'],
        rows: Array.from({ length: MAX_TABLE_ROWS - 1 }, (_, i) => [`R${i + 1}`]),
      },
      properties: {
        columnWidths: [DEFAULT_COL_WIDTH],
        rowHeights: Array<number>(MAX_TABLE_ROWS).fill(DEFAULT_ROW_HEIGHT),
        hasHeaderRow: true,
      },
    };
    const rowResult = addTableRow(atRowLimit.model, atRowLimit.properties);
    expect(rowResult.model).toBe(atRowLimit.model);
    expect(rowResult.properties).toBe(atRowLimit.properties);
    expect(1 + rowResult.model.rows.length).toBe(MAX_TABLE_ROWS);

    const cappedProps = withTableProperties(
      {},
      {
        columnWidths: Array<number>(28).fill(200),
        rowHeights: Array<number>(28).fill(50),
      },
    );
    expect(cappedProps.columnWidths).toHaveLength(MAX_TABLE_COLUMNS);
    expect(cappedProps.rowHeights).toHaveLength(MAX_TABLE_ROWS);

    const readCapped = getTableProperties(
      {
        columnWidths: Array<number>(28).fill(200),
        rowHeights: Array<number>(28).fill(50),
      },
      28,
      28,
    );
    expect(readCapped.columnWidths).toHaveLength(MAX_TABLE_COLUMNS);
    expect(readCapped.rowHeights).toHaveLength(MAX_TABLE_ROWS);

    const clamped = clampTableModel({
      headers: Array.from({ length: 24 }, (_, i) => `C${i + 1}`),
      rows: Array.from({ length: 24 }, () => Array<string>(24).fill('x')),
    });
    expect(clamped.headers).toHaveLength(MAX_TABLE_COLUMNS);
    expect(clamped.rows).toHaveLength(MAX_TABLE_ROWS - 1);
    expect(clamped.rows[0]).toHaveLength(MAX_TABLE_COLUMNS);
  });
});
