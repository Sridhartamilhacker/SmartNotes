<script lang="ts">
  import { Check, Copy, GripVertical, Image as ImageIcon, Info, Trash2 } from '@lucide/svelte';
  import type {
    BlockCreationRequest,
    BlockProperties,
    BlockResponse,
    BlockType,
    BlockUpdateRequest,
  } from '../../api/pages';
  import { CODE_LANGUAGE_OPTIONS, highlightCode } from '../../utils/codeHighlight';
  import {
    getCalloutTitleProperty,
    getImageAltProperty,
    getTodoCheckedProperty,
    parseCodeBlock,
    parseInlineSegments,
    withCodeLanguageProperty,
    withTodoCheckedProperty,
  } from '../../utils/inlineFormat';
  import { parseMarkdownTable } from '../../utils/markdownBlocks';
  import { isRichTextBlockType } from '../../utils/slashCommand';
  import { workspaceStore } from '../../stores/workspace.svelte';
  import BlockEditor from './BlockEditor.svelte';

  interface Props {
    blocks: BlockResponse[];
    emptySlotCount?: number;
    savingBlock?: boolean;
    deletingBlockId?: number | null;
    onCreateBlock?: (payload: BlockCreationRequest) => Promise<BlockResponse | null>;
    onCreateBlocks?: (payloads: BlockCreationRequest[]) => Promise<BlockResponse[]>;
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
    onCreateBlocks,
    onUpdateBlock,
    onReorderBlocks,
    onDeleteBlock,
  }: Props = $props();

  let copiedBlockId = $state<number | null>(null);
  let editingBlockId = $state<number | null>(null);
  let editInitialSelection = $state<{
    offsets?: { start: number; end: number };
    openFormatMenuAt?: { x: number; y: number };
  } | undefined>(undefined);

  let activeSlotIndex = $state<number | null>(null);
  let slotNonce = $state(0);

  let draggedBlockId = $state<number | null>(null);
  let dropTarget = $state<{ blockId: number; position: 'before' | 'after' } | null>(null);
  let listEl = $state<HTMLDivElement | null>(null);
  let activeHighlightId = $state<number | null>(null);

  $effect(() => {
    const targetId = workspaceStore.highlightedBlockId;
    if (targetId === null) {
      activeHighlightId = null;
      return;
    }
    const exists = blocks.some((b) => b.id === targetId);
    if (!exists || !listEl) return;

    activeHighlightId = targetId;
    const targetEl = listEl.querySelector<HTMLElement>(`[data-block-id="${targetId}"]`);
    if (targetEl) {
      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      targetEl.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }

    const timer = setTimeout(() => {
      if (workspaceStore.highlightedBlockId === targetId) {
        workspaceStore.clearHighlightedBlock();
      }
      if (activeHighlightId === targetId) {
        activeHighlightId = null;
      }
    }, 2400);

    return () => clearTimeout(timer);
  });

  const numberedListIndices = $derived.by(() => {
    let counter = 0;
    return blocks.map((block) => {
      if (block.type === 'NUMBERED_LIST') {
        counter += 1;
        return counter;
      }
      counter = 0;
      return 0;
    });
  });

  function isRenderableImageUrl(value: string): boolean {
    const trimmed = value.trim();
    return (
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('/') ||
      trimmed.startsWith('data:image/')
    );
  }

  function nextSortOrder(): number {
    return blocks.length === 0 ? 0 : Math.max(...blocks.map((b) => b.sortOrder)) + 1;
  }

  async function handleCodeLanguageChange(block: BlockResponse, code: string, nextLang: string) {
    if (!onUpdateBlock || savingBlock) return;
    await onUpdateBlock(block.id, {
      type: 'CODE',
      content: code,
      properties: withCodeLanguageProperty(block.properties, nextLang === 'plain' ? null : nextLang),
    });
  }

  async function handleToggleTodo(block: BlockResponse) {
    if (!onUpdateBlock || savingBlock) return;
    const nextChecked = !getTodoCheckedProperty(block.properties);
    await onUpdateBlock(block.id, {
      type: 'TODO',
      content: block.content,
      properties: withTodoCheckedProperty(block.properties, nextChecked),
    });
  }

  function startEditing(
    block: BlockResponse,
    selection?: {
      offsets?: { start: number; end: number };
      openFormatMenuAt?: { x: number; y: number };
    },
  ) {
    if (!onUpdateBlock) return;
    activeSlotIndex = null;
    editingBlockId = block.id;
    editInitialSelection = selection;
  }

  function handleRenderedContextMenu(event: MouseEvent, block: BlockResponse) {
    if (!onUpdateBlock || !isRichTextBlockType(block.type)) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;

    const range = sel.getRangeAt(0);
    const container = event.currentTarget as HTMLElement;
    if (!container.contains(range.commonAncestorContainer)) return;

    const preStart = range.cloneRange();
    preStart.selectNodeContents(container);
    preStart.setEnd(range.startContainer, range.startOffset);
    const start = preStart.toString().length;

    const preEnd = range.cloneRange();
    preEnd.selectNodeContents(container);
    preEnd.setEnd(range.endContainer, range.endOffset);
    const end = preEnd.toString().length;
    if (start === end) return;

    event.preventDefault();
    startEditing(block, {
      offsets: { start, end },
      openFormatMenuAt: { x: event.clientX, y: event.clientY },
    });
  }

  async function commitEdit(
    blockId: number,
    payload: { type: BlockType; content: string; properties?: BlockProperties | null },
  ): Promise<boolean> {
    if (!onUpdateBlock) return false;
    const updated = await onUpdateBlock(blockId, {
      type: payload.type,
      content: payload.content,
      properties: payload.properties,
    });
    if (updated) {
      editingBlockId = null;
      editInitialSelection = undefined;
      return true;
    }
    return false;
  }

  async function commitSlot(payload: {
    type: BlockType;
    content: string;
    properties?: BlockProperties | null;
    continueToNext: boolean;
  }): Promise<boolean> {
    if (!onCreateBlock) return false;
    const created = await onCreateBlock({
      type: payload.type,
      content: payload.content,
      properties: payload.properties,
      sortOrder: nextSortOrder(),
    });
    if (created) {
      if (payload.continueToNext) {
        slotNonce += 1;
      } else {
        activeSlotIndex = null;
      }
      return true;
    }
    return false;
  }

  async function handleEditPasteBlocks(
    block: BlockResponse,
    parsedBlocks: Array<{ type: BlockType; content: string; properties?: BlockProperties | null }>,
    current: {
      type: BlockType;
      content: string;
      properties?: BlockProperties | null;
      hasExistingText: boolean;
    },
  ) {
    if (!onCreateBlocks || !onUpdateBlock) return;
    let remaining = parsedBlocks;

    if (!current.hasExistingText) {
      await onUpdateBlock(block.id, {
        type: parsedBlocks[0].type,
        content: parsedBlocks[0].content,
        properties: parsedBlocks[0].properties ?? {},
      });
      remaining = parsedBlocks.slice(1);
    } else if (parsedBlocks[0].type === 'TEXT') {
      await onUpdateBlock(block.id, {
        type: current.type,
        content: current.content,
        properties: current.properties,
      });
      remaining = parsedBlocks.slice(1);
    } else {
      await onUpdateBlock(block.id, {
        type: current.type,
        content: current.content,
        properties: current.properties,
      });
    }

    if (remaining.length > 0) {
      const baseOrder = nextSortOrder();
      const created = await onCreateBlocks(
        remaining.map((item, idx) => ({
          type: item.type,
          content: item.content,
          properties: item.properties ?? null,
          sortOrder: baseOrder + idx,
        })),
      );
      if (created.length > 0 && onReorderBlocks) {
        const createdIds = new Set(created.map((b) => b.id));
        const existingIds = blocks.filter((b) => !createdIds.has(b.id)).map((b) => b.id);
        const anchorIdx = existingIds.indexOf(block.id);
        if (anchorIdx !== -1 && anchorIdx < existingIds.length - 1) {
          existingIds.splice(anchorIdx + 1, 0, ...created.map((b) => b.id));
          await onReorderBlocks(existingIds);
        }
      }
    }
    editingBlockId = null;
    editInitialSelection = undefined;
  }

  async function handleSlotPasteBlocks(
    parsedBlocks: Array<{ type: BlockType; content: string; properties?: BlockProperties | null }>,
    current: {
      type: BlockType;
      content: string;
      properties?: BlockProperties | null;
      hasExistingText: boolean;
    },
  ) {
    if (!onCreateBlocks) return;
    const baseOrder = nextSortOrder();
    const toCreate = current.hasExistingText
      ? [
          {
            type: current.type,
            content: current.content.trim(),
            properties: current.properties ?? null,
          },
          ...parsedBlocks,
        ]
      : parsedBlocks;
    await onCreateBlocks(
      toCreate.map((item, idx) => ({
        type: item.type,
        content: item.content,
        properties: item.properties ?? null,
        sortOrder: baseOrder + idx,
      })),
    );
    activeSlotIndex = null;
  }

  // Drag-and-drop reordering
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
    if (draggedBlockId === null || draggedBlockId === targetBlockId || !onReorderBlocks) return;
    event.preventDefault();
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const position = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    if (dropTarget?.blockId !== targetBlockId || dropTarget.position !== position) {
      dropTarget = { blockId: targetBlockId, position };
    }
  }

  function handleDrop(event: DragEvent, targetBlockId: number) {
    event.preventDefault();
    if (draggedBlockId === null || draggedBlockId === targetBlockId || !onReorderBlocks) {
      handleDragEnd();
      return;
    }
    const position = dropTarget?.position ?? 'before';
    const ids = blocks.map((b) => b.id);
    const fromIdx = ids.indexOf(draggedBlockId);
    if (fromIdx === -1) return handleDragEnd();

    ids.splice(fromIdx, 1);
    const targetIdx = ids.indexOf(targetBlockId);
    if (targetIdx === -1) return handleDragEnd();

    ids.splice(position === 'after' ? targetIdx + 1 : targetIdx, 0, draggedBlockId);
    handleDragEnd();
    void onReorderBlocks(ids);
  }

  function handleDragEnd() {
    draggedBlockId = null;
    dropTarget = null;
  }

  async function copyCode(block: BlockResponse, codeText: string) {
    try {
      await navigator.clipboard.writeText(codeText);
      copiedBlockId = block.id;
      setTimeout(() => {
        if (copiedBlockId === block.id) copiedBlockId = null;
      }, 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }
</script>

{#snippet inlineText(text: string)}
  {#each parseInlineSegments(text) as seg, idx (idx)}
    {#if seg.formula}
      <code class="rounded bg-[var(--sn-chip-bg)] px-1.5 py-0.5 text-[0.9em] font-mono italic text-[var(--sn-accent)]">{seg.text}</code>
    {:else if seg.code}
      <code class="rounded bg-[var(--sn-surface)] px-1.5 py-0.5 text-[0.88em] font-mono text-[var(--sn-ink)]">{seg.text}</code>
    {:else if seg.strike}
      <del class="line-through text-[var(--sn-muted)]">{seg.text}</del>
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

<div bind:this={listEl} role="list" aria-label="Page blocks" class="space-y-1">
  {#each blocks as block, blockIdx (block.id)}
    <div
      role="listitem"
      data-block-id={block.id}
      data-highlighted={activeHighlightId === block.id ? 'true' : undefined}
      draggable={Boolean(onReorderBlocks) && editingBlockId !== block.id}
      ondragstart={(e) => handleDragStart(e, block.id)}
      ondragover={(e) => handleDragOver(e, block.id)}
      ondrop={(e) => handleDrop(e, block.id)}
      ondragend={handleDragEnd}
      class={[
        'group relative flex items-start gap-1.5 rounded-xl px-2 py-1 -mx-2 transition-colors hover:bg-[var(--sn-surface)]/75',
        block.parentBlockId !== null ? 'ms-6 border-s-2 border-[var(--sn-border)] ps-3' : '',
        draggedBlockId === block.id ? 'opacity-45' : '',
        activeHighlightId === block.id ? 'sn-block-highlight' : '',
      ].join(' ')}
    >
      {#if dropTarget?.blockId === block.id && dropTarget.position === 'before'}
        <div aria-hidden="true" class="pointer-events-none absolute inset-x-2 -top-0.5 h-0.5 rounded-full bg-[var(--sn-accent)]"></div>
      {/if}
      {#if dropTarget?.blockId === block.id && dropTarget.position === 'after'}
        <div aria-hidden="true" class="pointer-events-none absolute inset-x-2 -bottom-0.5 h-0.5 rounded-full bg-[var(--sn-accent)]"></div>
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
          {@const parsed =
            block.type === 'CODE' ? parseCodeBlock(block.content, block.properties) : null}
          <BlockEditor
            mode="edit"
            initialType={block.type}
            initialContent={parsed ? parsed.code : block.content}
            initialProperties={block.properties ?? null}
            initialLanguage={parsed?.language ?? ''}
            saving={savingBlock}
            initialSelection={editInitialSelection}
            onCommit={(payload) => commitEdit(block.id, payload)}
            onCancel={() => {
              editingBlockId = null;
              editInitialSelection = undefined;
            }}
            onPasteBlocks={onCreateBlocks
              ? (items, current) => handleEditPasteBlocks(block, items, current)
              : undefined}
          />
        {:else}
          <div
            role="button"
            tabindex="0"
            onclick={(e) => {
              if ((e.target as Element | null)?.closest('[data-sn-todo-control]')) return;
              startEditing(block);
            }}
            oncontextmenu={(e) => handleRenderedContextMenu(e, block)}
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
            {:else if block.type === 'H6'}
              <h6 class="text-xs font-semibold uppercase tracking-wider text-[var(--sn-muted)] pt-0.5">
                {@render inlineText(block.content)}
              </h6>
            {:else if block.type === 'BULLETED_LIST'}
              <div class="flex items-start gap-2.5 py-0.5">
                <span aria-hidden="true" class="mt-[0.68em] h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--sn-ink)]"></span>
                <p class="min-w-0 flex-1 text-[15.5px] leading-[1.68] text-[var(--sn-ink)] whitespace-pre-wrap text-pretty">
                  {@render inlineText(block.content)}
                </p>
              </div>
            {:else if block.type === 'NUMBERED_LIST'}
              <div class="flex items-start gap-2.5 py-0.5">
                <span class="min-w-[1.5rem] shrink-0 text-right font-mono text-[14.5px] leading-[1.68] text-[var(--sn-muted)] select-none tabular-nums">
                  {numberedListIndices[blockIdx]}.
                </span>
                <p class="min-w-0 flex-1 text-[15.5px] leading-[1.68] text-[var(--sn-ink)] whitespace-pre-wrap text-pretty">
                  {@render inlineText(block.content)}
                </p>
              </div>
            {:else if block.type === 'TODO'}
              {@const isChecked = getTodoCheckedProperty(block.properties)}
              {@const todoInputId = `sn-todo-${block.id}`}
              {@const todoTextId = `sn-todo-text-${block.id}`}
              <div class="flex items-start gap-2 py-0.5">
                <label
                  for={todoInputId}
                  data-sn-todo-control=""
                  class="inline-flex min-h-6 min-w-6 shrink-0 items-center justify-center -ms-1 -mt-0.5 cursor-pointer"
                >
                  <input
                    id={todoInputId}
                    type="checkbox"
                    checked={isChecked}
                    disabled={savingBlock || !onUpdateBlock}
                    aria-labelledby={todoTextId}
                    onclick={(e) => e.stopPropagation()}
                    onkeydown={(e) => e.stopPropagation()}
                    onchange={(e) => {
                      e.stopPropagation();
                      void handleToggleTodo(block);
                    }}
                    class="h-4 w-4 cursor-pointer rounded border border-[var(--sn-border)] accent-[var(--sn-accent)] disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </label>
                <p
                  id={todoTextId}
                  class={[
                    'min-w-0 flex-1 text-[15.5px] leading-[1.68] whitespace-pre-wrap text-pretty transition-colors',
                    isChecked ? 'line-through text-[var(--sn-muted)]' : 'text-[var(--sn-ink)]',
                  ].join(' ')}
                >
                  {@render inlineText(block.content)}
                </p>
              </div>
            {:else if block.type === 'QUOTE'}
              <blockquote class="my-1 border-s-3 border-[var(--sn-accent)] ps-3.5 py-0.5 text-[15.5px] leading-[1.68] italic text-[var(--sn-muted)] whitespace-pre-wrap text-pretty">
                {@render inlineText(block.content)}
              </blockquote>
            {:else if block.type === 'CALLOUT'}
              {@const calloutTitle = getCalloutTitleProperty(block.properties)}
              {@const calloutTitleId = `sn-callout-title-${block.id}`}
              <div
                role="note"
                aria-labelledby={calloutTitle ? calloutTitleId : undefined}
                aria-label={calloutTitle ? undefined : 'Callout'}
                class="my-1.5 flex items-start gap-3 rounded-2xl border border-[var(--sn-island-border)] bg-[var(--sn-surface)] px-4 py-3"
              >
                <Info class="mt-0.5 h-4 w-4 shrink-0 text-[var(--sn-accent)]" aria-hidden="true" />
                <div class="min-w-0 flex-1 space-y-0.5">
                  {#if calloutTitle}
                    <p id={calloutTitleId} class="text-sm font-semibold text-[var(--sn-ink)] leading-snug">{calloutTitle}</p>
                  {/if}
                  <p class="text-[15px] leading-[1.65] text-[var(--sn-ink)] whitespace-pre-wrap text-pretty">
                    {@render inlineText(block.content)}
                  </p>
                </div>
              </div>
            {:else if block.type === 'DIVIDER'}
              <div class="py-2">
                <hr class="my-1 border-0 border-t border-[var(--sn-island-border)]" />
              </div>
            {:else if block.type === 'TABLE'}
              {@const parsedTable = parseMarkdownTable(block.content)}
              {#if parsedTable}
                <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
                <div
                  tabindex="0"
                  role="region"
                  aria-label="Data table"
                  class="sn-table-wrapper my-1.5 rounded-2xl border border-[var(--sn-island-border)] bg-[var(--sn-bg)]"
                >
                  <table class="sn-table w-full text-left text-sm">
                    <thead class="bg-[var(--sn-surface)]">
                      <tr>
                        {#each parsedTable.headers as header, hIdx (hIdx)}
                          <th
                            scope="col"
                            class="border-b border-e border-[var(--sn-island-border)] last:border-e-0 px-3.5 py-2 text-xs font-semibold text-[var(--sn-ink)] bg-[var(--sn-surface)]"
                          >
                            {@render inlineText(header)}
                          </th>
                        {/each}
                      </tr>
                    </thead>
                    <tbody>
                      {#each parsedTable.rows as row, rIdx (rIdx)}
                        <tr>
                          {#each row as cell, cIdx (cIdx)}
                            <td
                              data-label={parsedTable.headers[cIdx] ?? ''}
                              class="border-b border-e border-[var(--sn-island-border)] last:border-e-0 px-3.5 py-2 text-[var(--sn-ink)]"
                            >
                              {@render inlineText(cell)}
                            </td>
                          {/each}
                        </tr>
                      {/each}
                    </tbody>
                  </table>
                </div>
              {:else}
                <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
                <pre
                  role="region"
                  tabindex="0"
                  aria-label="Table markdown"
                  class="my-1.5 overflow-x-auto rounded-2xl border border-[var(--sn-island-border)] bg-[var(--sn-surface)] px-4 py-3 text-[13.5px] leading-relaxed font-mono text-[var(--sn-ink)] whitespace-pre"
                >{block.content}</pre>
              {/if}
            {:else if block.type === 'CODE'}
              {@const parsedCode = parseCodeBlock(block.content, block.properties)}
              {@const currentLang = parsedCode.language ?? 'plain'}
              <div class="my-1.5 overflow-hidden rounded-2xl border border-[var(--sn-island-border)] bg-[var(--sn-surface)]">
                <div class="flex items-center justify-between px-4 pt-2.5 pb-1">
                  <select
                    aria-label="Code language"
                    value={currentLang}
                    disabled={savingBlock || !onUpdateBlock}
                    onclick={(e) => e.stopPropagation()}
                    onchange={(e) => {
                      e.stopPropagation();
                      void handleCodeLanguageChange(block, parsedCode.code, e.currentTarget.value);
                    }}
                    class="rounded-full bg-[var(--sn-chip-bg)] px-2.5 py-0.5 text-[11px] font-mono font-medium text-[var(--sn-muted)] hover:bg-[var(--sn-chip-hover)] hover:text-[var(--sn-ink)] cursor-pointer focus:outline-none"
                  >
                    {#if !CODE_LANGUAGE_OPTIONS.includes(currentLang)}
                      <option value={currentLang}>{currentLang}</option>
                    {/if}
                    {#each CODE_LANGUAGE_OPTIONS as lang (lang)}
                      <option value={lang}>{lang}</option>
                    {/each}
                  </select>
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
                <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
                <pre
                  role="region"
                  tabindex="0"
                  aria-label={`${currentLang} code block`}
                  class="overflow-x-auto px-4 pb-4 pt-1 text-[14.5px] leading-relaxed font-mono text-[var(--sn-ink)]"
                ><code>{#each highlightCode(parsedCode.code, parsedCode.language) as token, idx (idx)}{#if token.type === 'plain'}{token.text}{:else}<span class={`sn-syn-${token.type}`}>{token.text}</span>{/if}{/each}</code></pre>
              </div>
            {:else if block.type === 'IMAGE'}
              {@const imageAlt = getImageAltProperty(block.properties) ?? 'Page media block'}
              {#if isRenderableImageUrl(block.content)}
                <figure class="my-1.5 overflow-hidden rounded-2xl bg-[var(--sn-surface)]">
                  <img
                    src={block.content.trim()}
                    alt={imageAlt}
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
            {#key slotNonce}
              <BlockEditor
                mode="create"
                initialType="TEXT"
                initialContent=""
                saving={savingBlock}
                onCommit={commitSlot}
                onCancel={() => {
                  activeSlotIndex = null;
                }}
                onPasteBlocks={onCreateBlocks ? handleSlotPasteBlocks : undefined}
              />
            {/key}
          {:else}
            <button
              type="button"
              onclick={() => {
                editingBlockId = null;
                activeSlotIndex = slotIdx;
                slotNonce += 1;
              }}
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
