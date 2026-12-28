import type { BlockProperties, BlockType } from '../api/pages';
import {
  DEFAULT_COL_WIDTH,
  MAX_COL_WIDTH,
  MAX_ROW_HEIGHT,
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
  MIN_COL_WIDTH,
  MIN_ROW_HEIGHT,
} from './tableModel';

export const MAX_CODE_LANGUAGE_LENGTH = 30;
export const MAX_IMAGE_ALT_LENGTH = 255;
export const MAX_CALLOUT_TITLE_LENGTH = 50;

/** Backend allow-list of `block.properties` keys per `BlockType` (all 16). */
export const ALLOWED_BLOCK_PROPERTY_KEYS: Record<BlockType, readonly string[]> = {
  TEXT: [],
  H1: [],
  H2: [],
  H3: [],
  H4: [],
  H5: [],
  H6: [],
  BULLETED_LIST: [],
  NUMBERED_LIST: [],
  QUOTE: [],
  DIVIDER: [],
  TODO: ['checked'],
  CODE: ['language'],
  IMAGE: ['alt'],
  CALLOUT: ['title'],
  TABLE: ['columnWidths', 'rowHeights', 'hasHeaderRow'],
};

export interface InlineSegment {
  text: string;
  bold: boolean;
  italic: boolean;
  strike: boolean;
  code: boolean;
  formula: boolean;
}

export type InlineFormatKind = 'bold' | 'italic' | 'strike' | 'code' | 'formula';

const INLINE_TOKEN_RE =
  /(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|__[^_]+__|~~[^~\n]+~~|\*[^*\n]+\*|_[^_\n]+_|`[^`\n]+`|\$[^$\n]+\$)/g;

const plainSegment = (text: string): InlineSegment => ({
  text,
  bold: false,
  italic: false,
  strike: false,
  code: false,
  formula: false,
});

/**
 * Splits a single line or block of text into safe inline segments supporting
 * ***bold+italic***, **bold** / __bold__, *italic* / _italic_, ~~strike~~, `code`, and $formula$.
 */
export function parseInlineSegments(input: string): InlineSegment[] {
  if (!input) return [];

  const segments: InlineSegment[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(INLINE_TOKEN_RE)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      segments.push(plainSegment(input.slice(lastIndex, index)));
    }

    const token = match[0];
    if (token.startsWith('***') && token.endsWith('***') && token.length > 6) {
      segments.push({ ...plainSegment(token.slice(3, -3)), bold: true, italic: true });
    } else if (
      ((token.startsWith('**') && token.endsWith('**')) ||
        (token.startsWith('__') && token.endsWith('__'))) &&
      token.length > 4
    ) {
      segments.push({ ...plainSegment(token.slice(2, -2)), bold: true });
    } else if (token.startsWith('~~') && token.endsWith('~~') && token.length > 4) {
      segments.push({ ...plainSegment(token.slice(2, -2)), strike: true });
    } else if (
      ((token.startsWith('*') && token.endsWith('*')) ||
        (token.startsWith('_') && token.endsWith('_'))) &&
      token.length > 2
    ) {
      segments.push({ ...plainSegment(token.slice(1, -1)), italic: true });
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      segments.push({ ...plainSegment(token.slice(1, -1)), code: true });
    } else if (token.startsWith('$') && token.endsWith('$') && token.length > 2) {
      segments.push({ ...plainSegment(token.slice(1, -1)), formula: true });
    } else {
      segments.push(plainSegment(token));
    }

    lastIndex = index + token.length;
  }

  if (lastIndex < input.length) {
    segments.push(plainSegment(input.slice(lastIndex)));
  }

  return segments;
}

const FORMAT_MARKERS: Record<InlineFormatKind, string> = {
  bold: '**',
  italic: '*',
  strike: '~~',
  code: '`',
  formula: '$',
};

/**
 * Wraps (or unwraps if already wrapped) the selected [start, end] range
 * with the Markdown marker for the given inline format.
 */
