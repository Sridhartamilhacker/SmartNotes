<script lang="ts">
  import { ChevronRight, CircleAlert, FolderLock, Plus, RefreshCw, Search, Trash2 } from '@lucide/svelte';
  import { workspaceStore } from '../../stores/workspace.svelte';
  import SidebarTreeItem from './SidebarTreeItem.svelte';
  import TrashPopover from './TrashPopover.svelte';

  let closeTimer: ReturnType<typeof setTimeout> | null = null;
  let asideEl = $state<HTMLElement | null>(null);

  const hoverOpen = $derived(workspaceStore.sidebarHoverOpen);
  const privateNotesOpen = $derived(workspaceStore.privateNotesOpen);
  const trashOpen = $derived(workspaceStore.trashOpen);
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform);
  const searchShortcutLabel = isMac ? '⌘K' : 'Ctrl K';
  const searchAriaHint = `Shift × 2 or ${searchShortcutLabel}`;

  function clearCloseTimer() {
    if (closeTimer !== null) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
  }

  function handleAsideEnter() {
    clearCloseTimer();
    workspaceStore.setSidebarHoverOpen(true);
  }

  function handleAsideLeave() {
    clearCloseTimer();
    if (workspaceStore.trashOpen || workspaceStore.openPageMenuId !== null) return;
    closeTimer = setTimeout(() => {
      if (!workspaceStore.trashOpen && workspaceStore.openPageMenuId === null) {
        workspaceStore.setSidebarHoverOpen(false);
      }
    }, 160);
  }

  function handleFocusIn() {
    clearCloseTimer();
    workspaceStore.setSidebarHoverOpen(true);
  }

  function handleFocusOut(event: FocusEvent) {
    const current = event.currentTarget as HTMLElement | null;
    const next = event.relatedTarget as Node | null;
    if (current && (!next || !current.contains(next))) {
      handleAsideLeave();
    }
  }
</script>

