<script lang="ts">
  import {
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    CircleAlert,
    FileText,
    LoaderCircle,
    MoreHorizontal,
    RefreshCw,
    RotateCcw,
    Trash2,
    X,
  } from '@lucide/svelte';
  import type { TrashPageResponse } from '../../api/pages';
  import { workspaceStore } from '../../stores/workspace.svelte';
  import { parsePageTitle } from '../../utils/pageTitle';

  interface Props {
    anchorAsideEl: HTMLElement | null;
    popoverId?: string;
  }

  let { anchorAsideEl, popoverId = 'trash-popover' }: Props = $props();

  let popoverEl = $state<HTMLDivElement | null>(null);
  let popoverLeft = $state(80);
  let popoverBottom = $state(12);

  let openMenuPage = $state<TrashPageResponse | null>(null);
  let menuTop = $state(0);
  let menuLeft = $state(0);
  let restoreNotice = $state<string | null>(null);

  const trashOpen = $derived(workspaceStore.trashOpen);
  const trashPages = $derived(workspaceStore.trashPages);
  const loading = $derived(workspaceStore.loadingTrash);
  const restoringPageId = $derived(workspaceStore.restoringPageId);
  const error = $derived(workspaceStore.trashError);
  const page = $derived(workspaceStore.trashPage);
  const totalPages = $derived(workspaceStore.trashTotalPages);
  const totalElements = $derived(workspaceStore.trashTotalElements);

  function positionPopover() {
    const gap = 12;
    const viewportMargin = 12;
    const panelWidth = Math.min(368, window.innerWidth - 88);
    if (anchorAsideEl) {
      const rect = anchorAsideEl.getBoundingClientRect();
      popoverLeft = Math.max(viewportMargin, Math.min(rect.right + gap, window.innerWidth - panelWidth - viewportMargin));
      popoverBottom = Math.max(viewportMargin, window.innerHeight - rect.bottom);
    } else {
      popoverLeft = 86;
      popoverBottom = viewportMargin;
    }
  }

  function closeRowMenu() {
    openMenuPage = null;
  }

  function handlePopoverToggle(event: Event) {
    const toggleEvent = event as ToggleEvent;
    const isOpen = toggleEvent.newState === 'open';
    if (isOpen) {
      positionPopover();
      restoreNotice = null;
      closeRowMenu();
      workspaceStore.setTrashOpen(true);
    } else {
      closeRowMenu();
      restoreNotice = null;
      workspaceStore.setTrashOpen(false);
    }
  }

  function handleCloseClick() {
    popoverEl?.hidePopover?.();
  }

  function toggleRowMenu(item: TrashPageResponse, event: MouseEvent) {
    event.stopPropagation();
    if (openMenuPage?.id === item.id) {
      closeRowMenu();
      return;
    }
    const button = event.currentTarget as HTMLElement;
    const popoverRect = popoverEl?.getBoundingClientRect();
    const rect = button.getBoundingClientRect();
    const menuWidth = 148;
    const menuHeight = 42;
    if (popoverRect) {
      menuLeft = Math.max(8, Math.min(rect.right - popoverRect.left - menuWidth, popoverRect.width - menuWidth - 8));
      const spaceBelow = popoverRect.bottom - rect.bottom;
      menuTop =
        spaceBelow < menuHeight + 12
          ? Math.max(8, rect.top - popoverRect.top - menuHeight - 6)
          : rect.bottom - popoverRect.top + 6;
    } else {
      menuLeft = 8;
      menuTop = 48;
    }
    openMenuPage = item;
  }

  async function handleRestoreClick(item: TrashPageResponse) {
    const { text } = parsePageTitle(item.title);
    const label = text || 'Untitled';
    closeRowMenu();
    restoreNotice = null;
    const restored = await workspaceStore.restoreTrashPage(item);
    if (restored) {
      restoreNotice = `Restored "${label}".`;
    }
  }

  function formatDeletedAt(iso: string): string {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  }

  function handlePopoverKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && openMenuPage !== null) {
      event.preventDefault();
      event.stopPropagation();
      closeRowMenu();
    }
  }

  $effect(() => {
    if (!trashOpen) return;

    function handleResize() {
      positionPopover();
      closeRowMenu();
    }

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  });

  $effect(() => {
    if (!openMenuPage) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-sn-trash-menu]') || target?.closest('[data-sn-trash-menu-trigger]')) {
        return;
      }
      closeRowMenu();
    }

    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  });
