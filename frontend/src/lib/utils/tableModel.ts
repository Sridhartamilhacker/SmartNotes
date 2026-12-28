import type { BlockProperties } from '../api/pages';

export interface TableModel {
  headers: string[];
  rows: string[][];
}

/**
 * Layout and display metadata stored inside `block.properties` for `TABLE` blocks.
 *
 * Row indexing convention (consistent across all helpers in this module):
 * - Visual row index `0` is the header row (`model.headers`).
 * - Visual row index `r >= 1` is data row `model.rows[r - 1]`.
 * - Total visual row count is `1 + model.rows.length`.
 * - `columnWidths.length` aligns with `model.headers.length`.
 * - `rowHeights.length` aligns with `1 + model.rows.length` when populated.
 */
export interface TableProperties {
  columnWidths: number[];
  rowHeights: number[];
  hasHeaderRow: boolean;
}

export const DEFAULT_COL_WIDTH = 180;
export const MIN_COL_WIDTH = 80;
export const MAX_COL_WIDTH = 800;

export const DEFAULT_ROW_HEIGHT = 40;
export const MIN_ROW_HEIGHT = 36;
export const MAX_ROW_HEIGHT = 400;

/** Backend-enforced upper bounds (`1` header row + `19` data rows = `20` visual rows). */
export const MAX_TABLE_COLUMNS = 20;
export const MAX_TABLE_ROWS = 20;

const TABLE_SEP_CELL_RE = /^:?-{3,}:?$/;
const ESCAPED_PIPE_RE = /\\\|/g;
const BR_TAG_RE = /<br\s*\/?>/gi;

function clampDimension(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.round(Math.min(max, Math.max(min, value)));
}

export function clampColumnWidth(value: unknown): number {
  return clampDimension(value, MIN_COL_WIDTH, MAX_COL_WIDTH, DEFAULT_COL_WIDTH);
}

export function clampRowHeight(value: unknown): number {
  return clampDimension(value, MIN_ROW_HEIGHT, MAX_ROW_HEIGHT, DEFAULT_ROW_HEIGHT);
}

function unescapeTableCell(raw: string): string {
  return raw.trim().replace(BR_TAG_RE, '\n').replace(ESCAPED_PIPE_RE, '|');
}

function escapeTableCell(value: string): string {
  return value.replace(/\r\n?/g, '\n').replace(/\|/g, '\\|').replace(/\n/g, '<br>');
}

/**
 * Splits a single GFM pipe-table line into unescaped cell strings.
 * Preserves escaped pipes (`\|`) and converts `<br>` / `<br/>` into `\n`.
 */
export function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) {
    trimmed = trimmed.slice(1);
  }
  if (trimmed.endsWith('|') && !trimmed.endsWith('\\|')) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed.split(/(?<!\\)\|/).map(unescapeTableCell);
}

/** Returns `true` when `line` is a valid GFM table separator row (`| --- | :--- | ---: |`). */
export function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((cell) => TABLE_SEP_CELL_RE.test(cell));
}

function normalizeRow(cells: string[], colCount: number): string[] {
  if (cells.length === colCount) return [...cells];
  if (cells.length < colCount) {
    return [...cells, ...Array<string>(colCount - cells.length).fill('')];
  }
  return cells.slice(0, colCount);
}

/**
 * Creates a clean default 3×3 visual table (1 header row + 2 blank data rows)
 * with default column widths and header row enabled.
 */
export function createDefaultTable(): { model: TableModel; properties: TableProperties } {
  return {
    model: {
      headers: ['Column 1', 'Column 2', 'Column 3'],
      rows: [
        ['', '', ''],
        ['', '', ''],
      ],
    },
    properties: {
      columnWidths: [DEFAULT_COL_WIDTH, DEFAULT_COL_WIDTH, DEFAULT_COL_WIDTH],
      rowHeights: [],
      hasHeaderRow: true,
    },
  };
}

/**
 * Parses a GFM Markdown pipe table into structured headers and rows.
 * Unescapes `\|` → `|` and `<br>` / `<br/>` → `\n`.
 * Returns `null` when content is not a valid GFM pipe table.
 */
export function parseTableContent(content: string): TableModel | null {
  const lines = content
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) return null;
  if (!lines[0].includes('|') || !isTableSeparatorLine(lines[1])) return null;

  const headers = splitTableRow(lines[0]);
  if (headers.length === 0) return null;

  const rows = lines.slice(2).map((line) => normalizeRow(splitTableRow(line), headers.length));
  return { headers, rows };
}

/**
 * Serializes a `TableModel` to a valid, non-blank GFM Markdown pipe table.
 * Escapes `|` → `\|` and `\n` → `<br>`, and normalizes ragged row lengths.
 */
