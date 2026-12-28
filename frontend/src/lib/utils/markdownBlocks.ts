import type { BlockProperties, BlockType } from '../api/pages';
import { sanitizeBlockPropertiesForType } from './inlineFormat';
import {
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
  clampTableModel,
  isTableSeparatorLine,
  parseTableContent,
  serializeTableContent,
  type TableModel,
} from './tableModel';

export interface ParsedMarkdownBlock {
  type: BlockType;
  content: string;
  properties?: BlockProperties | null;
}

export type ParsedMarkdownTable = TableModel;

const HEADING_RE = /^(#{1,6})\s+(.+)$/;
const FENCE_START_RE = /^(`{3,}|~{3,})\s*([a-zA-Z0-9_+-]*)\s*$/;
const IMAGE_RE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)\s*$/;
const TODO_LIST_RE = /^(\s*)[-*+]\s+\[([ xX])\]\s+(.+)$/;
const UNORDERED_LIST_RE = /^(\s*)[-*+]\s+(.+)$/;
const ORDERED_LIST_RE = /^(\s*)\d+\.\s+(.+)$/;
const BLOCKQUOTE_RE = /^>\s?(.*)$/;
const HR_RE = /^(?:---|\*\*\*|___)\s*$/;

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

/**
 * Parses a GFM Markdown pipe table into structured headers and rows.
 * Returns `null` when content is not a valid Markdown table.
 */
export function parseMarkdownTable(content: string): ParsedMarkdownTable | null {
  return parseTableContent(content);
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
      const codeProps = sanitizeBlockPropertiesForType('CODE', lang ? { language: lang } : null);
      blocks.push({
        type: 'CODE',
        content: codeLines.join('\n'),
        properties: Object.keys(codeProps).length > 0 ? codeProps : null,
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
      const imageProps = sanitizeBlockPropertiesForType('IMAGE', { alt: imageMatch[1] });
      blocks.push({
        type: 'IMAGE',
        content: imageMatch[2].trim(),
        properties: Object.keys(imageProps).length > 0 ? imageProps : null,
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
      const rawTable = tableLines.join('\n');
      const parsedTable = parseTableContent(rawTable);
      const exceedsLimit =
        parsedTable !== null &&
        (parsedTable.headers.length > MAX_TABLE_COLUMNS ||
          parsedTable.rows.length > MAX_TABLE_ROWS - 1);
      const content = exceedsLimit
        ? serializeTableContent(clampTableModel(parsedTable))
        : rawTable;
      blocks.push({
        type: 'TABLE',
        content,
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