export function applyInlineFormat(
  input: string,
  start: number,
  end: number,
  format: InlineFormatKind,
): { text: string; selectionStart: number; selectionEnd: number } {
  const marker = FORMAT_MARKERS[format];
  const mLen = marker.length;
  const selected = input.slice(start, end);

  if (
    start >= mLen &&
    input.slice(start - mLen, start) === marker &&
    input.slice(end, end + mLen) === marker
  ) {
    const text = input.slice(0, start - mLen) + selected + input.slice(end + mLen);
    return {
      text,
      selectionStart: start - mLen,
      selectionEnd: end - mLen,
    };
  }

  if (selected.startsWith(marker) && selected.endsWith(marker) && selected.length > mLen * 2) {
    const inner = selected.slice(mLen, -mLen);
    const text = input.slice(0, start) + inner + input.slice(end);
    return {
      text,
      selectionStart: start,
      selectionEnd: start + inner.length,
    };
  }

  const wrapped = `${marker}${selected}${marker}`;
  const text = input.slice(0, start) + wrapped + input.slice(end);
  return {
    text,
    selectionStart: start + mLen,
    selectionEnd: end + mLen,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const RICH_CLASS_CODE =
  'rounded bg-[var(--sn-surface)] px-1.5 py-0.5 text-[0.88em] font-mono text-[var(--sn-ink)]';
const RICH_CLASS_FORMULA =
  'rounded bg-[var(--sn-chip-bg)] px-1.5 py-0.5 text-[0.9em] font-mono italic text-[var(--sn-accent)]';
const RICH_CLASS_STRIKE = 'line-through text-[var(--sn-muted)]';

/**
 * Converts Markdown inline syntax into safe rendered HTML for contenteditable
 * rich-text editing so users never see raw `*` / `**` / `~~` markers in the block.
 */
export function markdownToEditorHtml(markdown: string): string {
  if (!markdown) return '';

  return parseInlineSegments(markdown)
    .map((seg) => {
      const escaped = escapeHtml(seg.text);
      if (seg.formula) {
        return `<code data-inline-format="formula" class="${RICH_CLASS_FORMULA}">${escaped}</code>`;
      }
      if (seg.code) {
        return `<code data-inline-format="code" class="${RICH_CLASS_CODE}">${escaped}</code>`;
      }
      if (seg.strike) {
        return `<del class="${RICH_CLASS_STRIKE}">${escaped}</del>`;
      }
      if (seg.bold && seg.italic) {
        return `<strong><em>${escaped}</em></strong>`;
      }
      if (seg.bold) {
        return `<strong>${escaped}</strong>`;
      }
      if (seg.italic) {
        return `<em>${escaped}</em>`;
      }
      return escaped;
    })
    .join('');
}

function serializeChildNodes(parent: Node): string {
  let out = '';
  const children = Array.from(parent.childNodes);
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (child.nodeType === Node.TEXT_NODE) {
      out += (child.textContent ?? '').replace(/\u00A0/g, ' ');
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;

    const el = child as HTMLElement;
    const tag = el.tagName.toLowerCase();

    if (tag === 'br') {
      // Browsers often append a trailing <br> inside contenteditable; ignore if it's the last node.
      const isTrailingBr = i === children.length - 1;
      if (!isTrailingBr) {
        out += '\n';
      }
      continue;
    }

    const inner = serializeChildNodes(el);

    if (tag === 'div' || tag === 'p') {
      if (out.length > 0 && !out.endsWith('\n')) {
        out += '\n';
      }
      out += inner;
      continue;
    }

    if (!inner) continue;

    if (tag === 'strong' || tag === 'b') {
      out += `**${inner}**`;
    } else if (tag === 'em' || tag === 'i') {
      out += `*${inner}*`;
    } else if (tag === 'del' || tag === 's' || tag === 'strike') {
      out += `~~${inner}~~`;
    } else if (tag === 'code') {
      if (el.dataset.inlineFormat === 'formula') {
        out += `$${inner}$`;
      } else {
        out += `\`${inner}\``;
      }
    } else {
      out += inner;
    }
  }
  return out;
}

/**
 * Serializes a contenteditable rich-text element back into Markdown syntax
 * for background persistence.
 */
export function editorDomToMarkdown(root: HTMLElement): string {
  return serializeChildNodes(root).replace(/\n+$/, '');
}

function matchesFormatElement(el: HTMLElement, format: InlineFormatKind): boolean {
  const tag = el.tagName.toLowerCase();
  switch (format) {
    case 'bold':
      return tag === 'strong' || tag === 'b';
    case 'italic':
      return tag === 'em' || tag === 'i';
    case 'strike':
      return tag === 'del' || tag === 's' || tag === 'strike';
    case 'code':
      return tag === 'code' && el.dataset.inlineFormat !== 'formula';
    case 'formula':
      return tag === 'code' && el.dataset.inlineFormat === 'formula';
  }
}

function createFormatElement(format: InlineFormatKind): HTMLElement {
  switch (format) {
    case 'bold':
      return document.createElement('strong');
    case 'italic':
      return document.createElement('em');
    case 'strike': {
      const el = document.createElement('del');
      el.className = RICH_CLASS_STRIKE;
      return el;
    }
    case 'code': {
      const el = document.createElement('code');
      el.dataset.inlineFormat = 'code';
      el.className = RICH_CLASS_CODE;
      return el;
    }
    case 'formula': {
      const el = document.createElement('code');
      el.dataset.inlineFormat = 'formula';
      el.className = RICH_CLASS_FORMULA;
      return el;
    }
  }
}

function findAncestorFormat(
  node: Node | null,
  root: HTMLElement,
  format: InlineFormatKind,
): HTMLElement | null {
  let current: Node | null = node;
  while (current && current !== root) {
    if (current.nodeType === Node.ELEMENT_NODE) {
      const el = current as HTMLElement;
      if (matchesFormatElement(el, format)) return el;
    }
    current = current.parentNode;
  }
  return null;
}

function unwrapElement(el: HTMLElement): Range {
  const parent = el.parentNode;
  const newRange = document.createRange();
  if (!parent) return newRange;

  const firstChild = el.firstChild;
  const lastChild = el.lastChild;
  while (el.firstChild) {
    parent.insertBefore(el.firstChild, el);
  }
  parent.removeChild(el);

  if (firstChild && lastChild) {
    newRange.setStartBefore(firstChild);
    newRange.setEndAfter(lastChild);
  }
  return newRange;
}

function stripNestedFormat(fragment: DocumentFragment, format: InlineFormatKind) {
  const elements = Array.from(fragment.querySelectorAll('*')) as HTMLElement[];
  for (const el of elements) {
    if (matchesFormatElement(el, format)) {
      unwrapElement(el);
    }
  }
}

/**
 * Toggles rich-text inline formatting directly on a DOM Range inside a contenteditable
 * element without exposing raw Markdown delimiters, returning the updated selection Range.
 */
export function toggleRichTextFormat(
  root: HTMLElement,
  range: Range,
  format: InlineFormatKind,
): Range | null {
  if (range.collapsed || !root.contains(range.commonAncestorContainer)) {
    return null;
  }

  const startAncestor = findAncestorFormat(range.startContainer, root, format);
  const endAncestor = findAncestorFormat(range.endContainer, root, format);

  if (startAncestor && startAncestor === endAncestor) {
    const ancestorText = startAncestor.textContent ?? '';
    const selectedText = range.toString();

    if (selectedText === ancestorText) {
      return unwrapElement(startAncestor);
    }

    // Split the formatting element around the selected sub-range.
    const beforeRange = document.createRange();
    beforeRange.setStart(startAncestor, 0);
    beforeRange.setEnd(range.startContainer, range.startOffset);
    const beforeFrag = beforeRange.extractContents();

    const selectedFrag = range.extractContents();

    const afterRange = document.createRange();
    afterRange.selectNodeContents(startAncestor);
    const afterFrag = afterRange.extractContents();

    const parent = startAncestor.parentNode;
    if (!parent) return null;

    if (beforeFrag.textContent) {
      const beforeEl = createFormatElement(format);
      beforeEl.appendChild(beforeFrag);
      parent.insertBefore(beforeEl, startAncestor);
    }

    const firstSelected = selectedFrag.firstChild;
    const lastSelected = selectedFrag.lastChild;
    parent.insertBefore(selectedFrag, startAncestor);

    if (afterFrag.textContent) {
      const afterEl = createFormatElement(format);
      afterEl.appendChild(afterFrag);
      parent.insertBefore(afterEl, startAncestor);
    }

    parent.removeChild(startAncestor);

    if (firstSelected && lastSelected) {
      const updated = document.createRange();
      updated.setStartBefore(firstSelected);
      updated.setEndAfter(lastSelected);
      return updated;
    }
    return null;
  }

  const contents = range.extractContents();
  stripNestedFormat(contents, format);

  const wrapper = createFormatElement(format);
  wrapper.appendChild(contents);
  range.insertNode(wrapper);

  const updated = document.createRange();
  updated.selectNodeContents(wrapper);
  return updated;
}

/**
 * Returns the plain-text caret offset inside a contenteditable element.
 */
export function getCaretTextOffset(root: HTMLElement): number | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;
  const range = sel.getRangeAt(0);
  if (!root.contains(range.endContainer)) return null;

  const preRange = range.cloneRange();
  preRange.selectNodeContents(root);
  preRange.setEnd(range.endContainer, range.endOffset);
  return preRange.toString().length;
}

/**
 * Selects the plain-text [start, end] character range inside a DOM element.
 */
export function setSelectionByTextOffsets(
  root: HTMLElement,
  start: number,
  end: number,
): Range | null {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let currentOffset = 0;
  let startNode: Node | null = null;
  let startNodeOffset = 0;
  let endNode: Node | null = null;
  let endNodeOffset = 0;

  let node = walker.nextNode();
  while (node) {
    const len = node.textContent?.length ?? 0;
    if (!startNode && currentOffset + len >= start) {
      startNode = node;
      startNodeOffset = Math.max(0, start - currentOffset);
    }
    if (!endNode && currentOffset + len >= end) {
      endNode = node;
      endNodeOffset = Math.max(0, end - currentOffset);
      break;
    }
    currentOffset += len;
    node = walker.nextNode();
  }

  if (!startNode || !endNode) return null;

  const range = document.createRange();
  range.setStart(startNode, startNodeOffset);
  range.setEnd(endNode, endNodeOffset);

  const sel = window.getSelection();
  if (sel) {
    sel.removeAllRanges();
    sel.addRange(range);
  }
  return range;
}

export interface ParsedCodeBlock {
  language: string | null;
  code: string;
}

const FENCED_CODE_RE = /^```([a-zA-Z0-9_+-]+)?[ \t]*\r?\n([\s\S]*?)(?:\r?\n```)?$/;

