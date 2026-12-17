import type { BlockType } from '../api/pages';
import { composeCodeBlock } from './inlineFormat';

export interface ParsedMarkdownBlock {
  type: BlockType;
  content: string;
}

const HEADING_RE = /^(#{1,6})\s+(.+)$/;
const FENCE_START_RE = /^(`{3,}|~{3,})\s*([a-zA-Z0-9_+-]*)\s*$/;
const IMAGE_RE = /^!\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)\s*$/;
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
    default:
      return 'H5';
  }
}

/**
 * Parses pasted Markdown (e.g., an AI response) into individual SmartNotes blocks
 * (H1-H5, CODE, IMAGE, TEXT) just like Notion's multi-block paste.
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
      blocks.push({
        type: 'CODE',
        content: composeCodeBlock(lang, codeLines.join('\n')),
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
      blocks.push({
        type: 'IMAGE',
        content: imageMatch[1].trim(),
      });
      i++;
      continue;
    }

    // 5. Horizontal rule
    if (HR_RE.test(trimmed)) {
      flushParagraph();
      blocks.push({ type: 'TEXT', content: '───' });
      i++;
      continue;
    }

    // 6. Unordered list item (- / * / +)
    const ulMatch = line.match(UNORDERED_LIST_RE);
    if (ulMatch) {
      flushParagraph();
      const indent = ulMatch[1].length >= 2 ? '  ' : '';
      blocks.push({
        type: 'TEXT',
        content: `${indent}• ${ulMatch[2].trim()}`,
      });
      i++;
      continue;
    }

    // 7. Ordered list item (1. / 2.)
    const olMatch = line.match(ORDERED_LIST_RE);
    if (olMatch) {
      flushParagraph();
      blocks.push({
        type: 'TEXT',
        content: trimmed,
      });
      i++;
      continue;
    }

    // 8. Blockquote (> ...)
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
        blocks.push({ type: 'TEXT', content: quoteContent });
      }
      continue;
    }

    // 9. Plain paragraph line
    paragraphLines.push(line);
    i++;
  }

  flushParagraph();
  return blocks;
}
