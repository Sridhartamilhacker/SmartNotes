export type CodeTokenType =
  | 'plain'
  | 'comment'
  | 'string'
  | 'keyword'
  | 'type'
  | 'number'
  | 'function'
  | 'annotation'
  | 'property'
  | 'tag'
  | 'attr'
  | 'operator';

export interface CodeToken {
  type: CodeTokenType;
  text: string;
}

export const CODE_LANGUAGE_OPTIONS: readonly string[] = [
  'plain',
  'abap',
  'arduino',
  'bash',
  'c',
  'clojure',
  'coffeescript',
  'cpp',
  'csharp',
  'css',
  'dart',
  'diff',
  'docker',
  'elixir',
  'elm',
  'erlang',
  'fortran',
  'fsharp',
  'gherkin',
  'glsl',
  'go',
  'graphql',
  'groovy',
  'haskell',
  'hcl',
  'html',
  'java',
  'javascript',
  'json',
  'julia',
  'kotlin',
  'latex',
  'less',
  'lisp',
  'lua',
  'makefile',
  'markdown',
  'matlab',
  'mermaid',
  'nix',
  'objective-c',
  'ocaml',
  'pascal',
  'perl',
  'php',
  'powershell',
  'prolog',
  'protobuf',
  'python',
  'r',
  'ruby',
  'rust',
  'sass',
  'scala',
  'scheme',
  'scss',
  'shell',
  'sql',
  'swift',
  'toml',
  'typescript',
  'vb.net',
  'verilog',
  'vhdl',
  'xml',
  'yaml',
  'zig',
];

const LANGUAGE_ALIASES: Record<string, string> = {
  ts: 'typescript',
  tsx: 'typescript',
  js: 'javascript',
  jsx: 'javascript',
  py: 'python',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  yml: 'yaml',
  xml: 'html',
  'c++': 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  'c#': 'csharp',
  cs: 'csharp',
  rb: 'ruby',
  rs: 'rust',
  kt: 'kotlin',
  kts: 'kotlin',
  dockerfile: 'docker',
  md: 'markdown',
  gql: 'graphql',
  ps1: 'powershell',
  objc: 'objective-c',
  tf: 'hcl',
  tex: 'latex',
  make: 'makefile',
  proto: 'protobuf',
};

