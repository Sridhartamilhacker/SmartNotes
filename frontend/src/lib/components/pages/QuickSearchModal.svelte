<script lang="ts">
  import { onDestroy } from 'svelte';
  import {
    CircleAlert,
    CornerDownLeft,
    FileText,
    LoaderCircle,
    Search,
    TextSearch,
    X,
  } from '@lucide/svelte';
  import type { PageSearchResult } from '../../api/pages';
  import { workspaceStore } from '../../stores/workspace.svelte';
  import { parsePageTitle } from '../../utils/pageTitle';
  import { buildHighlightedSnippet, splitHighlightSegments } from '../../utils/searchHighlight';

  const DEBOUNCE_MS = 250;
  const MIN_QUERY_LENGTH = 2;
  const RESULT_LIMIT = 15;

  const open = $derived(workspaceStore.quickSearchOpen);

  let dialogEl = $state<HTMLDialogElement | null>(null);
  let inputEl = $state<HTMLInputElement | null>(null);
  let listEl = $state<HTMLUListElement | null>(null);

  let query = $state('');
  let results = $state<PageSearchResult[]>([]);
  let loading = $state(false);
  let error = $state<string | null>(null);
  let activeIndex = $state(0);
  let searchedQuery = $state('');

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let abortController: AbortController | null = null;

  const activeOptionId = $derived(
    results[activeIndex] ? `quick-search-opt-${results[activeIndex].pageId}-${activeIndex}` : undefined,
  );

  function clearPending() {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    abortController?.abort();
    abortController = null;
  }

  function resetSearchState() {
    clearPending();
    query = '';
    results = [];
    loading = false;
    error = null;
    activeIndex = 0;
    searchedQuery = '';
  }

  function closeModal() {
    clearPending();
    loading = false;
    if (dialogEl?.open) {
      dialogEl.close();
    }
    workspaceStore.setQuickSearchOpen(false);
  }

  function handleDialogClose() {
    clearPending();
    loading = false;
    if (workspaceStore.quickSearchOpen) {
      workspaceStore.setQuickSearchOpen(false);
    }
  }

  $effect(() => {
    const el = dialogEl;
    if (!el) return;
    if (open && !el.open) {
      resetSearchState();
      el.showModal();
      queueMicrotask(() => inputEl?.focus());
    } else if (!open && el.open) {
      clearPending();
      loading = false;
      el.close();
    }
  });

  onDestroy(() => {
    clearPending();
    if (workspaceStore.quickSearchOpen) {
      workspaceStore.setQuickSearchOpen(false);
    }
  });

  function handleWindowKeydown(event: KeyboardEvent) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !event.altKey) {
      event.preventDefault();
      workspaceStore.setQuickSearchOpen(!workspaceStore.quickSearchOpen);
    }
  }

  function scrollActiveIntoView(index: number) {
    queueMicrotask(() => {
      const option = listEl?.querySelector<HTMLElement>(`[data-option-index="${index}"]`);
      option?.scrollIntoView({ block: 'nearest' });
    });
  }

  function runSearch(trimmed: string) {
    clearPending();
    loading = true;
    error = null;

    debounceTimer = setTimeout(async () => {
      const controller = new AbortController();
      abortController = controller;
      try {
        const nextResults = await workspaceStore.searchPagesByKeyword(
          trimmed,
          RESULT_LIMIT,
          controller.signal,
        );
        if (abortController !== controller) return;
        results = nextResults;
        searchedQuery = trimmed;
        activeIndex = 0;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (abortController !== controller) return;
        error = err instanceof Error ? err.message : 'Unable to search notes';
        results = [];
        searchedQuery = trimmed;
      } finally {
        if (abortController === controller) {
          loading = false;
        }
      }
    }, DEBOUNCE_MS);
  }

  function handleInput() {
    clearPending();
    error = null;
    const trimmed = query.trim();

    if (trimmed.length < MIN_QUERY_LENGTH) {
      results = [];
      searchedQuery = '';
      loading = false;
      activeIndex = 0;
      return;
    }

    runSearch(trimmed);
  }

  function handleRetry() {
    const trimmed = query.trim();
    if (trimmed.length >= MIN_QUERY_LENGTH) {
      runSearch(trimmed);
    }
  }

  function selectResult(item: PageSearchResult) {
    workspaceStore.openSearchResult(item);
    closeModal();
  }

  function handleInputKeydown(event: KeyboardEvent) {
    if (results.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      activeIndex = (activeIndex + 1) % results.length;
      scrollActiveIntoView(activeIndex);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      activeIndex = (activeIndex - 1 + results.length) % results.length;
      scrollActiveIntoView(activeIndex);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const item = results[activeIndex] ?? results[0];
      if (item) selectResult(item);
    }
  }

  function handleDialogClick(event: MouseEvent) {
    if (event.target === dialogEl) {
      closeModal();
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<dialog
  bind:this={dialogEl}
  aria-label="Search notes"
  onclose={handleDialogClose}
  onclick={handleDialogClick}
  class="sn-quick-search-dialog sn-island p-0 bg-[var(--sn-elevated)] text-[var(--sn-ink)]"
>
  <div class="flex flex-col max-h-[min(32rem,78dvh)] overflow-hidden">
    <!-- Search Input Header -->
    <div class="flex items-center gap-2.5 border-b border-[var(--sn-island-border)] px-4 py-3">
      <Search class="h-4 w-4 shrink-0 text-[var(--sn-muted)]" aria-hidden="true" />
      <input
        bind:this={inputEl}
        bind:value={query}
        oninput={handleInput}
        onkeydown={handleInputKeydown}
        type="search"
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls="quick-search-listbox"
        aria-activedescendant={activeOptionId}
        aria-autocomplete="list"
        placeholder="Search page titles and note content…"
        aria-label="Search query"
        autocomplete="off"
        spellcheck="false"
        class="min-w-0 flex-1 bg-transparent text-sm text-[var(--sn-ink)] placeholder:text-[var(--sn-muted)] focus:outline-none"
      />
      {#if loading}
        <LoaderCircle
          class="h-4 w-4 shrink-0 animate-spin text-[var(--sn-muted)]"
          aria-label="Searching"
        />
      {/if}
      <button
        type="button"
        onclick={closeModal}
        aria-label="Close search"
        class="sn-btn sn-btn-ghost !min-h-7 !min-w-7 !p-1"
      >
        <X class="h-4 w-4" aria-hidden="true" />
      </button>
    </div>

    <!-- Results Region -->
    <div class="min-h-0 flex-1 overflow-y-auto p-2" aria-live="polite">
      {#if error}
        <div
          role="alert"
          class="flex items-center justify-between gap-2 rounded-xl bg-[var(--sn-danger-surface)] px-3 py-2.5 text-xs text-[var(--sn-danger)]"
        >
          <div class="flex items-center gap-2 min-w-0">
            <CircleAlert class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span class="truncate">{error}</span>
          </div>
          <button
            type="button"
            onclick={handleRetry}
            class="sn-btn sn-btn-secondary !min-h-7 !px-2.5 !text-xs shrink-0"
          >
            Retry
          </button>
        </div>
      {:else if query.trim().length < MIN_QUERY_LENGTH}
        <div class="flex items-center gap-2.5 px-3 py-5 text-xs text-[var(--sn-muted)]">
          <TextSearch class="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Type at least {MIN_QUERY_LENGTH} characters to search titles and blocks across your notes.</span>
        </div>
      {:else if results.length > 0}
        <ul
          bind:this={listEl}
          id="quick-search-listbox"
          role="listbox"
          aria-label="Search results"
          class="space-y-1"
        >
          {#each results as item, idx (`${item.pageId}-${item.blockId ?? 'page'}-${idx}`)}
            {@const parsed = parsePageTitle(item.title)}
            {@const isBlockMatch = item.blockId !== null}
            {@const titleSegments = splitHighlightSegments(parsed.text || 'Untitled', searchedQuery || query)}
            {@const snippetSegments = buildHighlightedSnippet(item.snippet, searchedQuery || query)}
            {@const isActive = idx === activeIndex}
            <li>
              <button
                type="button"
                id={`quick-search-opt-${item.pageId}-${idx}`}
                data-option-index={idx}
                role="option"
                aria-selected={isActive}
                data-active={isActive}
                onmouseenter={() => (activeIndex = idx)}
                onclick={() => selectResult(item)}
                class="sn-tree-row !items-start gap-2.5 px-3 py-2.5"
              >
                <span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center" aria-hidden="true">
                  {#if parsed.icon}
                    <span class="text-sm leading-none">{parsed.icon}</span>
                  {:else}
                    <FileText class="h-4 w-4 text-[var(--sn-muted)]" />
                  {/if}
                </span>

                <span class="min-w-0 flex-1 space-y-0.5">
                  <span class="flex items-center gap-2 min-w-0">
                    <span class="min-w-0 flex-1 truncate text-sm font-medium text-[var(--sn-ink)]">
                      {#each titleSegments as seg, sIdx (sIdx)}
                        {#if seg.matched}
                          <mark class="sn-search-mark">{seg.text}</mark>
                        {:else}
                          {seg.text}
                        {/if}
                      {/each}
                    </span>
                    <span class="shrink-0 rounded-full bg-[var(--sn-chip-bg)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--sn-muted)]">
                      {isBlockMatch ? 'Block' : 'Page'}
                    </span>
                  </span>

                  {#if snippetSegments.length > 0 && item.snippet.trim() !== item.title.trim()}
                    <span class="line-clamp-2 block text-xs font-normal leading-relaxed text-[var(--sn-muted)]">
                      {#each snippetSegments as seg, sIdx (sIdx)}
                        {#if seg.matched}
                          <mark class="sn-search-mark">{seg.text}</mark>
                        {:else}
                          {seg.text}
                        {/if}
                      {/each}
                    </span>
                  {/if}
                </span>

                {#if isActive}
                  <CornerDownLeft
                    class="mt-1 h-3.5 w-3.5 shrink-0 text-[var(--sn-muted)]"
                    aria-hidden="true"
                  />
                {/if}
              </button>
            </li>
          {/each}
        </ul>
      {:else if !loading && searchedQuery}
        <p class="px-3 py-6 text-center text-xs text-[var(--sn-muted)]">
          No notes found for “{searchedQuery}”.
        </p>
      {:else}
        <div class="space-y-1.5 p-2">
          <div class="h-11 rounded-lg bg-[var(--sn-hover)] animate-pulse"></div>
          <div class="h-11 rounded-lg bg-[var(--sn-hover)] animate-pulse opacity-75"></div>
        </div>
      {/if}
    </div>

    <!-- Compact Keyboard Hint Footer -->
    <div class="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--sn-island-border)] bg-[var(--sn-sidebar)] px-4 py-2 text-[11px] text-[var(--sn-muted)]">
      <div class="flex items-center gap-3">
        <span class="inline-flex items-center gap-1">
          <kbd class="sn-kbd">↑↓</kbd>
          <span>Navigate</span>
        </span>
        <span class="inline-flex items-center gap-1">
          <kbd class="sn-kbd">↵</kbd>
          <span>Open</span>
        </span>
        <span class="inline-flex items-center gap-1">
          <kbd class="sn-kbd">Esc</kbd>
          <span>Close</span>
        </span>
      </div>
      <span class="hidden sm:inline-flex items-center gap-1">
        <span>Tags:</span>
        <kbd class="sn-kbd">Shift × 2</kbd>
      </span>
    </div>
  </div>
</dialog>