function detectCodeLanguage(code: string): string | null {
  const sample = code.trim();
  if (!sample) return null;

  if (/^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|WITH)\b/im.test(sample)) {
    return 'sql';
  }
  if (/^\s*[{[][\s\S]*[}\]]\s*$/.test(sample) && /"[^"]+"\s*:/.test(sample)) {
    return 'json';
  }
  if (/\b(public|private)\s+(class|interface|record|enum)\b|System\.out\.println/.test(sample)) {
    return 'java';
  }
  if (/\b(interface|type)\s+\w+|:\s*(string|number|boolean|Promise<)|export\s+(async\s+)?function\b/.test(sample)) {
    return 'typescript';
  }
  if (/\b(const|let|var)\s+\w+\s*=|\bfunction\s+\w+\s*\(|=>/.test(sample)) {
    return 'javascript';
  }
  if (/^\s*(def|class)\s+\w+.*:|\bimport\s+\w+|\bfrom\s+\w+\s+import\b/m.test(sample)) {
    return 'python';
  }
  if (/^#!\/bin\/(ba)?sh|\b(curl|npm|gradle|docker|kubectl)\s+/.test(sample)) {
    return 'bash';
  }
  if (/^<[a-zA-Z][^>]*>[\s\S]*<\/[a-zA-Z]+>$/.test(sample)) {
    return 'html';
  }
  return null;
}

