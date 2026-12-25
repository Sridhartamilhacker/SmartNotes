<script lang="ts">
  import { Download, LoaderCircle, Moon, RefreshCw, Sun, X } from '@lucide/svelte';
  import { themeStore } from './lib/theme.svelte';
  import { workspaceStore } from './lib/stores/workspace.svelte';
  import Sidebar from './lib/components/sidebar/Sidebar.svelte';
  import PageBreadcrumbs from './lib/components/pages/PageBreadcrumbs.svelte';
  import PageView from './lib/components/pages/PageView.svelte';
  import EmptyHomeQuote from './lib/components/pages/EmptyHomeQuote.svelte';
  import QuickSearchModal from './lib/components/pages/QuickSearchModal.svelte';

  function formatTimestamp(iso: string | undefined): string {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  }

  function handleKeydown(event: KeyboardEvent) {
    if ((event.metaKey || event.ctrlKey) && event.key === '\\') {
      event.preventDefault();
      workspaceStore.toggleSidebarDrawer();
      return;
    }
    if (event.key === 'Escape') {
      if (workspaceStore.quickSearchOpen || workspaceStore.trashOpen || workspaceStore.openPageMenuId !== null) {
        return;
      }
      if (workspaceStore.sidebarHoverOpen) {
        workspaceStore.setSidebarHoverOpen(false);
        return;
      }
      if (workspaceStore.selectedPage !== null) {
        workspaceStore.closePage();
      }
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />
<QuickSearchModal />

<a href="#main-content" class="skip-link visually-hidden">Skip to main content</a>

<!-- JetBrains Islands Shell: Floating islands over recessed canvas -->
<div class="flex h-dvh w-full overflow-hidden gap-3 p-3 bg-[var(--sn-canvas)] text-[var(--sn-ink)]">
  <Sidebar />

  <!-- Single Unified Main Editor Island -->
  <main
    id="main-content"
    tabindex="-1"
    class="sn-island relative flex flex-1 flex-col min-w-0 overflow-hidden bg-[var(--sn-bg)] focus:outline-none"
  >
    <div class="flex h-14 shrink-0 items-center justify-between gap-2 px-4 sm:px-6">
      <div class="min-w-0 flex-1">
        <PageBreadcrumbs />
      </div>

      <div class="flex items-center gap-1 shrink-0">
        {#if workspaceStore.selectedPage}
          {#if workspaceStore.selectedPage.updatedAt}
            <span class="hidden sm:inline text-xs text-[var(--sn-muted)] whitespace-nowrap me-1.5">
              Edited {formatTimestamp(workspaceStore.selectedPage.updatedAt)}
            </span>
          {/if}

          <button
            type="button"
            onclick={() => {
              const active = workspaceStore.selectedPage;
              if (active) void workspaceStore.exportPage(active.id);
            }}
            disabled={workspaceStore.exportingPageId !== null}
            aria-label="Export page as Markdown"
            title="Export as Markdown"
            class="sn-btn sn-btn-ghost !min-h-9 !min-w-9 !p-2"
          >
            {#if workspaceStore.exportingPageId === workspaceStore.selectedPage.id}
              <LoaderCircle class="h-4 w-4 animate-spin" aria-hidden="true" />
            {:else}
              <Download class="h-4 w-4" aria-hidden="true" />
            {/if}
          </button>

          <button
            type="button"
            onclick={() => workspaceStore.refreshActivePage()}
            aria-disabled={workspaceStore.loadingBlocks}
            aria-label="Reload page contents"
            title="Reload page"
            class="sn-btn sn-btn-ghost !min-h-9 !min-w-9 !p-2"
          >
            <RefreshCw
              class={`h-4 w-4 ${workspaceStore.loadingBlocks ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onclick={() => workspaceStore.closePage()}
            aria-label="Close page"
            title="Close page"
            class="sn-btn sn-btn-ghost !min-h-9 !min-w-9 !p-2"
          >
            <X class="h-4 w-4" aria-hidden="true" />
          </button>
        {/if}

        <button
          type="button"
          onclick={() => themeStore.toggle()}
          aria-label={themeStore.current === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={themeStore.current === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          class="sn-btn sn-btn-ghost !min-h-9 !min-w-9 !p-2"
        >
          {#if themeStore.current === 'dark'}
            <Sun class="h-4 w-4" aria-hidden="true" />
          {:else}
            <Moon class="h-4 w-4" aria-hidden="true" />
          {/if}
        </button>
      </div>
    </div>

    {#if workspaceStore.selectedPage}
      <PageView />
    {:else}
      <EmptyHomeQuote />
    {/if}
  </main>
</div>
