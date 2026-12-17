<script lang="ts">
  import { Check, ChevronDown, Copy, GripVertical, Image as ImageIcon, Trash2 } from '@lucide/svelte';
  import type {
    BlockCreationRequest,
    BlockResponse,
    BlockType,
    BlockUpdateRequest,
  } from '../../api/pages';
  import { composeCodeBlock, parseCodeBlock, parseInlineSegments } from '../../utils/inlineFormat';
  import {
    BLOCK_TYPE_LABELS,
    detectSlashQuery,
    filterSlashCommands,
    stripSlashToken,
    type SlashCommandItem,
    type SlashMatch,
  } from '../../utils/slashCommand';
  import SlashCommandMenu from './SlashCommandMenu.svelte';

  interface Props {
    blocks: BlockResponse[];
    emptySlotCount?: number;
    savingBlock?: boolean;
    deletingBlockId?: number | null;
    onCreateBlock?: (payload: BlockCreationRequest) => Promise<BlockResponse | null>;
    onUpdateBlock?: (blockId: number, payload: BlockUpdateRequest) => Promise<BlockResponse | null>;
    onReorderBlocks?: (orderedBlockIds: number[]) => Promise<void>;
    onDeleteBlock?: (blockId: number) => Promise<void>;
  }

  let {
    blocks,
    emptySlotCount = 8,
    savingBlock = false,
    deletingBlockId = null,
    onCreateBlock,
    onUpdateBlock,
    onReorderBlocks,
    onDeleteBlock,
  }: Props = $props();

  let copiedBlockId = $state<number | null>(null);

  // Existing block inline edit state
  let editingBlockId = $state<number | null>(null);
  let draftType = $state<BlockType>('TEXT');
  let draftContent = $state('');
  let draftLanguage = $state('');
  let editTextareaEl = $state<HTMLTextAreaElement | null>(null);
  let editSlashMatch = $state<SlashMatch | null>(null);
  let editSlashManual = $state(false);
  let editSlashIndex = $state(0);

  // Empty ghost slot create state
  let activeSlotIndex = $state<number | null>(null);
  let slotType = $state<BlockType>('TEXT');
  let slotContent = $state('');
  let slotLanguage = $state('');
  let slotTextareaEl = $state<HTMLTextAreaElement | null>(null);
  let slotSlashMatch = $state<SlashMatch | null>(null);
  let slotSlashManual = $state(false);
  let slotSlashIndex = $state(0);

  // Drag-and-drop state
  let draggedBlockId = $state<number | null>(null);
  let dropTarget = $state<{ blockId: number; position: 'before' | 'after' } | null>(null);

  const editSlashOpen = $derived(editSlashMatch !== null || editSlashManual);
  const editSlashQuery = $derived(editSlashMatch?.query ?? '');
  const filteredEditSlash = $derived(filterSlashCommands(editSlashQuery));

  const slotSlashOpen = $derived(slotSlashMatch !== null || slotSlashManual);
  const slotSlashQuery = $derived(slotSlashMatch?.query ?? '');
  const filteredSlotSlash = $derived(filterSlashCommands(slotSlashQuery));

  function autoResize(el: HTMLTextAreaElement | null) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }

  function isRenderableImageUrl(value: string): boolean {
    const trimmed = value.trim();
    return (
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('/') ||
      trimmed.startsWith('data:image/')
    );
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
        return 'font-mono text-[13px] leading-relaxed';
      default:
        return 'text-[15.5px] leading-[1.68]';
    }
  }

  // --- Drag & drop ---
  function handleDragStart(event: DragEvent, blockId: number) {
    if (!onReorderBlocks || editingBlockId === blockId) {
      event.preventDefault();
      return;
    }
    draggedBlockId = blockId;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(blockId));
    }
  }

  function handleDragOver(event: DragEvent, targetBlockId: number) {
    if (draggedBlockId === null || draggedBlockId === targetBlockId) return;
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const position: 'before' | 'after' =
      event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    if (dropTarget?.blockId !== targetBlockId || dropTarget?.position !== position) {
      dropTarget = { blockId: targetBlockId, position };
    }
  }

  function handleDrop(event: DragEvent, targetBlockId: number) {
    event.preventDefault();
    const sourceId = draggedBlockId;
    const target = dropTarget;
    draggedBlockId = null;
    dropTarget = null;

    if (!onReorderBlocks || sourceId === null || sourceId === targetBlockId) return;

    const currentIds = blocks.map((b) => b.id);
    const withoutSource = currentIds.filter((id) => id !== sourceId);
    const targetIdx = withoutSource.indexOf(targetBlockId);
    if (targetIdx === -1) return;

    const insertIdx = target?.position === 'after' ? targetIdx + 1 : targetIdx;
    withoutSource.splice(insertIdx, 0, sourceId);
    void onReorderBlocks(withoutSource);
  }

  function handleDragEnd() {
    draggedBlockId = null;
    dropTarget = null;
  }

  // --- Existing block editing ---
  function startEditing(block: BlockResponse) {
    if (!onUpdateBlock) return;
    activeSlotIndex = null;
    editingBlockId = block.id;
    draftType = block.type;
    editSlashMatch = null;
    editSlashManual = false;
    editSlashIndex = 0;
    if (block.type === 'CODE') {
      const parsed = parseCodeBlock(block.content);
      draftLanguage = parsed.language ?? '';
      draftContent = parsed.code;
    } else {
      draftLanguage = '';
      draftContent = block.content;
    }
    queueMicrotask(() => {
      autoResize(editTextareaEl);
      editTextareaEl?.focus();
    });
  }

  function cancelEditing() {
    editingBlockId = null;
    draftContent = '';
    draftLanguage = '';
    editSlashMatch = null;
    editSlashManual = false;
  }

  function updateEditSlashState() {
    autoResize(editTextareaEl);
    const match = detectSlashQuery(draftContent, editTextareaEl?.selectionStart ?? null);
    editSlashMatch = match;
    if (match) {
      editSlashManual = false;
      editSlashIndex = 0;
    }
  }

  function selectEditSlashItem(item: SlashCommandItem) {
    draftType = item.type;
    if (editSlashMatch) {
      draftContent = stripSlashToken(draftContent, editSlashMatch);
    }
    editSlashMatch = null;
    editSlashManual = false;
    editSlashIndex = 0;
    queueMicrotask(() => {
      autoResize(editTextareaEl);
      editTextareaEl?.focus();
    });
  }

  async function saveEditing(block: BlockResponse) {
    if (!onUpdateBlock || savingBlock || editingBlockId !== block.id) return;
    const trimmed = draftContent.trim();
    if (!trimmed) {
      cancelEditing();
      return;
    }

    const nextContent =
      draftType === 'CODE' ? composeCodeBlock(draftLanguage, draftContent) : draftContent;

    const updated = await onUpdateBlock(block.id, {
      type: draftType,
      content: nextContent,
    });
    if (updated) {
      editingBlockId = null;
      editSlashMatch = null;
      editSlashManual = false;
    }
  }

  function handleEditKeydown(event: KeyboardEvent, block: BlockResponse) {
    if (editSlashOpen && filteredEditSlash.length > 0) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        editSlashIndex = (editSlashIndex + 1) % filteredEditSlash.length;
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        editSlashIndex =
          (editSlashIndex - 1 + filteredEditSlash.length) % filteredEditSlash.length;
        return;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        const chosen = filteredEditSlash[editSlashIndex] ?? filteredEditSlash[0];
        if (chosen) selectEditSlashItem(chosen);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        editSlashMatch = null;
        editSlashManual = false;
        return;
      }
    }

    if (
      (event.key === 'Enter' && !event.shiftKey && draftType !== 'CODE') ||
      ((event.metaKey || event.ctrlKey) && event.key === 'Enter')
    ) {
      event.preventDefault();
      void saveEditing(block);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancelEditing();
    }
  }

  // --- Empty ghost slot creation ---
  function activateEmptySlot(slotIdx: number) {
    if (!onCreateBlock) return;
    editingBlockId = null;
    activeSlotIndex = slotIdx;
    slotType = 'TEXT';
    slotContent = '';
    slotLanguage = '';
    slotSlashMatch = null;
    slotSlashManual = false;
    slotSlashIndex = 0;
    queueMicrotask(() => {
      autoResize(slotTextareaEl);
      slotTextareaEl?.focus();
    });
  }

  function deactivateEmptySlot() {
    activeSlotIndex = null;
    slotContent = '';
    slotLanguage = '';
    slotSlashMatch = null;
    slotSlashManual = false;
  }

  function updateSlotSlashState() {
    autoResize(slotTextareaEl);
    const match = detectSlashQuery(slotContent, slotTextareaEl?.selectionStart ?? null);
    slotSlashMatch = match;
    if (match) {
      slotSlashManual = false;
      slotSlashIndex = 0;
    }
  }

  function selectSlotSlashItem(item: SlashCommandItem) {
    slotType = item.type;
    if (slotSlashMatch) {
      slotContent = stripSlashToken(slotContent, slotSlashMatch);
    }
    slotSlashMatch = null;
    slotSlashManual = false;
    slotSlashIndex = 0;
    queueMicrotask(() => {
      autoResize(slotTextareaEl);
      slotTextareaEl?.focus();
    });
  }

  async function commitEmptySlot(continueToNext = false) {
    if (!onCreateBlock || savingBlock || activeSlotIndex === null) return;
    const currentIdx = activeSlotIndex;
    const trimmed = slotContent.trim();
    if (!trimmed) {
      if (!continueToNext) deactivateEmptySlot();
      return;
    }

    const nextSortOrder =
      blocks.length === 0 ? 0 : Math.max(...blocks.map((b) => b.sortOrder)) + 1;
    const content =
      slotType === 'CODE' ? composeCodeBlock(slotLanguage, slotContent) : slotContent;

    const created = await onCreateBlock({
      type: slotType,
      content,
      sortOrder: nextSortOrder,
    });
    if (created) {
      if (continueToNext) {
        activateEmptySlot(currentIdx);
      } else {
        deactivateEmptySlot();
      }
    }
  }

  function handleSlotKeydown(event: KeyboardEvent) {
    if (slotSlashOpen && filteredSlotSlash.length > 0) {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        slotSlashIndex = (slotSlashIndex + 1) % filteredSlotSlash.length;
        return;
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        slotSlashIndex =
          (slotSlashIndex - 1 + filteredSlotSlash.length) % filteredSlotSlash.length;
        return;
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        const chosen = filteredSlotSlash[slotSlashIndex] ?? filteredSlotSlash[0];
        if (chosen) selectSlotSlashItem(chosen);
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        slotSlashMatch = null;
        slotSlashManual = false;
        return;
      }
    }

    if (event.key === 'Enter' && !event.shiftKey && slotType !== 'CODE') {
      event.preventDefault();
      void commitEmptySlot(true);
    } else if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      void commitEmptySlot(false);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      deactivateEmptySlot();
    }
  }

  async function copyCode(block: BlockResponse, codeText: string) {
    try {
      await navigator.clipboard.writeText(codeText);
      copiedBlockId = block.id;
      setTimeout(() => {
        if (copiedBlockId === block.id) {
          copiedBlockId = null;
        }
      }, 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }
</script>

{#snippet inlineText(text: string)}
  {#each parseInlineSegments(text) as seg, idx (idx)}
    {#if seg.code}
      <code class="rounded bg-[var(--sn-surface)] px-1.5 py-0.5 text-[0.88em] font-mono text-[var(--sn-ink)]">{seg.text}</code>
    {:else if seg.bold && seg.italic}
      <strong><em>{seg.text}</em></strong>
    {:else if seg.bold}
      <strong>{seg.text}</strong>
    {:else if seg.italic}
      <em>{seg.text}</em>
    {:else}
      {seg.text}
    {/if}
  {/each}
{/snippet}

<div role="list" aria-label="Page blocks" class="space-y-1">
  {#each blocks as block (block.id)}
    <div
      role="listitem"
      draggable={Boolean(onReorderBlocks) && editingBlockId !== block.id}
      ondragstart={(e) => handleDragStart(e, block.id)}
      ondragover={(e) => handleDragOver(e, block.id)}
      ondrop={(e) => handleDrop(e, block.id)}
      ondragend={handleDragEnd}
      class={[
        'group relative flex items-start gap-1.5 rounded-xl px-2 py-1 -mx-2 transition-colors hover:bg-[var(--sn-surface)]/75',
        block.parentBlockId !== null ? 'ms-6 border-s-2 border-[var(--sn-border)] ps-3' : '',
        draggedBlockId === block.id ? 'opacity-45' : '',
      ].join(' ')}
    >
      {#if dropTarget?.blockId === block.id && dropTarget.position === 'before'}
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-2 -top-0.5 h-0.5 rounded-full bg-[var(--sn-accent)]"
        ></div>
      {/if}
      {#if dropTarget?.blockId === block.id && dropTarget.position === 'after'}
        <div
          aria-hidden="true"
          class="pointer-events-none absolute inset-x-2 -bottom-0.5 h-0.5 rounded-full bg-[var(--sn-accent)]"
        ></div>
      {/if}

      <div class="mt-1 hidden sm:flex flex-col items-center gap-0.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
        <span
          aria-hidden="true"
          title={onReorderBlocks ? 'Drag to reorder' : undefined}
          class={[
            'flex h-5 w-5 items-center justify-center text-[var(--sn-muted)] opacity-70',
            onReorderBlocks && editingBlockId !== block.id ? 'cursor-grab active:cursor-grabbing' : '',
          ].join(' ')}
        >
          <GripVertical class="h-3.5 w-3.5" />
        </span>

        {#if onDeleteBlock}
          <button
            type="button"
            onclick={(e) => {
              e.stopPropagation();
              void onDeleteBlock(block.id);
            }}
            disabled={deletingBlockId === block.id || savingBlock}
            aria-label="Delete block"
            title="Delete block"
            class="sn-btn sn-btn-ghost !min-h-5 !min-w-5 !p-0.5 text-[var(--sn-muted)] hover:!text-[var(--sn-danger)] hover:!bg-[var(--sn-danger-surface)]"
          >
            <Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        {/if}
      </div>

      <div class="min-w-0 flex-1">
        {#if editingBlockId === block.id}
          <div class="my-0.5 space-y-2 rounded-xl bg-[var(--sn-surface)]/90 p-2.5 ring-1 ring-[var(--sn-island-border)]">
            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onmousedown={(e) => e.preventDefault()}
                onclick={() => {
                  editSlashManual = !editSlashManual;
                  editSlashIndex = 0;
                }}
                aria-expanded={editSlashOpen}
                aria-label="Change block type"
                class="sn-btn sn-btn-secondary !min-h-6 !px-2.5 !text-[11px]"
              >
                <span>{BLOCK_TYPE_LABELS[draftType]}</span>
                <ChevronDown class="h-3 w-3 text-[var(--sn-muted)]" aria-hidden="true" />
              </button>

              {#if draftType === 'CODE'}
                <label class="sr-only" for={`block-lang-${block.id}`}>Programming language</label>
                <input
                  id={`block-lang-${block.id}`}
                  bind:value={draftLanguage}
                  list="sn-code-languages"
                  type="text"
                  placeholder="Language (e.g. java, ts)"
                  disabled={savingBlock}
                  class="w-40 rounded-full border border-[var(--sn-border)] bg-[var(--sn-bg)] px-2.5 py-0.5 text-[11px] font-mono text-[var(--sn-ink)] placeholder:text-[var(--sn-muted)] focus:outline-none"
                />
              {/if}

              <span class="ms-auto text-[11px] text-[var(--sn-muted)]">
                Type <kbd class="rounded bg-[var(--sn-chip-bg)] px-1 py-0.5 text-[10px]">/</kbd> for types · Enter to save
              </span>
            </div>

            <textarea
              bind:this={editTextareaEl}
              bind:value={draftContent}
              rows="1"
              aria-label="Edit block content"
              disabled={savingBlock}
              oninput={updateEditSlashState}
              onclick={updateEditSlashState}
              onblur={() => {
                if (!editSlashOpen) void saveEditing(block);
              }}
              onkeydown={(e) => handleEditKeydown(e, block)}
              class={[
                'w-full resize-none overflow-hidden bg-transparent text-[var(--sn-ink)] focus:outline-none',
                getEditorTypographyClass(draftType),
              ].join(' ')}
            ></textarea>

            {#if editSlashOpen}
              <SlashCommandMenu
                query={editSlashQuery}
                activeIndex={editSlashIndex}
                onSelect={selectEditSlashItem}
                onHoverIndex={(idx) => (editSlashIndex = idx)}
              />
            {/if}
          </div>
        {:else}
          <div
            role="button"
            tabindex="0"
            onclick={() => startEditing(block)}
            onkeydown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                startEditing(block);
              }
            }}
            class="cursor-text rounded-lg focus:outline-none"
          >
            {#if block.type === 'H1'}
              <h2 class="text-2xl sm:text-[1.75rem] font-bold tracking-tight text-[var(--sn-ink)] pt-2 pb-0.5 leading-snug">
                {@render inlineText(block.content)}
              </h2>
            {:else if block.type === 'H2'}
              <h3 class="text-xl sm:text-[1.375rem] font-semibold tracking-tight text-[var(--sn-ink)] pt-1.5 pb-0.5 leading-snug">
                {@render inlineText(block.content)}
              </h3>
            {:else if block.type === 'H3'}
              <h4 class="text-lg font-semibold text-[var(--sn-ink)] pt-1 leading-snug">
                {@render inlineText(block.content)}
              </h4>
            {:else if block.type === 'H4'}
              <h5 class="text-base font-semibold text-[var(--sn-ink)] pt-0.5 leading-snug">
                {@render inlineText(block.content)}
              </h5>
            {:else if block.type === 'H5'}
              <h6 class="text-sm font-semibold text-[var(--sn-muted)] pt-0.5">
                {@render inlineText(block.content)}
              </h6>
            {:else if block.type === 'CODE'}
              {@const parsedCode = parseCodeBlock(block.content)}
              <div class="my-1.5 overflow-hidden rounded-2xl bg-[var(--sn-surface)]">
                <div class="flex items-center justify-between px-4 pt-2.5 pb-1">
                  <span class="rounded-full bg-[var(--sn-chip-bg)] px-2.5 py-0.5 text-[11px] font-mono font-medium text-[var(--sn-muted)]">
                    {parsedCode.language ?? 'plain'}
                  </span>
                  <button
                    type="button"
                    onclick={(e) => {
                      e.stopPropagation();
                      void copyCode(block, parsedCode.code);
                    }}
                    aria-label={copiedBlockId === block.id ? 'Copied code' : 'Copy code'}
                    class="sn-btn sn-btn-ghost !min-h-7 !px-2.5 !text-xs"
                  >
                    {#if copiedBlockId === block.id}
                      <Check class="h-3.5 w-3.5 text-[var(--sn-success)]" aria-hidden="true" />
                      <span>Copied</span>
                    {:else}
                      <Copy class="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    {/if}
                  </button>
                </div>
                <pre class="overflow-x-auto px-4 pb-4 pt-1 text-[13px] leading-relaxed font-mono text-[var(--sn-ink)]"><code>{parsedCode.code}</code></pre>
              </div>
            {:else if block.type === 'IMAGE'}
              {#if isRenderableImageUrl(block.content)}
                <figure class="my-1.5 overflow-hidden rounded-2xl bg-[var(--sn-surface)]">
                  <img
                    src={block.content.trim()}
                    alt="Page media block"
                    class="max-h-80 w-full object-cover"
                    loading="lazy"
                  />
                </figure>
              {:else}
                <div class="my-1.5 flex items-center gap-2.5 rounded-2xl bg-[var(--sn-surface)] px-3.5 py-3 text-sm text-[var(--sn-muted)]">
                  <ImageIcon class="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span class="truncate">{block.content}</span>
                </div>
              {/if}
            {:else}
              <p class="text-[15.5px] leading-[1.68] text-[var(--sn-ink)] whitespace-pre-wrap text-pretty py-0.5">
                {@render inlineText(block.content)}
              </p>
            {/if}
          </div>
        {/if}
      </div>
    </div>
  {/each}

  {#if onCreateBlock}
    {#each Array(emptySlotCount) as _, slotIdx (slotIdx)}
      <div class="group relative flex items-start gap-1.5 rounded-xl px-2 py-0.5 -mx-2">
        <span class="mt-2 hidden sm:flex h-5 w-4 shrink-0" aria-hidden="true"></span>

        <div class="min-w-0 flex-1">
          {#if activeSlotIndex === slotIdx}
            <div class="my-0.5 space-y-2 rounded-xl bg-[var(--sn-surface)]/90 p-2.5 ring-1 ring-[var(--sn-island-border)]">
              <div class="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onmousedown={(e) => e.preventDefault()}
                  onclick={() => {
                    slotSlashManual = !slotSlashManual;
                    slotSlashIndex = 0;
                  }}
                  aria-expanded={slotSlashOpen}
                  aria-label="Choose block type"
                  class="sn-btn sn-btn-secondary !min-h-6 !px-2.5 !text-[11px]"
                >
                  <span>{BLOCK_TYPE_LABELS[slotType]}</span>
                  <ChevronDown class="h-3 w-3 text-[var(--sn-muted)]" aria-hidden="true" />
                </button>

                {#if slotType === 'CODE'}
                  <label class="sr-only" for={`slot-lang-${slotIdx}`}>Programming language</label>
                  <input
                    id={`slot-lang-${slotIdx}`}
                    bind:value={slotLanguage}
                    list="sn-code-languages"
                    type="text"
                    placeholder="Language (e.g. java, ts)"
                    disabled={savingBlock}
                    class="w-40 rounded-full border border-[var(--sn-border)] bg-[var(--sn-bg)] px-2.5 py-0.5 text-[11px] font-mono text-[var(--sn-ink)] placeholder:text-[var(--sn-muted)] focus:outline-none"
                  />
                {/if}

                <span class="ms-auto text-[11px] text-[var(--sn-muted)]">
                  Type <kbd class="rounded bg-[var(--sn-chip-bg)] px-1 py-0.5 text-[10px]">/</kbd> for types · {slotType === 'CODE' ? 'Ctrl/Cmd+Enter' : 'Enter'} to add
                </span>
              </div>

              <textarea
                bind:this={slotTextareaEl}
                bind:value={slotContent}
                rows="1"
                aria-label="Write block content"
                placeholder={slotType === 'IMAGE' ? 'Paste image URL…' : "Type '/' for commands, or start writing…"}
                disabled={savingBlock}
                oninput={updateSlotSlashState}
                onclick={updateSlotSlashState}
                onblur={() => {
                  if (!slotSlashOpen) void commitEmptySlot(false);
                }}
                onkeydown={handleSlotKeydown}
                class={[
                  'w-full resize-none overflow-hidden bg-transparent text-[var(--sn-ink)] placeholder:text-[var(--sn-muted)] focus:outline-none',
                  getEditorTypographyClass(slotType),
                ].join(' ')}
              ></textarea>

              {#if slotSlashOpen}
                <SlashCommandMenu
                  query={slotSlashQuery}
                  activeIndex={slotSlashIndex}
                  onSelect={selectSlotSlashItem}
                  onHoverIndex={(idx) => (slotSlashIndex = idx)}
                />
              {/if}
            </div>
          {:else}
            <button
              type="button"
              onclick={() => activateEmptySlot(slotIdx)}
              aria-label="Click to add a block"
              class="flex min-h-9 w-full items-center rounded-xl px-2.5 text-left text-sm text-transparent transition-all hover:bg-[var(--sn-surface)]/75 hover:text-[var(--sn-muted)] hover:ring-1 hover:ring-[var(--sn-island-border)] focus-visible:bg-[var(--sn-surface)]/75 focus-visible:text-[var(--sn-muted)] cursor-text"
            >
              <span>Type '/' for commands, or click to write…</span>
            </button>
          {/if}
        </div>
      </div>
    {/each}
  {/if}
</div>