const KEYWORDS_BY_LANG: Record<string, Set<string>> = {
  typescript: new Set([
    'as', 'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
    'debugger', 'default', 'delete', 'do', 'else', 'enum', 'export', 'extends',
    'false', 'finally', 'for', 'from', 'function', 'if', 'implements', 'import',
    'in', 'instanceof', 'interface', 'let', 'new', 'null', 'of', 'package',
    'private', 'protected', 'public', 'readonly', 'return', 'static', 'super',
    'switch', 'this', 'throw', 'true', 'try', 'type', 'typeof', 'undefined',
    'var', 'void', 'while', 'with', 'yield',
  ]),
  javascript: new Set([
    'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
    'debugger', 'default', 'delete', 'do', 'else', 'export', 'extends', 'false',
    'finally', 'for', 'from', 'function', 'if', 'import', 'in', 'instanceof',
    'let', 'new', 'null', 'of', 'return', 'static', 'super', 'switch', 'this',
    'throw', 'true', 'try', 'typeof', 'undefined', 'var', 'void', 'while', 'yield',
  ]),
  java: new Set([
    'abstract', 'assert', 'boolean', 'break', 'byte', 'case', 'catch', 'char',
    'class', 'const', 'continue', 'default', 'do', 'double', 'else', 'enum',
    'extends', 'false', 'final', 'finally', 'float', 'for', 'if', 'implements',
    'import', 'instanceof', 'int', 'interface', 'long', 'native', 'new', 'null',
    'package', 'private', 'protected', 'public', 'record', 'return', 'sealed',
    'short', 'static', 'strictfp', 'super', 'switch', 'synchronized', 'this',
    'throw', 'throws', 'transient', 'true', 'try', 'var', 'void', 'volatile', 'while',
  ]),
  python: new Set([
    'False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break',
    'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally',
    'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal',
    'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield',
  ]),
  sql: new Set([
    'ADD', 'ALL', 'ALTER', 'AND', 'AS', 'ASC', 'BETWEEN', 'BY', 'CASE', 'CHECK',
    'COLUMN', 'CONSTRAINT', 'CREATE', 'DATABASE', 'DEFAULT', 'DELETE', 'DESC',
    'DISTINCT', 'DROP', 'ELSE', 'END', 'EXISTS', 'FALSE', 'FOREIGN', 'FROM',
    'FULL', 'GROUP', 'HAVING', 'IF', 'IN', 'INDEX', 'INNER', 'INSERT', 'INTO',
    'IS', 'JOIN', 'KEY', 'LEFT', 'LIKE', 'LIMIT', 'NOT', 'NULL', 'ON', 'OR',
    'ORDER', 'OUTER', 'PRIMARY', 'REFERENCES', 'RIGHT', 'SELECT', 'SET',
    'TABLE', 'THEN', 'TRUE', 'UNION', 'UNIQUE', 'UPDATE', 'VALUES', 'VIEW',
    'WHEN', 'WHERE', 'WITH',
  ]),
  bash: new Set([
    'case', 'do', 'done', 'elif', 'else', 'esac', 'export', 'fi', 'for',
    'function', 'if', 'in', 'local', 'return', 'select', 'then', 'time',
    'until', 'while', 'echo', 'cd', 'ls', 'grep', 'curl', 'npm', 'gradle',
    'docker', 'kubectl', 'git', 'sudo', 'mkdir', 'rm', 'cp', 'mv', 'cat',
  ]),
  json: new Set(['true', 'false', 'null']),
  yaml: new Set(['true', 'false', 'null', 'yes', 'no', 'on', 'off']),
  toml: new Set(['true', 'false']),
  css: new Set(['important', 'from', 'to', 'and', 'or', 'not']),
  scss: new Set(['important', 'from', 'to', 'and', 'or', 'not', 'mixin', 'include', 'extend', 'if', 'else', 'for', 'each', 'while', 'return', 'use', 'forward']),
  sass: new Set(['important', 'from', 'to', 'and', 'or', 'not', 'mixin', 'include', 'extend', 'if', 'else', 'for', 'each', 'while', 'return', 'use', 'forward']),
  go: new Set([
    'break', 'case', 'chan', 'const', 'continue', 'default', 'defer', 'else',
    'fallthrough', 'false', 'for', 'func', 'go', 'goto', 'if', 'import',
    'interface', 'map', 'nil', 'package', 'range', 'return', 'select', 'struct',
    'switch', 'true', 'type', 'var',
  ]),
  rust: new Set([
    'as', 'async', 'await', 'break', 'const', 'continue', 'crate', 'dyn', 'else',
    'enum', 'extern', 'false', 'fn', 'for', 'if', 'impl', 'in', 'let', 'loop',
    'match', 'mod', 'move', 'mut', 'pub', 'ref', 'return', 'self', 'Self',
    'static', 'struct', 'super', 'trait', 'true', 'type', 'unsafe', 'use',
    'where', 'while',
  ]),
  kotlin: new Set([
    'abstract', 'actual', 'annotation', 'as', 'break', 'by', 'catch', 'class',
    'companion', 'const', 'constructor', 'continue', 'crossinline', 'data', 'do',
    'else', 'enum', 'expect', 'false', 'final', 'finally', 'for', 'fun', 'if',
    'import', 'in', 'infix', 'init', 'inline', 'inner', 'interface', 'internal',
    'is', 'lateinit', 'noinline', 'null', 'object', 'open', 'operator', 'out',
    'override', 'package', 'private', 'protected', 'public', 'reified', 'return',
    'sealed', 'super', 'suspend', 'tailrec', 'this', 'throw', 'true', 'try',
    'typealias', 'val', 'var', 'vararg', 'when', 'where', 'while',
  ]),
  csharp: new Set([
    'abstract', 'as', 'async', 'await', 'base', 'bool', 'break', 'byte', 'case',
    'catch', 'char', 'checked', 'class', 'const', 'continue', 'decimal', 'default',
    'delegate', 'do', 'double', 'else', 'enum', 'event', 'explicit', 'extern',
    'false', 'finally', 'fixed', 'float', 'for', 'foreach', 'goto', 'if',
    'implicit', 'in', 'int', 'interface', 'internal', 'is', 'lock', 'long',
    'namespace', 'new', 'null', 'object', 'operator', 'out', 'override', 'params',
    'private', 'protected', 'public', 'readonly', 'record', 'ref', 'return',
    'sbyte', 'sealed', 'short', 'sizeof', 'stackalloc', 'static', 'string',
    'struct', 'switch', 'this', 'throw', 'true', 'try', 'typeof', 'uint',
    'ulong', 'unchecked', 'unsafe', 'ushort', 'using', 'var', 'virtual', 'void',
    'volatile', 'while',
  ]),
  cpp: new Set([
    'alignas', 'alignof', 'and', 'asm', 'auto', 'bool', 'break', 'case', 'catch',
    'char', 'class', 'concept', 'const', 'consteval', 'constexpr', 'constinit',
    'continue', 'co_await', 'co_return', 'co_yield', 'decltype', 'default',
    'delete', 'do', 'double', 'dynamic_cast', 'else', 'enum', 'explicit',
    'export', 'extern', 'false', 'float', 'for', 'friend', 'goto', 'if',
    'inline', 'int', 'long', 'mutable', 'namespace', 'new', 'noexcept',
    'nullptr', 'operator', 'or', 'private', 'protected', 'public', 'register',
    'reinterpret_cast', 'requires', 'return', 'short', 'signed', 'sizeof',
    'static', 'static_assert', 'static_cast', 'struct', 'switch', 'template',
    'this', 'thread_local', 'throw', 'true', 'try', 'typedef', 'typeid',
    'typename', 'union', 'unsigned', 'using', 'virtual', 'void', 'volatile',
    'while',
  ]),
  c: new Set([
    'auto', 'break', 'case', 'char', 'const', 'continue', 'default', 'do',
    'double', 'else', 'enum', 'extern', 'float', 'for', 'goto', 'if', 'inline',
    'int', 'long', 'register', 'restrict', 'return', 'short', 'signed', 'sizeof',
    'static', 'struct', 'switch', 'typedef', 'union', 'unsigned', 'void',
    'volatile', 'while', 'NULL',
  ]),
  ruby: new Set([
    'BEGIN', 'END', 'alias', 'and', 'begin', 'break', 'case', 'class', 'def',
    'defined?', 'do', 'else', 'elsif', 'end', 'ensure', 'false', 'for', 'if',
    'in', 'module', 'next', 'nil', 'not', 'or', 'redo', 'rescue', 'retry',
    'return', 'self', 'super', 'then', 'true', 'undef', 'unless', 'until',
    'when', 'while', 'yield',
  ]),
  php: new Set([
    'abstract', 'and', 'array', 'as', 'break', 'callable', 'case', 'catch',
    'class', 'clone', 'const', 'continue', 'declare', 'default', 'do', 'echo',
    'else', 'elseif', 'empty', 'enddeclare', 'endfor', 'endforeach', 'endif',
    'endswitch', 'endwhile', 'enum', 'extends', 'false', 'final', 'finally',
    'fn', 'for', 'foreach', 'function', 'global', 'goto', 'if', 'implements',
    'include', 'include_once', 'instanceof', 'interface', 'isset', 'list',
    'match', 'namespace', 'new', 'null', 'or', 'print', 'private', 'protected',
    'public', 'readonly', 'require', 'require_once', 'return', 'static',
    'switch', 'throw', 'trait', 'true', 'try', 'unset', 'use', 'var', 'while',
    'xor', 'yield',
  ]),
  swift: new Set([
    'actor', 'as', 'associatedtype', 'async', 'await', 'break', 'case', 'catch',
    'class', 'continue', 'default', 'defer', 'deinit', 'do', 'else', 'enum',
    'extension', 'fallthrough', 'false', 'fileprivate', 'for', 'func', 'guard',
    'if', 'import', 'in', 'init', 'inout', 'internal', 'is', 'let', 'nil',
    'open', 'operator', 'private', 'protocol', 'public', 'repeat', 'rethrows',
    'return', 'self', 'Self', 'static', 'struct', 'subscript', 'super', 'switch',
    'throw', 'throws', 'true', 'try', 'typealias', 'var', 'where', 'while',
  ]),
  dart: new Set([
    'abstract', 'as', 'assert', 'async', 'await', 'break', 'case', 'catch',
    'class', 'const', 'continue', 'covariant', 'default', 'deferred', 'do',
    'dynamic', 'else', 'enum', 'export', 'extends', 'extension', 'external',
    'factory', 'false', 'final', 'finally', 'for', 'get', 'hide', 'if',
    'implements', 'import', 'in', 'interface', 'is', 'late', 'library', 'mixin',
    'new', 'null', 'on', 'operator', 'part', 'required', 'rethrow', 'return',
    'sealed', 'set', 'show', 'static', 'super', 'switch', 'sync', 'this',
    'throw', 'true', 'try', 'typedef', 'var', 'void', 'when', 'while', 'with',
    'yield',
  ]),
  scala: new Set([
    'abstract', 'case', 'catch', 'class', 'def', 'do', 'else', 'enum', 'export',
    'extends', 'false', 'final', 'finally', 'for', 'given', 'if', 'implicit',
    'import', 'lazy', 'match', 'new', 'null', 'object', 'override', 'package',
    'private', 'protected', 'return', 'sealed', 'super', 'then', 'this', 'throw',
    'trait', 'true', 'try', 'type', 'using', 'val', 'var', 'while', 'with', 'yield',
  ]),
  docker: new Set([
    'FROM', 'AS', 'RUN', 'CMD', 'LABEL', 'MAINTAINER', 'EXPOSE', 'ENV', 'ADD',
    'COPY', 'ENTRYPOINT', 'VOLUME', 'USER', 'WORKDIR', 'ARG', 'ONBUILD',
    'STOPSIGNAL', 'HEALTHCHECK', 'SHELL',
  ]),
  graphql: new Set([
    'query', 'mutation', 'subscription', 'fragment', 'on', 'type', 'interface',
    'union', 'enum', 'input', 'scalar', 'extend', 'schema', 'directive',
    'implements', 'true', 'false', 'null',
  ]),
  lua: new Set([
    'and', 'break', 'do', 'else', 'elseif', 'end', 'false', 'for', 'function',
    'goto', 'if', 'in', 'local', 'nil', 'not', 'or', 'repeat', 'return', 'then',
    'true', 'until', 'while',
  ]),
  powershell: new Set([
    'begin', 'break', 'catch', 'class', 'continue', 'data', 'define', 'do',
    'dynamicparam', 'else', 'elseif', 'end', 'enum', 'exit', 'filter',
    'finally', 'for', 'foreach', 'from', 'function', 'if', 'in', 'param',
    'process', 'return', 'switch', 'throw', 'trap', 'try', 'until', 'using',
    'var', 'while',
  ]),
};