function normalizeStringValue(
  raw: unknown,
  maxLength?: number,
  lowercase = false,
): string | null {
  if (typeof raw !== 'string') return null;
  const base = lowercase ? raw.trim().toLowerCase() : raw.trim();
  const normalized = maxLength !== undefined ? base.slice(0, maxLength).trim() : base;
  return normalized || null;
}

function normalizeTableDimensionList(
  raw: unknown,
  min: number,
  max: number,
  maxItems: number,
): number[] {
  if (!Array.isArray(raw)) return [];
  const result: number[] = [];
  for (const item of raw) {
    if (result.length >= maxItems) break;
    if (typeof item !== 'number' || !Number.isFinite(item)) continue;
    result.push(Math.round(Math.min(max, Math.max(min, item))));
  }
  return result;
}

function getStringProperty(
  properties: Record<string, unknown> | null | undefined,
  key: string,
  lowercase = false,
): string | null {
  return normalizeStringValue(properties?.[key], undefined, lowercase);
}

function withStringProperty(
  existing: Record<string, unknown> | null | undefined,
  key: string,
  value: string | null,
  lowercase = false,
  maxLength?: number,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...(existing ?? {}) };
  const normalized = normalizeStringValue(value, maxLength, lowercase);
  if (normalized) {
    next[key] = normalized;
  } else {
    delete next[key];
  }
  return next;
}

