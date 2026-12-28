<script lang="ts">
  import { ChevronDown, Info } from '@lucide/svelte';
  import type { BlockProperties, BlockType } from '../../api/pages';
  import {
    MAX_CALLOUT_TITLE_LENGTH,
    MAX_CODE_LANGUAGE_LENGTH,
    MAX_IMAGE_ALT_LENGTH,
    deleteTextRangeInEditor,
    editorDomToMarkdown,
    getCalloutTitleProperty,
    getCaretTextOffset,
    getCodeLanguageProperty,
    getImageAltProperty,
    getTodoCheckedProperty,
    insertPlainTextAtSelection,
    markdownToEditorHtml,
    placeCaretAtEnd,
    resolveBlockPropertiesForCommit,
    restoreSelectionRange,
    sanitizeBlockPropertiesForType,
    setSelectionByTextOffsets,
    toggleRichTextFormat,
    type InlineFormatKind,
  } from '../../utils/inlineFormat';
  import { createCommitGuard } from '../../utils/commitGuard';
  import { parseMarkdownToBlocks } from '../../utils/markdownBlocks';
  import {
    DEFAULT_COL_WIDTH,
    MAX_TABLE_COLUMNS,
    clampTableModel,
    createDefaultTable,
    parseTableContent,
    serializeTableContent,
    withTableProperties,
  } from '../../utils/tableModel';
  import {
    BLOCK_TYPE_LABELS,
    detectSlashQuery,
    filterSlashCommands,
    isRichTextBlockType,
    stripSlashToken,
    type SlashCommandItem,
    type SlashMatch,
  } from '../../utils/slashCommand';
  import SelectionFormatMenu from './SelectionFormatMenu.svelte';
  import SlashCommandMenu from './SlashCommandMenu.svelte';

  interface Props {
    mode: 'edit' | 'create';
    initialType: BlockType;
    initialContent: string;
    initialProperties?: BlockProperties | null;
    initialLanguage?: string;
    saving?: boolean;
    initialSelection?: {
      offsets?: { start: number; end: number };
      openFormatMenuAt?: { x: number; y: number };
    };
    onCommit: (payload: {
      type: BlockType;
      content: string;
      properties?: BlockProperties | null;
      continueToNext: boolean;
    }) => Promise<boolean | void> | boolean | void;
    onCancel: () => void;
    onPasteBlocks?: (
      items: Array<{ type: BlockType; content: string; properties?: BlockProperties | null }>,
      current: {
        type: BlockType;
        content: string;
        properties?: BlockProperties | null;
        hasExistingText: boolean;
      },
    ) => Promise<void>;
  }

  let {
    mode,
    initialType,
    initialContent,
    initialProperties = null,
    initialLanguage = '',
    saving = false,
    initialSelection,
    onCommit,
    onCancel,
    onPasteBlocks,
  }: Props = $props();

  const uid = $props.id();
  const languageInputId = $derived(`sn-block-lang-${uid}`);
  const languageHintId = $derived(`sn-block-lang-hint-${uid}`);
  const imageAltInputId = $derived(`sn-block-alt-${uid}`);
  const imageAltHintId = $derived(`sn-block-alt-hint-${uid}`);
  const calloutTitleInputId = $derived(`sn-block-callout-title-${uid}`);
  const calloutTitleHintId = $derived(`sn-block-callout-title-hint-${uid}`);

  let draftType = $state<BlockType>('TEXT');
  let draftContent = $state('');
  let draftLanguage = $state('');
  let draftImageAlt = $state('');
  let draftCalloutTitle = $state('');
  let metaBlurred = $state<{ language: boolean; alt: boolean; title: boolean }>({
    language: false,
    alt: false,
    title: false,
  });
  let containerEl = $state<HTMLDivElement | null>(null);
  let textareaEl = $state<HTMLTextAreaElement | null>(null);
  let richEl = $state<HTMLDivElement | null>(null);
  let dividerBtnEl = $state<HTMLButtonElement | null>(null);
  let slashMatch = $state<SlashMatch | null>(null);
  let slashManual = $state(false);
  let slashIndex = $state(0);
  let formatMenu = $state<{ x: number; y: number; range: Range | null } | null>(null);

  const slashOpen = $derived(slashMatch !== null || slashManual);
  const slashQuery = $derived(slashMatch?.query ?? '');
  const filteredSlash = $derived(filterSlashCommands(slashQuery));
  const isMultilineTextarea = $derived(draftType === 'CODE' || draftType === 'TABLE');
  const isLanguageInvalid = $derived(
    metaBlurred.language && draftLanguage.trim().length > MAX_CODE_LANGUAGE_LENGTH,
  );
  const isImageAltInvalid = $derived(
    metaBlurred.alt && draftImageAlt.trim().length > MAX_IMAGE_ALT_LENGTH,
  );
  const isCalloutTitleInvalid = $derived(
    metaBlurred.title && draftCalloutTitle.trim().length > MAX_CALLOUT_TITLE_LENGTH,
  );

  const commitGuard = createCommitGuard();

  // Mount-only teardown guard so blur events fired while unmounting never re-commit.
  $effect(() => {
    return () => {
      commitGuard.destroy();
    };
  });

  function isFocusInsideContainer(event: FocusEvent): boolean {
    return Boolean(
      containerEl && event.relatedTarget instanceof Node && containerEl.contains(event.relatedTarget),
    );
  }

  function handleBlur(event: FocusEvent) {
    if (commitGuard.isLocked || saving || slashOpen || formatMenu) return;
    if (!isFocusInsideContainer(event)) {
      void commit(false);
    }
  }

  function cancel() {
    commitGuard.destroy();
    onCancel();
  }

  function autoResize(el: HTMLTextAreaElement | null) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }

  function getEditorTypographyClass(type: BlockType): string {
    switch (type) {
      case 'H1':
        return 'text-2xl sm:text-[1.75rem] font-bold tracking-tight leading-snug';
      case 'H2':
        return 'text-xl sm:text-[1.375rem] font-semibold tracking-tight leading-snug';
      case 'H3':
        return 'text-lg font-semibold leading-snug';
      case 'H4':
        return 'text-base font-semibold leading-snug';
      case 'H5':
        return 'text-sm font-semibold text-[var(--sn-muted)]';
      case 'H6':
        return 'text-xs font-semibold uppercase tracking-wider text-[var(--sn-muted)]';
      case 'QUOTE':
        return 'text-[15.5px] leading-[1.68] italic text-[var(--sn-muted)] border-s-3 border-[var(--sn-accent)] ps-3.5';
      case 'CALLOUT':
        return 'text-[15px] leading-[1.65]';
      case 'CODE':
        return 'font-mono text-[14.5px] leading-relaxed';
      case 'TABLE':
        return 'font-mono text-[13.5px] leading-relaxed';
      default:
        return 'text-[15.5px] leading-[1.68]';
    }
  }

  function buildTableSeed(existingText: string): { content: string; properties: BlockProperties } {
    const parsed = parseTableContent(existingText);
    const defaultTable = createDefaultTable();
    const preserved = existingText.trim();
    const safeTableBase = sanitizeBlockPropertiesForType('TABLE', initialProperties);

    if (parsed) {
      const clampedTable = clampTableModel(parsed);
      return {
        content: serializeTableContent(clampedTable),
        properties: sanitizeBlockPropertiesForType(
          'TABLE',
          withTableProperties(safeTableBase, {
            columnWidths: Array.from(
              { length: Math.min(clampedTable.headers.length, MAX_TABLE_COLUMNS) },
              () => DEFAULT_COL_WIDTH,
            ),
            hasHeaderRow: true,
          }),
        ),
      };
    }

    if (preserved) {
      defaultTable.model.rows[0][0] = preserved;
    }

    return {
      content: serializeTableContent(defaultTable.model),
      properties: sanitizeBlockPropertiesForType(
        'TABLE',
        withTableProperties(safeTableBase, defaultTable.properties),
      ),
    };
  }

  async function commitImmediateTable(existingText: string) {
    if (saving || !commitGuard.begin()) return;
    const seed = buildTableSeed(existingText);

    try {
      const result = await onCommit({
        type: 'TABLE',
        content: seed.content,
        properties: seed.properties,
        continueToNext: false,
      });
      const succeeded = result !== false;
      commitGuard.complete(succeeded);
      if (succeeded) {
        draftContent = '';
        if (richEl) richEl.innerHTML = '';
      }
    } catch (err) {
      commitGuard.complete(false);
      throw err;
    }
  }

  // Initialize editor DOM & focus on mount.
  $effect(() => {
    draftType = initialType;
    if (initialType === 'DIVIDER') {
      draftContent = '---';
    } else if (initialType === 'TABLE' && !parseTableContent(initialContent)) {
      draftContent = buildTableSeed(initialContent).content;
    } else {
      draftContent = initialContent;
    }
    draftLanguage = initialLanguage || getCodeLanguageProperty(initialProperties) || '';
    draftImageAlt = getImageAltProperty(initialProperties) ?? '';
    draftCalloutTitle = getCalloutTitleProperty(initialProperties) ?? '';
    metaBlurred = { language: false, alt: false, title: false };

    queueMicrotask(() => {
      if (initialType === 'DIVIDER' && dividerBtnEl) {
        dividerBtnEl.focus();
      } else if (isRichTextBlockType(initialType) && richEl) {
        richEl.innerHTML = initialContent ? markdownToEditorHtml(initialContent) : '';
        richEl.focus();
        if (initialSelection?.offsets) {
          const restored = setSelectionByTextOffsets(
            richEl,
            initialSelection.offsets.start,
            initialSelection.offsets.end,
          );
          if (restored && initialSelection.openFormatMenuAt) {
            formatMenu = {
              x: initialSelection.openFormatMenuAt.x,
              y: initialSelection.openFormatMenuAt.y,
              range: restored.cloneRange(),
            };
          }
        } else if (initialContent) {
          placeCaretAtEnd(richEl);
        }
      } else if (textareaEl) {
        autoResize(textareaEl);
        textareaEl.focus();
      }
    });
  });

  function syncRichState() {
    if (!richEl) return;
    if (richEl.textContent === '' && richEl.querySelectorAll('img, hr').length === 0) {
      richEl.innerHTML = '';
    }
    draftContent = editorDomToMarkdown(richEl);
    const plainText = richEl.textContent ?? '';
    const match = detectSlashQuery(plainText, getCaretTextOffset(richEl));
    slashMatch = match;
    if (match) {
      slashManual = false;
      slashIndex = 0;
    }
  }

  function updateTextareaSlashState() {
    autoResize(textareaEl);
    const match = detectSlashQuery(draftContent, textareaEl?.selectionStart ?? null);
    slashMatch = match;
    if (match) {
      slashManual = false;
      slashIndex = 0;
    }
  }

  function selectSlashItem(item: SlashCommandItem) {
    const prevType = draftType;
    const wasRich = isRichTextBlockType(prevType);
    const willBeRich = isRichTextBlockType(item.type);

    if (slashMatch) {
      if (wasRich && richEl) {
        deleteTextRangeInEditor(richEl, slashMatch.slashIndex, slashMatch.slashIndex + 1 + slashMatch.query.length);
        draftContent = editorDomToMarkdown(richEl);
      } else {
        draftContent = stripSlashToken(draftContent, slashMatch);
      }
    }

    if (item.type === 'TABLE') {
      slashMatch = null;
      slashManual = false;
      slashIndex = 0;
      const existing = mode === 'create' ? '' : prevType === 'DIVIDER' ? '' : draftContent;
      void commitImmediateTable(existing);
      return;
    }

    if (item.type === 'DIVIDER') {
      draftContent = '---';
    } else if (prevType === 'DIVIDER' && draftContent.trim() === '---') {
      draftContent = '';
    }

    draftType = item.type;
    metaBlurred = { language: false, alt: false, title: false };
    slashMatch = null;
    slashManual = false;
    slashIndex = 0;

    queueMicrotask(() => {
      if (item.type === 'DIVIDER' && dividerBtnEl) {
        dividerBtnEl.focus();
      } else if (willBeRich && richEl) {
        if (!wasRich) {
          richEl.innerHTML = markdownToEditorHtml(draftContent);
        }
        richEl.focus();
        placeCaretAtEnd(richEl);
      } else if (textareaEl) {
        autoResize(textareaEl);
        textareaEl.focus();
      }
    });
  }

  function applyRichFormat(range: Range, format: InlineFormatKind): Range | null {
    if (!richEl) return null;
    const updatedRange = toggleRichTextFormat(richEl, range, format);
    draftContent = editorDomToMarkdown(richEl);
    return updatedRange;
  }

  function handleRichContextMenu(event: MouseEvent) {
    const sel = window.getSelection();
    if (!richEl || !sel || sel.rangeCount === 0 || sel.isCollapsed) {
      formatMenu = null;
      return;
    }
    const range = sel.getRangeAt(0);
    if (!richEl.contains(range.commonAncestorContainer)) {
      formatMenu = null;
      return;
    }
    event.preventDefault();
    formatMenu = { x: event.clientX, y: event.clientY, range: range.cloneRange() };
  }

  function handleApplyFormat(format: InlineFormatKind) {
    if (!formatMenu?.range || !richEl) return;
    const updatedRange = applyRichFormat(formatMenu.range, format);
    formatMenu = null;

    queueMicrotask(() => {
      richEl?.focus();
      restoreSelectionRange(updatedRange);
    });
  }

  async function handleRichPaste(event: ClipboardEvent) {
    event.preventDefault();
    const text = event.clipboardData?.getData('text/plain') ?? '';
    if (!text) return;

    const parsedBlocks = parseMarkdownToBlocks(text);
    const hasExistingText = draftContent.trim().length > 0;
    const isStructuredPaste =
      parsedBlocks.length > 1 ||
      (parsedBlocks.length === 1 && parsedBlocks[0].type !== 'TEXT' && !hasExistingText);

    if (isStructuredPaste && onPasteBlocks) {
      if (hasExistingText && parsedBlocks[0].type === 'TEXT') {
        insertPlainTextAtSelection(parsedBlocks[0].content);
        syncRichState();
      }
      await onPasteBlocks(parsedBlocks, {
        type: draftType,
        content: draftContent,
        properties: initialProperties,
        hasExistingText,
      });
      return;
    }

    insertPlainTextAtSelection(text);
    syncRichState();
  }

  function handleRichShortcut(event: KeyboardEvent): boolean {
    if (!(event.metaKey || event.ctrlKey)) return false;
    const key = event.key.toLowerCase();
    const format: InlineFormatKind | null =
      key === 'b' ? 'bold' : key === 'i' ? 'italic' : null;
    if (!format) return false;

    const sel = window.getSelection();
    if (!richEl || !sel || sel.rangeCount === 0 || sel.isCollapsed) return false;
    const range = sel.getRangeAt(0);
    if (!richEl.contains(range.commonAncestorContainer)) return false;

    event.preventDefault();
    restoreSelectionRange(applyRichFormat(range, format));
    return true;
  }

  async function commit(continueToNext = false) {
    if (saving || !commitGuard.canCommit) return;
    if (draftType === 'DIVIDER') {
      draftContent = '---';
    } else if (isRichTextBlockType(draftType) && richEl) {
      draftContent = editorDomToMarkdown(richEl);
    }

    const trimmed = draftContent.trim();
    if (!trimmed) {
      if (!continueToNext) cancel();
      return;
    }

    if (!commitGuard.begin()) return;

    const submittedType = draftType;
    const submittedContent = submittedType === 'DIVIDER' ? '---' : draftContent;
    const parsedTableCols =
      submittedType === 'TABLE' ? (parseTableContent(submittedContent)?.headers.length ?? null) : null;

    const nextProperties = resolveBlockPropertiesForCommit({
      mode,
      submittedType,
      initialProperties,
      draftLanguage,
      draftImageAlt,
      draftCalloutTitle,
      tableColumnCount: parsedTableCols,
    });

    try {
      const result = await onCommit({
        type: submittedType,
        content: submittedContent,
        properties: nextProperties,
        continueToNext,
      });
      const succeeded = result !== false;
      commitGuard.complete(succeeded);
      if (succeeded) {
        draftContent = '';
        if (richEl) richEl.innerHTML = '';
      }
    } catch (err) {
      commitGuard.complete(false);
      throw err;
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (slashOpen && filteredSlash.length > 0) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        slashIndex = (slashIndex + 1) % filteredSlash.length;
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        slashIndex = (slashIndex - 1 + filteredSlash.length) % filteredSlash.length;
        return;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        const chosen = filteredSlash[slashIndex] ?? filteredSlash[0];
        if (chosen) selectSlashItem(chosen);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        slashMatch = null;
        slashManual = false;
        return;
      }
    }

    if (isRichTextBlockType(draftType) && handleRichShortcut(event)) {
      return;
    }

    if (event.key === 'Enter' && !event.shiftKey && !isMultilineTextarea) {
      event.preventDefault();
      void commit(mode === 'create');
    } else if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      void commit(false);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancel();
    }
  }
