<script lang="ts">
  import {
    Code,
    Heading1,
    Heading2,
    Heading3,
    Heading4,
    Heading5,
    Heading6,
    Image as ImageIcon,
    Info,
    List,
    ListOrdered,
    Minus,
    Quote,
    SquareCheck,
    Table,
    Type,
  } from '@lucide/svelte';
  import { filterSlashCommands, type SlashCommandItem } from '../../utils/slashCommand';

  interface Props {
    query: string;
    activeIndex: number;
    onSelect: (item: SlashCommandItem) => void;
    onHoverIndex: (index: number) => void;
  }

  let { query, activeIndex, onSelect, onHoverIndex }: Props = $props();

  const items = $derived(filterSlashCommands(query));
</script>

<div
  role="listbox"
  aria-label="Block types"
  class="sn-island z-30 mt-1.5 w-72 overflow-hidden bg-[var(--sn-elevated)] p-1.5"
>
  <div class="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--sn-muted)]">
    Turn into
  </div>

  {#if items.length === 0}
    <p class="px-2.5 py-2 text-xs text-[var(--sn-muted)] italic">No matching block type</p>
  {:else}
    <div class="max-h-72 overflow-y-auto space-y-0.5">
      {#each items as item, idx (item.type)}
        {@const isActive = idx === activeIndex}
        <button
          type="button"
          role="option"
          aria-selected={isActive}
          onmouseenter={() => onHoverIndex(idx)}
          onmousedown={(e) => {
            e.preventDefault();
            onSelect(item);
          }}
          class={[
            'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left transition-colors cursor-pointer',
            isActive ? 'bg-[var(--sn-hover)]' : 'hover:bg-[var(--sn-hover)]/60',
          ].join(' ')}
        >
          <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--sn-surface)] text-[var(--sn-ink)]">
            {#if item.type === 'H1'}
              <Heading1 class="h-4 w-4" aria-hidden="true" />
            {:else if item.type === 'H2'}
              <Heading2 class="h-4 w-4" aria-hidden="true" />
            {:else if item.type === 'H3'}
              <Heading3 class="h-4 w-4" aria-hidden="true" />
            {:else if item.type === 'H4'}
              <Heading4 class="h-4 w-4" aria-hidden="true" />
            {:else if item.type === 'H5'}
              <Heading5 class="h-4 w-4" aria-hidden="true" />
            {:else if item.type === 'H6'}
              <Heading6 class="h-4 w-4" aria-hidden="true" />
            {:else if item.type === 'BULLETED_LIST'}
              <List class="h-4 w-4" aria-hidden="true" />
            {:else if item.type === 'NUMBERED_LIST'}
              <ListOrdered class="h-4 w-4" aria-hidden="true" />
            {:else if item.type === 'TODO'}
              <SquareCheck class="h-4 w-4" aria-hidden="true" />
            {:else if item.type === 'QUOTE'}
              <Quote class="h-4 w-4" aria-hidden="true" />
            {:else if item.type === 'CALLOUT'}
              <Info class="h-4 w-4" aria-hidden="true" />
            {:else if item.type === 'CODE'}
              <Code class="h-4 w-4" aria-hidden="true" />
            {:else if item.type === 'DIVIDER'}
              <Minus class="h-4 w-4" aria-hidden="true" />
            {:else if item.type === 'TABLE'}
              <Table class="h-4 w-4" aria-hidden="true" />
            {:else if item.type === 'IMAGE'}
              <ImageIcon class="h-4 w-4" aria-hidden="true" />
            {:else}
              <Type class="h-4 w-4" aria-hidden="true" />
            {/if}
          </span>

          <span class="min-w-0 flex-1">
            <span class="block text-xs font-semibold text-[var(--sn-ink)]">{item.label}</span>
            <span class="block truncate text-[11px] text-[var(--sn-muted)]">{item.description}</span>
          </span>

          <span class="shrink-0 font-mono text-[10px] text-[var(--sn-muted)]">{item.command}</span>
        </button>
      {/each}
    </div>
  {/if}
</div>
