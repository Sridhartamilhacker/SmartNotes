export interface InlineSegment {
  text: string;
  bold: boolean;
  italic: boolean;
  code: boolean;
}

const INLINE_TOKEN_RE = /(\*\*\*[^*]+\*\*\*|\*\*[^*]+\*\*|__[^_]+__|\*[^*\n]+\*|_[^_\n]+_|`[^`\n]+`)/g;

/**
 * Splits a single line or block of text into safe inline segments supporting
 * ***bold+italic***, **bold** / __bold__, *italic* / _italic_, and `code`.
 */
export function parseInlineSegments(input: string): InlineSegment[] {
  if (!input) return [];

  const segments: InlineSegment[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(INLINE_TOKEN_RE)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      segments.push({
        text: input.slice(lastIndex, index),
        bold: false,
        italic: false,
        code: false,
      });
    }

    const token = match[0];
    if (token.startsWith('***') && token.endsWith('***') && token.length > 6) {
      segments.push({ text: token.slice(3, -3), bold: true, italic: true, code: false });
    } else if (
      ((token.startsWith('**') && token.endsWith('**')) ||
        (token.startsWith('__') && token.endsWith('__'))) &&
      token.length > 4
    ) {
      segments.push({ text: token.slice(2, -2), bold: true, italic: false, code: false });
    } else if (
      ((token.startsWith('*') && token.endsWith('*')) ||
        (token.startsWith('_') && token.endsWith('_'))) &&
      token.length > 2
    ) {
      segments.push({ text: token.slice(1, -1), bold: false, italic: true, code: false });
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      segments.push({ text: token.slice(1, -1), bold: false, italic: false, code: true });
    } else {
      segments.push({ text: token, bold: false, italic: false, code: false });
    }

    lastIndex = index + token.length;
  }

  if (lastIndex < input.length) {
    segments.push({
      text: input.slice(lastIndex),
      bold: false,
      italic: false,
      code: false,
    });
  }

  return segments;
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

/**
 * Extracts optional fenced language metadata (```lang\n...) from a CODE block,
 * falling back to lightweight language detection when unfenced.
 */
export function parseCodeBlock(content: string): ParsedCodeBlock {
  const match = content.match(FENCED_CODE_RE);
  if (match) {
    const lang = match[1]?.trim().toLowerCase() || null;
    const code = match[2] ?? '';
    return {
      language: lang ?? detectCodeLanguage(code),
      code,
    };
  }
  return {
    language: detectCodeLanguage(content),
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
