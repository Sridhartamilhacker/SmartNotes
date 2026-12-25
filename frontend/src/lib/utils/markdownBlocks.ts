import type { BlockProperties, BlockType } from '../api/pages';

export interface ParsedMarkdownBlock {
  type: BlockType;
  content: string;
  properties?: BlockProperties | null;
}

export interface ParsedMarkdownTable {
  headers: string[];
  rows: string[][];
}

const HEADING_RE = /^(#{1,6})\s+(.+)$/;
const FENCE_START_RE = /^(`{3,}|~{3,})\s*([a-zA-Z0-9_+-]*)\s*$/;
const IMAGE_RE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)\s*$/;
const TODO_LIST_RE = /^(\s*)[-*+]\s+\[([ xX])\]\s+(.+)$/;
const UNORDERED_LIST_RE = /^(\s*)[-*+]\s+(.+)$/;
const ORDERED_LIST_RE = /^(\s*)\d+\.\s+(.+)$/;
const BLOCKQUOTE_RE = /^>\s?(.*)$/;
const HR_RE = /^(?:---|\*\*\*|___)\s*$/;
const TABLE_SEP_CELL_RE = /^:?-{3,}:?$/;

function headingLevelToBlockType(level: number): BlockType {
  switch (level) {
    case 1:
      return 'H1';
    case 2:
      return 'H2';
    case 3:
      return 'H3';
    case 4:
      return 'H4';
    case 5:
      return 'H5';
    default:
      return 'H6';
  }
}

function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) {
    trimmed = trimmed.slice(1);
  }
  if (trimmed.endsWith('|') && !trimmed.endsWith('\\|')) {
    trimmed = trimmed.slice(0, -1);
  }
  return trimmed.split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, '|'));
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((cell) => TABLE_SEP_CELL_RE.test(cell));
}

/**
 * Parses a GFM Markdown pipe table into structured headers and rows.
 * Returns `null` when content is not a valid Markdown table.
 */
export function parseMarkdownTable(content: string): ParsedMarkdownTable | null {
  const lines = content
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) return null;
  if (!lines[0].includes('|') || !isTableSeparatorLine(lines[1])) return null;

  const headers = splitTableRow(lines[0]);
  if (headers.length === 0) return null;

  const rows = lines.slice(2).map((line) => {
    const cells = splitTableRow(line);
    if (cells.length < headers.length) {
      return [...cells, ...Array<string>(headers.length - cells.length).fill('')];
    }
    return cells.slice(0, headers.length);
  });

  return { headers, rows };
}

/**
 * Parses pasted Markdown (e.g., an AI response) into individual SmartNotes blocks
 * (H1-H6, BULLETED_LIST, NUMBERED_LIST, TODO, QUOTE, CODE, DIVIDER, TABLE, IMAGE, TEXT).
 */
export function parseMarkdownToBlocks(input: string): ParsedMarkdownBlock[] {
  const normalized = input.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const blocks: ParsedMarkdownBlock[] = [];
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    const content = paragraphLines.join('\n').trim();
    paragraphLines = [];
    if (content) {
      blocks.push({ type: 'TEXT', content });
    }
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // 1. Fenced code block (```lang ... ```)
    const fenceMatch = trimmed.match(FENCE_START_RE);
    if (fenceMatch) {
      flushParagraph();
      const fenceChar = fenceMatch[1][0];
      const fenceLen = fenceMatch[1].length;
      const lang = fenceMatch[2] || null;
      const codeLines: string[] = [];
      i++;
      while (i < lines.length) {
        const closeTrimmed = lines[i].trim();
        if (
          closeTrimmed.startsWith(fenceChar.repeat(fenceLen)) &&
          new RegExp(`^${fenceChar}{${fenceLen},}\\s*$`).test(closeTrimmed)
        ) {
          i++;
          break;
        }
        codeLines.push(lines[i]);
        i++;
      }
      const cleanLang = lang?.trim().toLowerCase() || null;
      blocks.push({
        type: 'CODE',
        content: codeLines.join('\n'),
        properties: cleanLang ? { language: cleanLang } : null,
      });
      continue;
    }

    // 2. Blank line separates paragraphs
    if (!trimmed) {
      flushParagraph();
      i++;
      continue;
    }

    // 3. Heading (# .. ######)
    const headingMatch = trimmed.match(HEADING_RE);
    if (headingMatch) {
      flushParagraph();
      blocks.push({
        type: headingLevelToBlockType(headingMatch[1].length),
        content: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    // 4. Standalone Markdown image ![alt](url)
    const imageMatch = trimmed.match(IMAGE_RE);
    if (imageMatch) {
      flushParagraph();
      const alt = imageMatch[1].trim();
      blocks.push({
        type: 'IMAGE',
        content: imageMatch[2].trim(),
        properties: alt ? { alt } : null,
      });
      i++;
      continue;
    }

    // 5. GFM Markdown table (header + separator | --- | + optional body rows)
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
      flushParagraph();
      const tableLines: string[] = [lines[i], lines[i + 1]];
      i += 2;
      while (i < lines.length) {
        const rowTrimmed = lines[i].trim();
        if (!rowTrimmed || !rowTrimmed.includes('|')) break;
        tableLines.push(lines[i]);
        i++;
      }
      blocks.push({
        type: 'TABLE',
        content: tableLines.join('\n'),
      });
      continue;
    }

    // 6. Horizontal rule
    if (HR_RE.test(trimmed)) {
      flushParagraph();
      blocks.push({ type: 'DIVIDER', content: '---' });
      i++;
      continue;
    }

    // 7. Task / to-do list item (- [ ] / - [x] / * [x]) — checked before unordered list
    const todoMatch = line.match(TODO_LIST_RE);
    if (todoMatch) {
      flushParagraph();
      const checked = todoMatch[2].toLowerCase() === 'x';
      blocks.push({
        type: 'TODO',
        content: todoMatch[3].trim(),
        properties: { checked },
      });
      i++;
      continue;
    }

    // 8. Unordered list item (- / * / +)
    const ulMatch = line.match(UNORDERED_LIST_RE);
    if (ulMatch) {
      flushParagraph();
      blocks.push({
        type: 'BULLETED_LIST',
        content: ulMatch[2].trim(),
      });
      i++;
      continue;
    }

    // 9. Ordered list item (1. / 2.)
    const olMatch = line.match(ORDERED_LIST_RE);
    if (olMatch) {
      flushParagraph();
      blocks.push({
        type: 'NUMBERED_LIST',
        content: olMatch[2].trim(),
      });
      i++;
      continue;
    }

    // 10. Blockquote (> ...)
    const quoteMatch = trimmed.match(BLOCKQUOTE_RE);
    if (quoteMatch) {
      flushParagraph();
      const quoteLines: string[] = [quoteMatch[1]];
      i++;
      while (i < lines.length) {
        const nextQuote = lines[i].trim().match(BLOCKQUOTE_RE);
        if (!nextQuote) break;
        quoteLines.push(nextQuote[1]);
        i++;
      }
      const quoteContent = quoteLines.join('\n').trim();
      if (quoteContent) {
        blocks.push({ type: 'QUOTE', content: quoteContent });
      }
      continue;
    }

    // 11. Plain paragraph line
    paragraphLines.push(line);
    i++;
  }

  flushParagraph();
  return blocks;
}
