import type { BlockType } from '../api/pages';

export interface SlashCommandItem {
  type: BlockType;
  label: string;
  description: string;
  command: string;
  keywords?: string[];
}

export function isRichTextBlockType(type: BlockType): boolean {
  return type !== 'CODE' && type !== 'IMAGE' && type !== 'DIVIDER' && type !== 'TABLE';
}

export const BLOCK_TYPE_LABELS: Record<BlockType, string> = {
  TEXT: 'Text',
  H1: 'Heading 1',
  H2: 'Heading 2',
  H3: 'Heading 3',
  H4: 'Heading 4',
  H5: 'Heading 5',
  H6: 'Heading 6',
  BULLETED_LIST: 'Bulleted list',
  NUMBERED_LIST: 'Numbered list',
  TODO: 'To-do',
  QUOTE: 'Quote',
  CALLOUT: 'Callout',
  CODE: 'Code',
  DIVIDER: 'Divider',
  TABLE: 'Table',
  IMAGE: 'Image',
};

export const SLASH_COMMANDS: SlashCommandItem[] = [
  { type: 'TEXT', label: 'Text', description: 'Plain paragraph with **bold** & *italic*', command: '/text', keywords: ['paragraph', 'p'] },
  { type: 'H1', label: 'Heading 1', description: 'Large section heading', command: '/h1', keywords: ['heading', 'title'] },
  { type: 'H2', label: 'Heading 2', description: 'Medium section heading', command: '/h2', keywords: ['heading', 'subtitle'] },
  { type: 'H3', label: 'Heading 3', description: 'Small section heading', command: '/h3', keywords: ['heading'] },
  { type: 'H4', label: 'Heading 4', description: 'Compact subheading', command: '/h4', keywords: ['heading'] },
  { type: 'H5', label: 'Heading 5', description: 'Minor label heading', command: '/h5', keywords: ['heading'] },
  { type: 'H6', label: 'Heading 6', description: 'Subtle uppercase label', command: '/h6', keywords: ['heading'] },
  { type: 'BULLETED_LIST', label: 'Bulleted list', description: 'Create a simple bulleted list', command: '/bullet', keywords: ['ul', 'list', 'unordered'] },
  { type: 'NUMBERED_LIST', label: 'Numbered list', description: 'Create a list with numbering', command: '/number', keywords: ['ol', 'list', 'ordered'] },
  { type: 'TODO', label: 'To-do', description: 'Track tasks with a checkbox', command: '/todo', keywords: ['task', 'checkbox', 'check'] },
  { type: 'QUOTE', label: 'Quote', description: 'Capture a quotation', command: '/quote', keywords: ['blockquote', 'cite'] },
  { type: 'CALLOUT', label: 'Callout', description: 'Highlight key info or notes', command: '/callout', keywords: ['note', 'info', 'alert', 'tip'] },
  { type: 'CODE', label: 'Code', description: 'Code block with language tag', command: '/code', keywords: ['snippet', 'pre'] },
  { type: 'DIVIDER', label: 'Divider', description: 'Visually separate sections', command: '/divider', keywords: ['hr', 'rule', 'line', 'separator'] },
  { type: 'TABLE', label: 'Table', description: 'Markdown pipe table', command: '/table', keywords: ['grid', 'matrix'] },
  { type: 'IMAGE', label: 'Image', description: 'Embed an image from URL', command: '/image', keywords: ['img', 'photo', 'picture'] },
];

export function filterSlashCommands(query: string): SlashCommandItem[] {
  const clean = query.trim().toLowerCase();
  if (!clean) return SLASH_COMMANDS;
  return SLASH_COMMANDS.filter(
    (item) =>
      item.label.toLowerCase().includes(clean) ||
      item.type.toLowerCase().includes(clean) ||
      item.command.slice(1).includes(clean) ||
      item.keywords?.some((kw) => kw.includes(clean)) === true,
  );
}

export interface SlashMatch {
  query: string;
  slashIndex: number;
}

/**
 * Detects an active `/query` token right before the textarea cursor
 * (either at the start of the text or preceded by whitespace).
 */
export function detectSlashQuery(value: string, cursorPos: number | null): SlashMatch | null {
  const end = cursorPos ?? value.length;
  const beforeCursor = value.slice(0, end);
  const match = beforeCursor.match(/(?:^|\s)\/([a-zA-Z0-9]*)$/);
  if (!match) return null;

  const query = match[1] ?? '';
  const slashIndex = end - query.length - 1;
  return { query, slashIndex };
}

/**
 * Removes the `/query` token from the text when a slash command is selected.
 */
export function stripSlashToken(value: string, match: SlashMatch): string {
  const tokenEnd = match.slashIndex + 1 + match.query.length;
  const before = value.slice(0, match.slashIndex);
  const after = value.slice(tokenEnd);
  if (before.endsWith(' ') && after.startsWith(' ')) {
    return `${before}${after.slice(1)}`;
  }
  return `${before}${after}`;
}