/**
 * Keeps only backend-allowed `properties` keys for `type`, normalizing/clamping values
 * and dropping stale cross-type or invalid entries. Always returns `{}` when empty so
 * backend `PATCH` clears stored JSON to SQL `NULL`.
 */
export function sanitizeBlockPropertiesForType(
  type: BlockType,
  properties?: BlockProperties | null,
): BlockProperties {
  if (!properties || typeof properties !== 'object') {
    return {};
  }

  switch (type) {
    case 'TODO':
      return typeof properties.checked === 'boolean' ? { checked: properties.checked } : {};
    case 'CODE': {
      const language = normalizeStringValue(properties.language, MAX_CODE_LANGUAGE_LENGTH, true);
      return language ? { language } : {};
    }
    case 'IMAGE': {
      const alt = normalizeStringValue(properties.alt, MAX_IMAGE_ALT_LENGTH);
      return alt ? { alt } : {};
    }
    case 'CALLOUT': {
      const title = normalizeStringValue(properties.title, MAX_CALLOUT_TITLE_LENGTH);
      return title ? { title } : {};
    }
    case 'TABLE': {
      const next: BlockProperties = {};
      const columnWidths = normalizeTableDimensionList(
        properties.columnWidths,
        MIN_COL_WIDTH,
        MAX_COL_WIDTH,
        MAX_TABLE_COLUMNS,
      );
      if (columnWidths.length > 0) {
        next.columnWidths = columnWidths;
      }
      const rowHeights = normalizeTableDimensionList(
        properties.rowHeights,
        MIN_ROW_HEIGHT,
        MAX_ROW_HEIGHT,
        MAX_TABLE_ROWS,
      );
      if (rowHeights.length > 0) {
        next.rowHeights = rowHeights;
      }
      if (typeof properties.hasHeaderRow === 'boolean') {
        next.hasHeaderRow = properties.hasHeaderRow;
      }
      return next;
    }
    default:
      return {};
  }
}

