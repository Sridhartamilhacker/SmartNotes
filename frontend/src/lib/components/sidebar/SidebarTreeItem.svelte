<script lang="ts">
  import {
    ChevronRight,
    Download,
    FileText,
    LoaderCircle,
    MoreHorizontal,
    Plus,
    Trash2,
  } from '@lucide/svelte';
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

  let actionPopoverEl = $state<HTMLDivElement | null>(null);
  let menuOpen = $state(false);

  const actionPopoverId = $derived(`page-actions-${page.id}`);
  const nodeState = $derived(workspaceStore.nodeStates[page.id]);
  const isNodeOpen = $derived(Boolean(nodeState?.expanded));
  const isLoading = $derived(Boolean(nodeState?.loading));
  const isSelected = $derived(workspaceStore.selectedPage?.id === page.id);
  const isExporting = $derived(workspaceStore.exportingPageId === page.id);
  const isDeleting = $derived(workspaceStore.deletingPageId === page.id);
  const parsedTitle = $derived(parsePageTitle(page.title));

  function handleActionPopoverToggle(event: Event) {
    const toggleEvent = event as ToggleEvent;
    const isOpen = toggleEvent.newState === 'open';
    menuOpen = isOpen;
    if (isOpen) {
      workspaceStore.setOpenPageMenuId(page.id);
    } else if (workspaceStore.openPageMenuId === page.id) {
      workspaceStore.setOpenPageMenuId(null);
    }
  }

  function closeActionPopover() {
    actionPopoverEl?.hidePopover?.();
  }

  async function handleExportClick(event: MouseEvent) {
    event.stopPropagation();
    closeActionPopover();
    await workspaceStore.exportPage(page.id);
  }

  async function handleDeleteClick(event: MouseEvent) {
    event.stopPropagation();
    closeActionPopover();
    await workspaceStore.deletePage(page.id);
  }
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
          isSelected || menuOpen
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
          popovertarget={actionPopoverId}
          onclick={(e) => e.stopPropagation()}
          disabled={isDeleting || isExporting}
          aria-expanded={menuOpen}
          aria-label={`More actions for ${parsedTitle.text || 'Untitled'}`}
          title="More actions"
          class={[
            'sn-btn sn-btn-ghost !min-h-6 !min-w-6 !p-1',
            menuOpen ? '!bg-[var(--sn-chip-bg)] !text-[var(--sn-ink)]' : '',
          ].join(' ')}
        >
          {#if isExporting || isDeleting}
            <LoaderCircle class="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          {:else}
            <MoreHorizontal class="h-3.5 w-3.5" aria-hidden="true" />
          {/if}
        </button>
        <div
          bind:this={actionPopoverEl}
          id={actionPopoverId}
          popover="auto"
          aria-label={`Actions for ${parsedTitle.text || 'Untitled'}`}
          ontoggle={handleActionPopoverToggle}
          class="sn-action-popover"
        >
          <div class="flex flex-col gap-0.5">
            <button
              type="button"
              onclick={handleExportClick}
              disabled={workspaceStore.exportingPageId !== null}
              class="sn-tree-row gap-2 px-2.5 py-1.5 !text-xs disabled:opacity-50"
            >
              <Download class="h-3.5 w-3.5 shrink-0 text-[var(--sn-muted)]" aria-hidden="true" />
              <span>Export</span>
            </button>

            <hr aria-hidden="true" class="my-1 border-[var(--sn-island-border)]" />

            <button
              type="button"
              onclick={handleDeleteClick}
              disabled={isDeleting}
              class="sn-tree-row gap-2 px-2.5 py-1.5 !text-xs hover:!bg-[var(--sn-danger-surface)] hover:!text-[var(--sn-danger)] disabled:opacity-50"
            >
              <Trash2 class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      </div>
    {/if}
  </div>

  {#if isExpandedSidebar && isNodeOpen && nodeState}
    <ul class="mt-0.5 space-y-0.5">
      {#if nodeState.error}
        <li
          class="text-xs text-[var(--sn-danger)] py-1"
          style:padding-inline-start={`${38 + depth * 14}px`}
        >
          {nodeState.error}
        </li>
      {:else if nodeState.loaded && nodeState.children.length === 0}
        <li
          class="text-xs text-[var(--sn-muted)] py-1 italic"
          style:padding-inline-start={`${38 + depth * 14}px`}
        >
          No pages inside
        </li>
      {:else}
        {#each nodeState.children as child (child.id)}
          <SidebarTreeItem page={child} depth={depth + 1} {isExpandedSidebar} />
        {/each}
      {/if}
    </ul>
  {/if}
</li>