export function serializeTableContent(model: TableModel): string {
  const headers = model.headers.length > 0 ? model.headers : ['Column 1'];
  const colCount = headers.length;
  const headerLine = `| ${headers.map(escapeTableCell).join(' | ')} |`;
  const separatorLine = `| ${headers.map(() => '---').join(' | ')} |`;
  const dataLines = model.rows.map(
    (row) => `| ${normalizeRow(row, colCount).map(escapeTableCell).join(' | ')} |`,
  );
  return [headerLine, separatorLine, ...dataLines].join('\n');
}

function normalizeWidthsArray(raw: unknown, count: number): number[] {
  const safeCount = Math.max(0, Math.min(MAX_TABLE_COLUMNS, Math.trunc(count)));
  const source = Array.isArray(raw) ? raw : [];
  return Array.from({ length: safeCount }, (_, idx) => clampColumnWidth(source[idx]));
}

function normalizeHeightsArray(raw: unknown, count: number): number[] {
  const safeCount = Math.max(0, Math.min(MAX_TABLE_ROWS, Math.trunc(count)));
  const source = Array.isArray(raw) ? raw : [];
  return Array.from({ length: safeCount }, (_, idx) => clampRowHeight(source[idx]));
}

/**
 * Caps a `TableModel` to backend limits (`MAX_TABLE_COLUMNS` columns and
 * `MAX_TABLE_ROWS` visual rows = 1 header + 19 data rows) and normalizes row widths.
 */
export function clampTableModel(model: TableModel): TableModel {
  const headers = (model.headers.length > 0 ? model.headers : ['Column 1']).slice(0, MAX_TABLE_COLUMNS);
  const maxDataRows = MAX_TABLE_ROWS - 1;
  const rows = model.rows
    .slice(0, maxDataRows)
    .map((row) => normalizeRow(row, headers.length));
  return { headers, rows };
}

/**
 * Reads and clamps `TABLE` layout metadata from `block.properties`.
 * `rowCount` is the total number of visual rows (`1 + model.rows.length`).
 */
export function getTableProperties(
  properties: BlockProperties | null | undefined,
  colCount: number,
  rowCount: number,
): TableProperties {
  const safeCols = Math.max(1, Math.min(MAX_TABLE_COLUMNS, Math.trunc(colCount)));
  const safeRows = Math.max(1, Math.min(MAX_TABLE_ROWS, Math.trunc(rowCount)));

  return {
    columnWidths: normalizeWidthsArray(properties?.columnWidths, safeCols),
    rowHeights: normalizeHeightsArray(properties?.rowHeights, safeRows),
    hasHeaderRow: typeof properties?.hasHeaderRow === 'boolean' ? properties.hasHeaderRow : true,
  };
}

/**
 * Merges updated `TableProperties` into an existing `block.properties` object,
 * preserving all unrelated keys, clamping numeric dimensions, and capping array lengths.
 * Omits `rowHeights` when passed as an empty array so default tables stay compact.
 */
export function withTableProperties(
  existing: BlockProperties | null | undefined,
  next: Partial<TableProperties>,
): BlockProperties {
  const merged: BlockProperties = { ...(existing ?? {}) };

  if (next.columnWidths !== undefined) {
    merged.columnWidths = next.columnWidths.slice(0, MAX_TABLE_COLUMNS).map(clampColumnWidth);
  }

  if (next.rowHeights !== undefined) {
    if (next.rowHeights.length > 0) {
      merged.rowHeights = next.rowHeights.slice(0, MAX_TABLE_ROWS).map(clampRowHeight);
    } else {
      delete merged.rowHeights;
    }
  }

  if (next.hasHeaderRow !== undefined) {
    merged.hasHeaderRow = Boolean(next.hasHeaderRow);
  }

  return merged;
}

/**
 * Immutably updates a single cell value.
 * `rowIdx === 0` edits `model.headers[colIdx]`; `rowIdx >= 1` edits `model.rows[rowIdx - 1][colIdx]`.
 */
export function updateTableCell(
  model: TableModel,
  rowIdx: number,
  colIdx: number,
  value: string,
): TableModel {
  if (colIdx < 0 || colIdx >= model.headers.length) {
    return model;
  }

  if (rowIdx === 0) {
    const headers = [...model.headers];
    headers[colIdx] = value;
    return { headers, rows: model.rows };
  }

  const dataIdx = rowIdx - 1;
  if (dataIdx < 0 || dataIdx >= model.rows.length) {
    return model;
  }

  const rows = model.rows.map((row, idx) => {
    if (idx !== dataIdx) return row;
    const nextRow = normalizeRow(row, model.headers.length);
    nextRow[colIdx] = value;
    return nextRow;
  });

  return { headers: model.headers, rows };
}

