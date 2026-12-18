<script lang="ts">
  import { ChevronDown } from '@lucide/svelte';
  import type { BlockType } from '../../api/pages';
  import {
    composeCodeBlock,
    deleteTextRangeInEditor,
    editorDomToMarkdown,
    getCaretTextOffset,
    insertPlainTextAtSelection,
    markdownToEditorHtml,
    placeCaretAtEnd,
    restoreSelectionRange,
    setSelectionByTextOffsets,
    toggleRichTextFormat,
    type InlineFormatKind,
  } from '../../utils/inlineFormat';
  import { parseMarkdownToBlocks } from '../../utils/markdownBlocks';
  import {
    BLOCK_TYPE_LABELS,
    detectSlashQuery,
    filterSlashCommands,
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
    initialLanguage?: string;
    saving?: boolean;
    initialSelection?: {
      offsets?: { start: number; end: number };
      openFormatMenuAt?: { x: number; y: number };
    };
    onCommit: (payload: { type: BlockType; content: string; continueToNext: boolean }) => Promise<void> | void;
    onCancel: () => void;
    onPasteBlocks?: (
      items: Array<{ type: BlockType; content: string }>,
      current: { type: BlockType; content: string; hasExistingText: boolean },
    ) => Promise<void>;
  }

  let {
    mode,
    initialType,
    initialContent,
    initialLanguage = '',
    saving = false,
    initialSelection,
    onCommit,
    onCancel,
    onPasteBlocks,
  }: Props = $props();

  let draftType = $state<BlockType>('TEXT');
  let draftContent = $state('');
  let draftLanguage = $state('');
  let containerEl = $state<HTMLDivElement | null>(null);
  let textareaEl = $state<HTMLTextAreaElement | null>(null);
  let richEl = $state<HTMLDivElement | null>(null);
  let slashMatch = $state<SlashMatch | null>(null);
  let slashManual = $state(false);
  let slashIndex = $state(0);
  let formatMenu = $state<{ x: number; y: number; range: Range | null } | null>(null);

  const slashOpen = $derived(slashMatch !== null || slashManual);
  const slashQuery = $derived(slashMatch?.query ?? '');
  const filteredSlash = $derived(filterSlashCommands(slashQuery));

  function isRichTextBlockType(type: BlockType): boolean {
    return type !== 'CODE' && type !== 'IMAGE';
  }

  function isFocusInsideContainer(event: FocusEvent): boolean {
    return Boolean(
      containerEl && event.relatedTarget instanceof Node && containerEl.contains(event.relatedTarget),
    );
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
      case 'CODE':
        return 'font-mono text-[14.5px] leading-relaxed';
      default:
        return 'text-[15.5px] leading-[1.68]';
    }
  }

  // Initialize editor DOM & focus on mount.
  $effect(() => {
    draftType = initialType;
    draftContent = initialContent;
    draftLanguage = initialLanguage;

    queueMicrotask(() => {
      if (isRichTextBlockType(initialType) && richEl) {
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
    const wasRich = isRichTextBlockType(draftType);
    const willBeRich = isRichTextBlockType(item.type);

    if (slashMatch) {
      if (wasRich && richEl) {
        deleteTextRangeInEditor(richEl, slashMatch.slashIndex, slashMatch.slashIndex + 1 + slashMatch.query.length);
        draftContent = editorDomToMarkdown(richEl);
      } else {
        draftContent = stripSlashToken(draftContent, slashMatch);
      }
    }

    draftType = item.type;
    slashMatch = null;
    slashManual = false;
    slashIndex = 0;

    queueMicrotask(() => {
      if (willBeRich && richEl) {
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
    if (saving) return;
    if (isRichTextBlockType(draftType) && richEl) {
      draftContent = editorDomToMarkdown(richEl);
    }
    const trimmed = draftContent.trim();
    if (!trimmed) {
      if (!continueToNext) onCancel();
      return;
    }

    const content =
      draftType === 'CODE' ? composeCodeBlock(draftLanguage, draftContent) : draftContent;

    await onCommit({ type: draftType, content, continueToNext });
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

    if (event.key === 'Enter' && !event.shiftKey && draftType !== 'CODE') {
      event.preventDefault();
      void commit(mode === 'create');
    } else if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      void commit(false);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onCancel();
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
      <input
        bind:value={draftLanguage}
        list="sn-code-languages"
        type="text"
        aria-label="Programming language"
        placeholder="Language (e.g. java, ts)"
        disabled={saving}
        onblur={(e) => {
          if (!isFocusInsideContainer(e) && !slashOpen && !formatMenu) {
            void commit(false);
          }
        }}
        onkeydown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            textareaEl?.focus();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            onCancel();
          }
        }}
        class="w-40 rounded-full border border-[var(--sn-border)] bg-[var(--sn-bg)] px-2.5 py-0.5 text-[11px] font-mono text-[var(--sn-ink)] placeholder:text-[var(--sn-muted)] focus:outline-none"
      />
    {/if}

    <span class="ms-auto text-[11px] text-[var(--sn-muted)]">
      Type <kbd class="rounded bg-[var(--sn-chip-bg)] px-1 py-0.5 text-[10px]">/</kbd> for types ·
      {draftType === 'CODE' ? 'Ctrl/Cmd+Enter' : 'Enter'} to {mode === 'edit' ? 'save' : 'add'}
    </span>
  </div>

  {#if isRichTextBlockType(draftType)}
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
      onblur={(e) => {
        if (!isFocusInsideContainer(e) && !slashOpen && !formatMenu) {
          void commit(false);
        }
      }}
      onkeydown={handleKeydown}
      class={[
        'w-full whitespace-pre-wrap break-words bg-transparent text-[var(--sn-ink)] focus:outline-none',
        getEditorTypographyClass(draftType),
      ].join(' ')}
    ></div>
  {:else}
    <textarea
      bind:this={textareaEl}
      bind:value={draftContent}
      rows="1"
      aria-label={mode === 'edit' ? 'Edit block content' : 'Write block content'}
      placeholder={draftType === 'IMAGE' ? 'Paste image URL…' : "Type '/' for commands, or start writing…"}
      disabled={saving}
      oninput={updateTextareaSlashState}
      onclick={updateTextareaSlashState}
      onblur={(e) => {
        if (!isFocusInsideContainer(e) && !slashOpen && !formatMenu) {
          void commit(false);
        }
      }}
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