<!-- JetBrains Islands Floating Sidebar: 68px folded icon rail, 272px Notion-style hover drawer -->
<div class="sn-sidebar-shell relative z-40 h-full w-[68px] shrink-0">
  <aside
    bind:this={asideEl}
    id="workspace-sidebar"
    aria-label="Workspace sidebar"
    onmouseenter={handleAsideEnter}
    onmouseleave={handleAsideLeave}
    onfocusin={handleFocusIn}
    onfocusout={handleFocusOut}
    style:width={hoverOpen ? '272px' : '68px'}
    class={[
      'sn-sidebar-aside sn-island absolute inset-y-0 start-0 flex h-full flex-col overflow-hidden bg-[var(--sn-sidebar)] text-[var(--sn-ink)] select-none transition-[width,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
      hoverOpen ? 'shadow-2xl shadow-black/25 dark:shadow-black/70' : '',
    ].join(' ')}
  >
    <!-- Top: S Logo anchored cleanly in the 68px rail -->
    <div class="flex h-16 shrink-0 items-center">
      <div class="flex w-[68px] shrink-0 items-center justify-center">
        <span
          aria-hidden="true"
          class="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--sn-accent)] text-sm font-bold text-[var(--sn-accent-ink)] shadow-sm"
        >
          S
        </span>
      </div>
      <span
        class={[
          'truncate text-sm font-semibold tracking-tight whitespace-nowrap transition-opacity duration-200',
          hoverOpen ? 'opacity-100' : 'opacity-0 pointer-events-none',
        ].join(' ')}
      >
        SmartNotes
      </span>
    </div>

    <!-- Main Nav: Search & Private Notes icon always visible when folded; full tree revealed on hover -->
    <nav aria-label="Workspace navigation" class="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain py-2 space-y-2">
      <div class={hoverOpen ? 'px-2.5' : 'flex justify-center'}>
        <button
          type="button"
          onclick={() => workspaceStore.setQuickSearchOpen(true)}
          aria-label={`Search notes (${searchAriaHint})`}
          title={`Search notes (${searchAriaHint})`}
          class={[
            'sn-tree-row gap-2',
            hoverOpen ? 'px-2.5 py-1.5' : '!w-10 !h-10 justify-center rounded-xl',
          ].join(' ')}
        >
          <Search class="h-4 w-4 shrink-0 text-[var(--sn-muted)]" aria-hidden="true" />
          {#if hoverOpen}
            <span class="min-w-0 flex-1 truncate text-sm font-medium whitespace-nowrap text-[var(--sn-muted)]">
              Search
            </span>
            <kbd class="sn-kbd shrink-0">Shift × 2</kbd>
          {/if}
        </button>
      </div>

      <section aria-labelledby="private-notes-heading" class="space-y-1.5">
        <div class={hoverOpen ? 'flex items-center justify-between gap-1 px-2.5' : 'flex justify-center'}>
          <button
            id="private-notes-heading"
            type="button"
            onclick={() => workspaceStore.togglePrivateNotes()}
            aria-expanded={privateNotesOpen}
            aria-controls="private-notes-tree"
            aria-label={!hoverOpen ? 'Private Notes' : undefined}
            title={!hoverOpen ? 'Private Notes' : undefined}
            class={[
              'sn-tree-row gap-1.5',
              hoverOpen ? 'px-2 py-1.5' : '!w-10 !h-10 justify-center rounded-xl bg-[var(--sn-chip-bg)]',
            ].join(' ')}
          >
            {#if hoverOpen}
              <span class="flex h-5 w-5 shrink-0 items-center justify-center text-[var(--sn-muted)]">
                <ChevronRight
                  class={`h-3.5 w-3.5 transition-transform duration-150 ${privateNotesOpen ? 'rotate-90' : ''}`}
                  aria-hidden="true"
                />
              </span>
            {/if}

            <FolderLock
              class={`h-4 w-4 shrink-0 ${hoverOpen ? 'text-[var(--sn-muted)]' : 'text-[var(--sn-ink)]'}`}
              aria-hidden="true"
            />

            {#if hoverOpen}
              <span class="truncate text-xs font-semibold uppercase tracking-wider text-[var(--sn-muted)] whitespace-nowrap">
                Private Notes
              </span>
            {/if}
          </button>

          {#if hoverOpen}
            <div class="flex items-center gap-0.5 shrink-0">
              {#if privateNotesOpen}
                <button
                  type="button"
                  onclick={() => void workspaceStore.loadRootPages(true)}
                  aria-disabled={workspaceStore.loadingRootPages}
                  aria-label="Refresh private notes"
                  title="Refresh"
                  class="sn-btn sn-btn-ghost !min-h-7 !min-w-7 !p-1 shrink-0"
                >
                  <RefreshCw
                    class={`h-3.5 w-3.5 ${workspaceStore.loadingRootPages ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              {/if}
              <button
                type="button"
                onclick={() => void workspaceStore.createPage(null)}
                disabled={workspaceStore.creatingPage}
                aria-label="New private page"
                title="New page"
                class="sn-btn sn-btn-ghost !min-h-7 !min-w-7 !p-1 shrink-0"
              >
                <Plus class="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          {/if}
        </div>

        {#if hoverOpen && workspaceStore.pageActionError}
          <div class="mx-2.5 rounded-xl bg-[var(--sn-danger-surface)] px-2.5 py-2 text-xs text-[var(--sn-danger)] flex items-start gap-2">
            <CircleAlert class="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{workspaceStore.pageActionError}</span>
          </div>
        {/if}

        {#if hoverOpen && privateNotesOpen}
          <div id="private-notes-tree" aria-live="polite" class="space-y-1 px-2.5">
            {#if workspaceStore.loadingRootPages && workspaceStore.rootPages.length === 0}
              <div class="space-y-1.5 px-2 py-1">
                <div class="h-7 rounded-lg bg-[var(--sn-hover)] animate-pulse"></div>
                <div class="h-7 rounded-lg bg-[var(--sn-hover)] animate-pulse opacity-75"></div>
              </div>
            {:else if workspaceStore.rootPagesError}
              <div class="rounded-xl bg-[var(--sn-danger-surface)] p-2.5 text-xs space-y-2">
                <div class="flex items-start gap-2 text-[var(--sn-danger)] font-medium">
                  <CircleAlert class="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{workspaceStore.rootPagesError}</span>
                </div>
                <button
                  type="button"
                  onclick={() => void workspaceStore.loadRootPages(true)}
                  class="sn-btn sn-btn-secondary !min-h-7 !px-3 !text-xs border-0"
                >
                  <RefreshCw class="h-3 w-3" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            {:else if workspaceStore.rootPages.length === 0}
              <p class="px-3 py-1.5 text-xs text-[var(--sn-muted)]">
                No pages yet.
              </p>
            {:else}
              <ul class="space-y-0.5">
                {#each workspaceStore.rootPages as page (page.id)}
                  <SidebarTreeItem {page} depth={0} isExpandedSidebar={hoverOpen} />
                {/each}
              </ul>
            {/if}
          </div>
        {/if}
      </section>
    </nav>

    <!-- Footer: Trash trigger anchored at the bottom of the sidebar -->
    <div class="shrink-0 border-t border-[var(--sn-island-border)] py-2">
      <div class={hoverOpen ? 'px-2.5' : 'flex justify-center'}>
        <button
          type="button"
          popovertarget="trash-popover"
          data-active={trashOpen ? 'true' : undefined}
          aria-haspopup="dialog"
          aria-expanded={trashOpen}
          aria-label={!hoverOpen ? 'Trash' : undefined}
          title={!hoverOpen ? 'Trash' : undefined}
          class={[
            'sn-tree-row gap-2',
            hoverOpen ? 'px-2.5 py-1.5' : '!w-10 !h-10 justify-center rounded-xl',
          ].join(' ')}
        >
          <Trash2
            class={`h-4 w-4 shrink-0 ${trashOpen ? 'text-[var(--sn-accent)]' : 'text-[var(--sn-muted)]'}`}
            aria-hidden="true"
          />
          {#if hoverOpen}
            <span class="truncate text-sm font-medium whitespace-nowrap">Trash</span>
          {/if}
        </button>
      </div>
    </div>
  </aside>

  <TrashPopover anchorAsideEl={asideEl} />
</div>