const TYPE_NAMES = new Set([
  'Array', 'BigDecimal', 'Boolean', 'Date', 'Double', 'Integer', 'List', 'Long',
  'Map', 'Number', 'Object', 'Optional', 'Promise', 'Record', 'ResponseEntity',
  'Set', 'String', 'UUID', 'any', 'bigint', 'bool', 'boolean', 'dict', 'float',
  'int', 'list', 'never', 'number', 'object', 'str', 'string', 'tuple', 'unknown',
  'VARCHAR', 'INT', 'BIGINT', 'BOOLEAN', 'TIMESTAMP', 'TEXT', 'VECTOR', 'DATETIME',
]);

function normalizeLanguage(lang: string | null): string {
  if (!lang) return 'plain';
  const lower = lang.trim().toLowerCase();
  return LANGUAGE_ALIASES[lower] ?? lower;
}

function isKeyword(word: string, lang: string): boolean {
  if (lang === 'sql') {
    return KEYWORDS_BY_LANG.sql.has(word.toUpperCase());
  }
  const set = KEYWORDS_BY_LANG[lang];
  if (set) return set.has(word);
  // Fallback: check common JS/Java/Python keywords when language is unspecified
  return (
    KEYWORDS_BY_LANG.typescript.has(word) ||
    KEYWORDS_BY_LANG.java.has(word) ||
    KEYWORDS_BY_LANG.python.has(word)
  );
}