</script>

<div
  bind:this={containerEl}
  class="my-0.5 space-y-2 rounded-xl bg-[var(--sn-surface)]/90 p-2.5 ring-1 ring-[var(--sn-island-border)]"
>
  <div class="flex flex-wrap items-center gap-2">
    <button
      type="button"
      onmousedown={(e) => e.preventDefault()}
      onclick={() => {
        slashManual = !slashManual;
        slashIndex = 0;
      }}
      aria-expanded={slashOpen}
      aria-label={mode === 'edit' ? 'Change block type' : 'Choose block type'}
      class="sn-btn sn-btn-secondary !min-h-6 !px-2.5 !text-[11px]"
    >
      <span>{BLOCK_TYPE_LABELS[draftType]}</span>
      <ChevronDown class="h-3 w-3 text-[var(--sn-muted)]" aria-hidden="true" />
    </button>

    {#if draftType === 'CODE'}
      <div class="flex items-center gap-1.5">
        <label for={languageInputId} class="text-[11px] font-medium text-[var(--sn-muted)]">
          Language
        </label>
        <input
          id={languageInputId}
          bind:value={draftLanguage}
          list="sn-code-languages"
          type="text"
          maxlength={MAX_CODE_LANGUAGE_LENGTH}
          autocorrect="off"
          autocapitalize="none"
          spellcheck="false"
          aria-describedby={languageHintId}
          aria-invalid={isLanguageInvalid ? 'true' : 'false'}
          placeholder="e.g. java, ts"
          disabled={saving}
          onblur={(e) => {
            metaBlurred.language = true;
            handleBlur(e);
          }}
          onkeydown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              textareaEl?.focus();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              cancel();
            }
          }}
          class="w-36 rounded-full border border-[var(--sn-border)] bg-[var(--sn-bg)] px-2.5 py-0.5 text-[11px] font-mono text-[var(--sn-ink)] placeholder:text-[var(--sn-muted)] focus-visible:outline-2 focus-visible:outline-[var(--sn-accent)] focus-visible:outline-offset-0"
        />
        <span id={languageHintId} class="text-[10px] text-[var(--sn-muted)] tabular-nums">
          {draftLanguage.length}/{MAX_CODE_LANGUAGE_LENGTH}<span class="visually-hidden"> characters max</span>
        </span>
      </div>
    {:else if draftType === 'IMAGE'}
      <div class="flex items-center gap-1.5">
        <label for={imageAltInputId} class="text-[11px] font-medium text-[var(--sn-muted)]">
          Alt text
        </label>
        <input
          id={imageAltInputId}
          bind:value={draftImageAlt}
          type="text"
          maxlength={MAX_IMAGE_ALT_LENGTH}
          aria-describedby={imageAltHintId}
          aria-invalid={isImageAltInvalid ? 'true' : 'false'}
          placeholder="Optional description"
          disabled={saving}
          onblur={(e) => {
            metaBlurred.alt = true;
            handleBlur(e);
          }}
          onkeydown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              textareaEl?.focus();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              cancel();
            }
          }}
          class="w-48 rounded-full border border-[var(--sn-border)] bg-[var(--sn-bg)] px-2.5 py-0.5 text-[11px] text-[var(--sn-ink)] placeholder:text-[var(--sn-muted)] focus-visible:outline-2 focus-visible:outline-[var(--sn-accent)] focus-visible:outline-offset-0"
        />
        <span id={imageAltHintId} class="text-[10px] text-[var(--sn-muted)] tabular-nums">
          {draftImageAlt.length}/{MAX_IMAGE_ALT_LENGTH}<span class="visually-hidden"> characters max</span>
        </span>
      </div>
    {:else if draftType === 'CALLOUT'}
      <div class="flex items-center gap-1.5">
        <label for={calloutTitleInputId} class="text-[11px] font-medium text-[var(--sn-muted)]">
          Title
        </label>
        <input
          id={calloutTitleInputId}
          bind:value={draftCalloutTitle}
          type="text"
          maxlength={MAX_CALLOUT_TITLE_LENGTH}
          aria-describedby={calloutTitleHintId}
          aria-invalid={isCalloutTitleInvalid ? 'true' : 'false'}
          placeholder="Optional title"
          disabled={saving}
          onblur={(e) => {
            metaBlurred.title = true;
            handleBlur(e);
          }}
          onkeydown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              richEl?.focus();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              cancel();
            }
          }}
          class="w-44 rounded-full border border-[var(--sn-border)] bg-[var(--sn-bg)] px-2.5 py-0.5 text-[11px] text-[var(--sn-ink)] placeholder:text-[var(--sn-muted)] focus-visible:outline-2 focus-visible:outline-[var(--sn-accent)] focus-visible:outline-offset-0"
        />
        <span id={calloutTitleHintId} class="text-[10px] text-[var(--sn-muted)] tabular-nums">
          {draftCalloutTitle.length}/{MAX_CALLOUT_TITLE_LENGTH}<span class="visually-hidden"> characters max</span>
        </span>
      </div>
    {/if}

    <span class="ms-auto text-[11px] text-[var(--sn-muted)]">
      Type <kbd class="rounded bg-[var(--sn-chip-bg)] px-1 py-0.5 text-[10px]">/</kbd> for types ·
      {isMultilineTextarea ? 'Ctrl/Cmd+Enter' : 'Enter'} to {mode === 'edit' ? 'save' : 'add'}
    </span>
  </div>

  {#if draftType === 'DIVIDER'}
    <div class="flex items-center gap-3 py-1.5">
      <hr class="flex-1 border-0 border-t border-[var(--sn-island-border)]" />
      <button
        bind:this={dividerBtnEl}
        type="button"
        disabled={saving}
        onblur={handleBlur}
        onkeydown={handleKeydown}
        onclick={() => void commit(mode === 'create')}
        class="sn-btn sn-btn-primary !min-h-6 !px-2.5 !text-[11px]"
      >
        {mode === 'edit' ? 'Save divider' : 'Add divider'}
      </button>
    </div>
  {:else if isRichTextBlockType(draftType)}
    <div class="flex items-start gap-2.5">
      {#if draftType === 'BULLETED_LIST'}
        <span aria-hidden="true" class="mt-[0.68em] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--sn-ink)]"></span>
      {:else if draftType === 'NUMBERED_LIST'}
        <span aria-hidden="true" class="mt-[0.05em] min-w-[1.25rem] shrink-0 text-right font-mono text-[14.5px] leading-[1.68] text-[var(--sn-muted)] select-none">
          1.
        </span>
      {:else if draftType === 'TODO'}
        <span
          aria-hidden="true"
          class={[
            'mt-[0.35em] inline-block h-4 w-4 shrink-0 rounded border border-[var(--sn-border)]',
            getTodoCheckedProperty(initialProperties) ? 'bg-[var(--sn-accent)] border-[var(--sn-accent)]' : 'bg-[var(--sn-bg)]',
          ].join(' ')}
        ></span>
      {:else if draftType === 'CALLOUT'}
        <Info class="mt-1 h-4 w-4 shrink-0 text-[var(--sn-accent)]" aria-hidden="true" />
      {/if}
      <div
        bind:this={richEl}
        contenteditable={!saving}
        role="textbox"
        tabindex="0"
        aria-multiline="true"
        aria-label={mode === 'edit' ? 'Edit block content' : 'Write block content'}
        data-sn-rich-editor=""
        data-placeholder={mode === 'edit'
          ? "Write something, or type '/' for commands…"
          : "Type '/' for commands, or start writing…"}
        oninput={syncRichState}
        onclick={syncRichState}
        onpaste={handleRichPaste}
        oncontextmenu={handleRichContextMenu}
        onblur={handleBlur}
        onkeydown={handleKeydown}
        class={[
          'min-w-0 flex-1 whitespace-pre-wrap break-words bg-transparent text-[var(--sn-ink)] focus:outline-none',
          getEditorTypographyClass(draftType),
        ].join(' ')}
      ></div>
    </div>
  {:else}
    <textarea
      bind:this={textareaEl}
      bind:value={draftContent}
      rows={draftType === 'TABLE' ? 3 : 1}
      aria-label={mode === 'edit' ? 'Edit block content' : 'Write block content'}
      placeholder={draftType === 'IMAGE'
        ? 'Paste image URL…'
        : draftType === 'TABLE'
          ? '| Column 1 | Column 2 |\n| --- | --- |\n| Cell 1 | Cell 2 |'
          : "Type '/' for commands, or start writing…"}
      disabled={saving}
      oninput={updateTextareaSlashState}
      onclick={updateTextareaSlashState}
      onblur={handleBlur}
      onkeydown={handleKeydown}
      class={[
        'w-full resize-none overflow-hidden bg-transparent text-[var(--sn-ink)] placeholder:text-[var(--sn-muted)] focus:outline-none',
        getEditorTypographyClass(draftType),
      ].join(' ')}
    ></textarea>
  {/if}

  {#if slashOpen}
    <SlashCommandMenu
      query={slashQuery}
      activeIndex={slashIndex}
      onSelect={selectSlashItem}
      onHoverIndex={(idx) => (slashIndex = idx)}
    />
  {/if}
</div>

{#if formatMenu}
  <SelectionFormatMenu
    x={formatMenu.x}
    y={formatMenu.y}
    onApplyFormat={handleApplyFormat}
    onClose={() => {
      formatMenu = null;
    }}
  />
{/if}