/**
 * Resolves the sanitized `properties` payload for a block create/edit commit.
 * When editing a block that previously held stored JSON properties and no valid
 * properties remain for `submittedType`, returns `{}` (not `null`) so backend
 * `PATCH` clears stale stored JSON instead of rejecting with `400`.
 */
export function resolveBlockPropertiesForCommit(params: {
  mode: 'create' | 'edit';
  submittedType: BlockType;
  initialProperties?: BlockProperties | null;
  draftLanguage?: string | null;
  draftImageAlt?: string | null;
  draftCalloutTitle?: string | null;
  tableColumnCount?: number | null;
}): BlockProperties | null {
  const {
    mode,
    submittedType,
    initialProperties = null,
    draftLanguage = null,
    draftImageAlt = null,
    draftCalloutTitle = null,
    tableColumnCount = null,
  } = params;

  const sanitizedBase = sanitizeBlockPropertiesForType(submittedType, initialProperties);
  let candidate: BlockProperties = sanitizedBase;

  if (submittedType === 'CODE') {
    candidate = sanitizeBlockPropertiesForType(
      'CODE',
      withCodeLanguageProperty(sanitizedBase, draftLanguage),
    );
  } else if (submittedType === 'IMAGE') {
    candidate = sanitizeBlockPropertiesForType(
      'IMAGE',
      withImageAltProperty(sanitizedBase, draftImageAlt),
    );
  } else if (submittedType === 'CALLOUT') {
    candidate = sanitizeBlockPropertiesForType(
      'CALLOUT',
      withCalloutTitleProperty(sanitizedBase, draftCalloutTitle),
    );
  } else if (submittedType === 'TODO') {
    candidate = sanitizeBlockPropertiesForType(
      'TODO',
      withTodoCheckedProperty(sanitizedBase, getTodoCheckedProperty(sanitizedBase)),
    );
  } else if (submittedType === 'TABLE') {
    if (tableColumnCount && tableColumnCount > 0 && !Array.isArray(sanitizedBase.columnWidths)) {
      const clampedCols = Math.min(Math.trunc(tableColumnCount), MAX_TABLE_COLUMNS);
      candidate = sanitizeBlockPropertiesForType('TABLE', {
        ...sanitizedBase,
        columnWidths: Array.from({ length: clampedCols }, () => DEFAULT_COL_WIDTH),
        hasHeaderRow:
          typeof sanitizedBase.hasHeaderRow === 'boolean' ? sanitizedBase.hasHeaderRow : true,
      });
    }
  }

  if (Object.keys(candidate).length > 0) {
    return candidate;
  }

  const hasStoredProperties =
    mode === 'edit' && initialProperties !== null && Object.keys(initialProperties).length > 0;
  return hasStoredProperties ? {} : null;
}

/**
 * Extracts normalized `language` metadata from a block's `properties` JSON map.
 */
export function getCodeLanguageProperty(
  properties?: Record<string, unknown> | null,
): string | null {
  return getStringProperty(properties, 'language', true);
}

/**
 * Returns a new properties map with `language` set or removed while preserving other keys.
 * Returns `{}` when the last key is removed so backend `PATCH` clears stored JSON (`NULL`).
 */
export function withCodeLanguageProperty(
  existing: Record<string, unknown> | null | undefined,
  language: string | null,
): Record<string, unknown> {
  return withStringProperty(existing, 'language', language, true, MAX_CODE_LANGUAGE_LENGTH);
}

/**
 * Extracts optional `alt` text metadata from an IMAGE block's `properties` map.
 */
export function getImageAltProperty(
  properties?: Record<string, unknown> | null,
): string | null {
  return getStringProperty(properties, 'alt');
}