function pushToken(tokens: CodeToken[], type: CodeTokenType, text: string) {
  if (!text) return;
  const last = tokens[tokens.length - 1];
  if (last && last.type === type) {
    last.text += text;
  } else {
    tokens.push({ type, text });
  }
}

/**
 * Tokenizes source code into syntax-highlighted tokens without using innerHTML.
 */
export function highlightCode(code: string, language: string | null): CodeToken[] {
  if (!code) return [];
  const lang = normalizeLanguage(language);
  const tokens: CodeToken[] = [];
  const len = code.length;
  let i = 0;

  while (i < len) {
    const ch = code[i];
    const next = code[i + 1] ?? '';

    // 1. Line comments: //, # (python/bash/yaml/css-like), -- (sql)
    if (
      (ch === '/' && next === '/' && lang !== 'python' && lang !== 'sql') ||
      (ch === '#' && (lang === 'python' || lang === 'bash' || lang === 'yaml' || lang === 'plain')) ||
      (ch === '-' && next === '-' && lang === 'sql')
    ) {
      const end = code.indexOf('\n', i);
      const sliceEnd = end === -1 ? len : end;
      pushToken(tokens, 'comment', code.slice(i, sliceEnd));
      i = sliceEnd;
      continue;
    }

    // 2. Block comments: /* ... */ or <!-- ... -->
    if (ch === '/' && next === '*') {
      const end = code.indexOf('*/', i + 2);
      const sliceEnd = end === -1 ? len : end + 2;
      pushToken(tokens, 'comment', code.slice(i, sliceEnd));
      i = sliceEnd;
      continue;
    }
    if (lang === 'html' && code.startsWith('<!--', i)) {
      const end = code.indexOf('-->', i + 4);
      const sliceEnd = end === -1 ? len : end + 3;
      pushToken(tokens, 'comment', code.slice(i, sliceEnd));
      i = sliceEnd;
      continue;
    }

    // 3. HTML tags: <tag attr="...">
    if (lang === 'html' && ch === '<') {
      const tagMatch = code.slice(i).match(/^<\/?([a-zA-Z][a-zA-Z0-9-]*)/);
      if (tagMatch) {
        const prefixLen = code[i + 1] === '/' ? 2 : 1;
        pushToken(tokens, 'operator', code.slice(i, i + prefixLen));
        pushToken(tokens, 'tag', tagMatch[1]);
        i += tagMatch[0].length;
        continue;
      }
    }

    // 4. Strings: "...", '...', `...`
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      let j = i + 1;
      while (j < len) {
        if (code[j] === '\\' && j + 1 < len) {
          j += 2;
          continue;
        }
        if (code[j] === quote) {
          j++;
          break;
        }
        if (quote !== '`' && code[j] === '\n') {
          break;
        }
        j++;
      }
      const raw = code.slice(i, j);
      // JSON property keys: "key":
      if (lang === 'json' && quote === '"' && /^\s*:/.test(code.slice(j))) {
        pushToken(tokens, 'property', raw);
      } else {
        pushToken(tokens, 'string', raw);
      }
      i = j;
      continue;
    }

    // 5. Annotations / decorators: @Override, @RestController
    if (ch === '@' && /[a-zA-Z_]/.test(next)) {
      const match = code.slice(i).match(/^@[a-zA-Z_][a-zA-Z0-9_]*/);
      if (match) {
        pushToken(tokens, 'annotation', match[0]);
        i += match[0].length;
        continue;
      }
    }

    // 6. Numbers
    if (/[0-9]/.test(ch) && (i === 0 || !/[a-zA-Z0-9_$]/.test(code[i - 1]))) {
      const match = code.slice(i).match(/^(?:0x[0-9a-fA-F_]+|0b[01_]+|\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?\d+)?[fFdDlL]?)/);
      if (match) {
        pushToken(tokens, 'number', match[0]);
        i += match[0].length;
        continue;
      }
    }

    // 7. Identifiers, keywords, types, properties, functions
    if (/[a-zA-Z_$]/.test(ch)) {
      const match = code.slice(i).match(/^[a-zA-Z_$][a-zA-Z0-9_$-]*/);
      if (match) {
        const word = match[0];
        const after = code.slice(i + word.length);
        if ((lang === 'yaml' || lang === 'css') && /^\s*:/.test(after)) {
          pushToken(tokens, 'property', word);
        } else if (lang === 'html' && /^\s*=/.test(after)) {
          pushToken(tokens, 'attr', word);
        } else if (isKeyword(word, lang)) {
          pushToken(tokens, 'keyword', word);
        } else if (TYPE_NAMES.has(word) || (/^[A-Z][a-zA-Z0-9_]*$/.test(word) && word.length > 1)) {
          pushToken(tokens, 'type', word);
        } else if (/^\s*\(/.test(after)) {
          pushToken(tokens, 'function', word);
        } else {
          pushToken(tokens, 'plain', word);
        }
        i += word.length;
        continue;
      }
    }

    // 8. Operators & punctuation
    if (/[=<>!+\-*/%&|^~?:]/.test(ch)) {
      pushToken(tokens, 'operator', ch);
      i++;
      continue;
    }

    pushToken(tokens, 'plain', ch);
    i++;
  }

  return tokens;
}
