<script lang="ts">
  import { ChevronRight, FileText, LoaderCircle, Plus, Trash2 } from '@lucide/svelte';
  import type { PageResponse } from '../../api/pages';
  import { workspaceStore } from '../../stores/workspace.svelte';
  import { parsePageTitle } from '../../utils/pageTitle';
  import SidebarTreeItem from './SidebarTreeItem.svelte';

  interface Props {
    page: PageResponse;
    depth: number;
    isExpandedSidebar: boolean;
  }

  let { page, depth, isExpandedSidebar }: Props = $props();

  const state = $derived(workspaceStore.nodeStates[page.id]);
  const isNodeOpen = $derived(Boolean(state?.expanded));
  const isLoading = $derived(Boolean(state?.loading));
  const isSelected = $derived(workspaceStore.selectedPage?.id === page.id);
  const parsedTitle = $derived(parsePageTitle(page.title));
</script>

<li>
  <div
    class="sn-tree-row group gap-1 pe-2"
    data-active={isSelected ? 'true' : 'false'}
    style:padding-inline-start={isExpandedSidebar ? `${12 + depth * 14}px` : '20px'}
  >
    {#if isExpandedSidebar}
      <button
        type="button"
        onclick={(e) => {
          e.stopPropagation();
          void workspaceStore.toggleTreeNode(page.id);
        }}
        aria-expanded={isNodeOpen}
        aria-label={isNodeOpen ? `Collapse subpages of ${page.title}` : `Expand subpages of ${page.title}`}
        class="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--sn-muted)] hover:bg-[var(--sn-chip-bg)] hover:text-[var(--sn-ink)] transition-colors"
      >
        {#if isLoading}
          <LoaderCircle class="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        {:else}
          <ChevronRight
            class={`h-3.5 w-3.5 transition-transform duration-150 ${isNodeOpen ? 'rotate-90' : ''}`}
            aria-hidden="true"
          />
        {/if}
      </button>
    {/if}

    <button
      type="button"
      onclick={() => workspaceStore.selectPage(page)}
      aria-current={isSelected ? 'page' : undefined}
      aria-label={!isExpandedSidebar ? page.title : undefined}
      class={[
        'flex flex-1 items-center gap-2 min-w-0 py-1.5 text-left',
        !isExpandedSidebar ? 'justify-center w-10' : '',
      ].join(' ')}
    >
      <span class="flex h-5 w-5 shrink-0 items-center justify-center">
        {#if parsedTitle.icon}
          <span class="text-sm leading-none" aria-hidden="true">{parsedTitle.icon}</span>
        {:else}
          <FileText
            class={`h-4 w-4 ${isSelected ? 'text-[var(--sn-accent)]' : 'text-[var(--sn-muted)]'}`}
            aria-hidden="true"
          />
        {/if}
      </span>
      <span
        class={[
          'truncate text-[13.5px] leading-snug transition-opacity duration-200',
          isExpandedSidebar ? 'opacity-100' : 'opacity-0 w-0 overflow-hidden',
        ].join(' ')}
      >
        {parsedTitle.text || 'Untitled'}
      </span>
    </button>

    {#if isExpandedSidebar}
      <div
        class={[
          'flex items-center gap-0.5 shrink-0 transition-opacity duration-150',
          isSelected
            ? 'opacity-100'
            : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100',
        ].join(' ')}
      >
        <button
          type="button"
          onclick={(e) => {
            e.stopPropagation();
            void workspaceStore.createPage(page.id);
          }}
          disabled={workspaceStore.creatingPage}
          aria-label={`Add subpage inside ${parsedTitle.text || 'Untitled'}`}
          title="Add subpage"
          class="sn-btn sn-btn-ghost !min-h-6 !min-w-6 !p-1"
        >
          <Plus class="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onclick={(e) => {
            e.stopPropagation();
            void workspaceStore.deletePage(page.id);
          }}
          disabled={workspaceStore.deletingPageId === page.id}
          aria-label={`Delete ${parsedTitle.text || 'Untitled'}`}
          title="Delete page"
          class="sn-btn sn-btn-ghost !min-h-6 !min-w-6 !p-1 hover:!text-[var(--sn-danger)] hover:!bg-[var(--sn-danger-surface)]"
        >
          <Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    {/if}
  </div>

  {#if isExpandedSidebar && isNodeOpen && state}
    <ul class="mt-0.5 space-y-0.5">
      {#if state.error}
        <li
          class="text-xs text-[var(--sn-danger)] py-1"
          style:padding-inline-start={`${38 + depth * 14}px`}
        >
          {state.error}
        </li>
      {:else if state.loaded && state.children.length === 0}
        <li
          class="text-xs text-[var(--sn-muted)] py-1 italic"
          style:padding-inline-start={`${38 + depth * 14}px`}
        >
          No pages inside
        </li>
      {:else}
        {#each state.children as child (child.id)}
          <SidebarTreeItem page={child} depth={depth + 1} {isExpandedSidebar} />
        {/each}
      {/if}
    </ul>
  {/if}
</li>