/**
 * Returns a new properties map with `alt` set or removed while preserving other keys.
 * Returns `{}` when the last key is removed so backend `PATCH` clears stored JSON (`NULL`).
 */
export function withImageAltProperty(
  existing: Record<string, unknown> | null | undefined,
  alt: string | null,
): Record<string, unknown> {
  return withStringProperty(existing, 'alt', alt, false, MAX_IMAGE_ALT_LENGTH);
}

/**
 * Extracts optional `title` metadata from a CALLOUT block's `properties` map.
 */
export function getCalloutTitleProperty(
  properties?: Record<string, unknown> | null,
): string | null {
  return getStringProperty(properties, 'title');
}

/**
 * Returns a new properties map with `title` set or removed while preserving other keys.
 * Returns `{}` when the last key is removed so backend `PATCH` clears stored JSON (`NULL`).
 */
export function withCalloutTitleProperty(
  existing: Record<string, unknown> | null | undefined,
  title: string | null,
): Record<string, unknown> {
  return withStringProperty(existing, 'title', title, false, MAX_CALLOUT_TITLE_LENGTH);
}

/**
 * Extracts boolean `checked` state from a TODO block's `properties` map (defaults to `false`).
 */
export function getTodoCheckedProperty(
  properties?: Record<string, unknown> | null,
): boolean {
  return properties?.checked === true;
}

/**
 * Returns a new properties map with `checked` set while preserving other keys.
 */
export function withTodoCheckedProperty(
  existing: Record<string, unknown> | null | undefined,
  checked: boolean,
): Record<string, unknown> {
  return { ...(existing ?? {}), checked: Boolean(checked) };
}

/**
 * Resolves a CODE block's language and raw code. Prefers `properties.language`,
 * unwraps legacy fenced content (` ```lang\n...\n``` `), and falls back to
 * lightweight auto-detection when no language is stored.
 */
export function parseCodeBlock(
  content: string,
  properties?: Record<string, unknown> | null,
): ParsedCodeBlock {
  const propLang = getCodeLanguageProperty(properties);
  const match = content.match(FENCED_CODE_RE);
  if (match) {
    const fenceLang = match[1]?.trim().toLowerCase() || null;
    const code = match[2] ?? '';
    return {
      language: propLang ?? fenceLang ?? detectCodeLanguage(code),
      code,
    };
  }
  return {
    language: propLang ?? detectCodeLanguage(content),
    code: content,
  };
}

/**
 * Formats a CODE block's content with an optional fenced language header so
 * language metadata persists in the existing `content` column.
 */
export function composeCodeBlock(language: string | null, code: string): string {
  const cleanLang = language?.trim().toLowerCase() ?? '';
  if (!cleanLang) {
    return code;
  }
  return `\`\`\`${cleanLang}\n${code}\n\`\`\``;
}

/** Places the browser caret at the end of a contenteditable element. */
export function placeCaretAtEnd(el: HTMLElement): void {
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  restoreSelectionRange(range);
}

/** Replaces the active browser selection with the provided Range. */
export function restoreSelectionRange(range: Range | null): void {
  if (!range) return;
  const sel = window.getSelection();
  sel?.removeAllRanges();
  sel?.addRange(range);
}

/** Inserts plain text at the current browser selection and collapses the caret after it. */
export function insertPlainTextAtSelection(text: string): void {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return;
  const range = sel.getRangeAt(0);
  range.deleteContents();
  const textNode = document.createTextNode(text);
  range.insertNode(textNode);
  range.setStartAfter(textNode);
  range.collapse(true);
  sel.removeAllRanges();
  sel.addRange(range);
}

/** Deletes a character-offset slice inside a contenteditable element and collapses the caret there. */
export function deleteTextRangeInEditor(el: HTMLElement, start: number, end: number): void {
  const range = setSelectionByTextOffsets(el, start, end);
  if (!range) return;
  range.deleteContents();
  range.collapse(true);
  restoreSelectionRange(range);
}