</script>

<div
  bind:this={popoverEl}
  id={popoverId}
  popover="auto"
  role="dialog"
  tabindex="-1"
  aria-label="Trash"
  ontoggle={handlePopoverToggle}
  onkeydown={handlePopoverKeydown}
  style:left={`${popoverLeft}px`}
  style:bottom={`${popoverBottom}px`}
  class="sn-trash-popover sn-island"
>
  <!-- Header -->
  <div class="flex items-center justify-between gap-2 border-b border-[var(--sn-island-border)] px-3 py-2.5">
    <div class="flex items-center gap-2 min-w-0">
      <Trash2 class="h-4 w-4 shrink-0 text-[var(--sn-muted)]" aria-hidden="true" />
      <h2 class="text-sm font-semibold tracking-tight text-[var(--sn-ink)] truncate">Trash</h2>
      {#if totalElements > 0}
        <span class="rounded-full bg-[var(--sn-chip-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--sn-muted)]">
          {totalElements}
        </span>
      {/if}
    </div>

    <div class="flex items-center gap-0.5 shrink-0">
      <button
        type="button"
        onclick={() => {
          restoreNotice = null;
          void workspaceStore.loadTrashPages(page, true);
        }}
        aria-disabled={loading}
        aria-label="Refresh trash"
        title="Refresh"
        class="sn-btn sn-btn-ghost !min-h-7 !min-w-7 !p-1"
      >
        <RefreshCw class={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
      </button>
      <button
        type="button"
        onclick={handleCloseClick}
        aria-label="Close trash"
        title="Close"
        class="sn-btn sn-btn-ghost !min-h-7 !min-w-7 !p-1"
      >
        <X class="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  </div>

  {#if restoreNotice}
    <div
      role="status"
      class="mx-2.5 mt-2 flex items-start gap-2 rounded-xl bg-[var(--sn-chip-bg)] px-2.5 py-2 text-xs text-[var(--sn-ink)]"
    >
      <CheckCircle2 class="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--sn-success)]" aria-hidden="true" />
      <span class="flex-1 leading-relaxed">{restoreNotice}</span>
      <button
        type="button"
        onclick={() => (restoreNotice = null)}
        aria-label="Dismiss notice"
        class="sn-btn sn-btn-ghost !min-h-5 !min-w-5 !p-0.5 shrink-0"
      >
        <X class="h-3 w-3" aria-hidden="true" />
      </button>
    </div>
  {/if}

  <!-- List Body -->
  <div
    class="max-h-[min(20rem,calc(100dvh-8rem))] overflow-y-auto overscroll-contain p-2"
    onscroll={closeRowMenu}
  >
    {#if loading && trashPages.length === 0}
      <div class="space-y-1.5 p-1" aria-busy="true" aria-label="Loading deleted pages">
        <div class="h-9 rounded-lg bg-[var(--sn-hover)] animate-pulse"></div>
        <div class="h-9 rounded-lg bg-[var(--sn-hover)] animate-pulse opacity-75"></div>
        <div class="h-9 rounded-lg bg-[var(--sn-hover)] animate-pulse opacity-50"></div>
      </div>
    {:else if error}
      <div class="rounded-xl bg-[var(--sn-danger-surface)] p-3 text-xs space-y-2">
        <div class="flex items-start gap-2 font-medium text-[var(--sn-danger)]">
          <CircleAlert class="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onclick={() => void workspaceStore.loadTrashPages(page, true)}
          class="sn-btn sn-btn-secondary !min-h-7 !px-3 !text-xs border-0"
        >
          <RefreshCw class="h-3 w-3" aria-hidden="true" />
          <span>Retry</span>
        </button>
      </div>
    {:else if trashPages.length === 0}
      <div class="flex flex-col items-center justify-center gap-1.5 py-8 px-4 text-center">
        <Trash2 class="h-5 w-5 text-[var(--sn-muted)] opacity-60" aria-hidden="true" />
        <p class="text-xs font-medium text-[var(--sn-muted)]">Trash is empty.</p>
      </div>
    {:else}
      <ul class="space-y-0.5" aria-label="Deleted pages">
        {#each trashPages as item (item.id)}
          {@const parsed = parsePageTitle(item.title)}
          <li
            class="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-[var(--sn-hover)]"
          >
            <span
              class="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--sn-chip-bg)] text-[var(--sn-muted)]"
              aria-hidden="true"
            >
              {#if parsed.icon}
                <span class="text-sm leading-none">{parsed.icon}</span>
              {:else}
                <FileText class="h-3.5 w-3.5" />
              {/if}
            </span>

            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 min-w-0">
                <span class="truncate text-sm font-medium text-[var(--sn-ink)]">
                  {parsed.text || 'Untitled'}
                </span>
                {#if item.parentId !== null}
                  <span class="shrink-0 rounded-full border border-[var(--sn-island-border)] bg-[var(--sn-chip-bg)] px-1.5 py-0.5 text-[10px] font-medium leading-none text-[var(--sn-muted)]">
                    Sub-page
                  </span>
                {/if}
              </div>
              {#if item.deletedAt}
                <p class="truncate text-[11px] text-[var(--sn-muted)]">
                  Deleted {formatDeletedAt(item.deletedAt)}
                </p>
              {/if}
            </div>

            <button
              type="button"
              data-sn-trash-menu-trigger
              disabled={restoringPageId !== null}
              onclick={(event) => toggleRowMenu(item, event)}
              aria-label={`Actions for ${parsed.text || 'Untitled'}`}
              aria-haspopup="menu"
              aria-expanded={openMenuPage?.id === item.id}
              title={restoringPageId === item.id ? 'Restoring...' : 'More actions'}
              class="sn-btn sn-btn-ghost !min-h-7 !min-w-7 !p-1 shrink-0"
            >
              {#if restoringPageId === item.id}
                <LoaderCircle class="h-4 w-4 animate-spin" aria-hidden="true" />
              {:else}
                <MoreHorizontal class="h-4 w-4" aria-hidden="true" />
              {/if}
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>

  <!-- Pagination Footer -->
  {#if totalPages > 1}
    <div class="flex items-center justify-between gap-2 border-t border-[var(--sn-island-border)] px-3 py-2">
      <button
        type="button"
        disabled={page <= 0 || loading}
        onclick={() => {
          closeRowMenu();
          void workspaceStore.loadTrashPages(page - 1, true);
        }}
        class="sn-btn sn-btn-secondary !min-h-7 !px-2.5 !text-xs border-0"
      >
        <ChevronLeft class="h-3.5 w-3.5" aria-hidden="true" />
        <span>Prev</span>
      </button>

      <span class="text-[11px] font-medium text-[var(--sn-muted)]">
        {page + 1} / {totalPages}
      </span>

      <button
        type="button"
        disabled={page + 1 >= totalPages || loading}
        onclick={() => {
          closeRowMenu();
          void workspaceStore.loadTrashPages(page + 1, true);
        }}
        class="sn-btn sn-btn-secondary !min-h-7 !px-2.5 !text-xs border-0"
      >
        <span>Next</span>
        <ChevronRight class="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  {/if}

  <!-- Row Three-Dot Action Menu (positioned relative to popover to avoid translate/overflow clipping) -->
  {#if openMenuPage}
    <div
      data-sn-trash-menu
      role="menu"
      aria-label={`Actions for ${parsePageTitle(openMenuPage.title).text || 'Untitled'}`}
      style:top={`${menuTop}px`}
      style:left={`${menuLeft}px`}
      class="sn-trash-row-menu absolute z-50 w-[148px] rounded-xl bg-[var(--sn-elevated)] p-1"
    >
      <button
        type="button"
        role="menuitem"
        disabled={restoringPageId !== null}
        onclick={() => openMenuPage && void handleRestoreClick(openMenuPage)}
        class="sn-tree-row gap-2 px-2.5 py-1.5 !text-xs group disabled:opacity-50"
      >
        <RotateCcw class="h-3.5 w-3.5 shrink-0 text-[var(--sn-muted)] group-hover:text-[var(--sn-success)] transition-colors" aria-hidden="true" />
        <span>Restore</span>
      </button>
    </div>
  {/if}
</div>