/**
 * Appends a new column to the table, keeping `columnWidths` and `rowHeights` aligned.
 * Enforces `MAX_TABLE_COLUMNS` (returns unchanged state when already at limit).
 */
export function addTableColumn(
  model: TableModel,
  props: TableProperties,
): { model: TableModel; properties: TableProperties } {
  if (model.headers.length >= MAX_TABLE_COLUMNS) {
    return { model, properties: props };
  }

  const nextColNum = model.headers.length + 1;
  const headers = [...model.headers, `Column ${nextColNum}`];
  const rows = model.rows.map((row) => [...normalizeRow(row, model.headers.length), '']);
  const columnWidths = [...normalizeWidthsArray(props.columnWidths, model.headers.length), DEFAULT_COL_WIDTH];
  const rowHeights = normalizeHeightsArray(props.rowHeights, 1 + rows.length);

  return {
    model: { headers, rows },
    properties: {
      columnWidths,
      rowHeights,
      hasHeaderRow: props.hasHeaderRow,
    },
  };
}

/**
 * Removes column `colIdx`, keeping `columnWidths` and `rowHeights` aligned.
 * Enforces a minimum of 1 column.
 */
export function removeTableColumn(
  model: TableModel,
  props: TableProperties,
  colIdx: number,
): { model: TableModel; properties: TableProperties } {
  if (model.headers.length <= 1 || colIdx < 0 || colIdx >= model.headers.length) {
    return { model, properties: props };
  }

  const headers = model.headers.filter((_, idx) => idx !== colIdx);
  const rows = model.rows.map((row) =>
    normalizeRow(row, model.headers.length).filter((_, idx) => idx !== colIdx),
  );
  const columnWidths = normalizeWidthsArray(props.columnWidths, model.headers.length).filter(
    (_, idx) => idx !== colIdx,
  );
  const rowHeights = normalizeHeightsArray(props.rowHeights, 1 + rows.length);

  return {
    model: { headers, rows },
    properties: {
      columnWidths,
      rowHeights,
      hasHeaderRow: props.hasHeaderRow,
    },
  };
}

/**
 * Appends a new blank data row to the table, keeping `rowHeights` aligned
 * with total visual rows (`1 + model.rows.length`).
 * Enforces `MAX_TABLE_ROWS` (1 header + 19 data rows; returns unchanged state when at limit).
 */
export function addTableRow(
  model: TableModel,
  props: TableProperties,
): { model: TableModel; properties: TableProperties } {
  if (1 + model.rows.length >= MAX_TABLE_ROWS) {
    return { model, properties: props };
  }

  const colCount = Math.max(1, model.headers.length);
  const headers = model.headers.length > 0 ? [...model.headers] : ['Column 1'];
  const rows = [...model.rows.map((row) => normalizeRow(row, colCount)), Array<string>(colCount).fill('')];
  const columnWidths = normalizeWidthsArray(props.columnWidths, colCount);
  const rowHeights = [...normalizeHeightsArray(props.rowHeights, 1 + model.rows.length), DEFAULT_ROW_HEIGHT];

  return {
    model: { headers, rows },
    properties: {
      columnWidths,
      rowHeights,
      hasHeaderRow: props.hasHeaderRow,
    },
  };
}

/**
 * Removes data row `dataRowIdx` (0-based index into `model.rows`, which maps to
 * visual row `dataRowIdx + 1` inside `props.rowHeights`).
 * Enforces a minimum of 1 data row (so the table stays at least 2 visual rows / valid GFM).
 */
export function removeTableRow(
  model: TableModel,
  props: TableProperties,
  dataRowIdx: number,
): { model: TableModel; properties: TableProperties } {
  if (model.rows.length <= 1 || dataRowIdx < 0 || dataRowIdx >= model.rows.length) {
    return { model, properties: props };
  }

  const colCount = model.headers.length;
  const headers = [...model.headers];
  const rows = model.rows.filter((_, idx) => idx !== dataRowIdx).map((row) => normalizeRow(row, colCount));
  const columnWidths = normalizeWidthsArray(props.columnWidths, colCount);
  const visualRowIdx = dataRowIdx + 1;
  const rowHeights = normalizeHeightsArray(props.rowHeights, 1 + model.rows.length).filter(
    (_, idx) => idx !== visualRowIdx,
  );

  return {
    model: { headers, rows },
    properties: {
      columnWidths,
      rowHeights,
      hasHeaderRow: props.hasHeaderRow,
    },
  };
}
