<script lang="ts">
  import { onDestroy } from 'svelte';
  import {
    CircleAlert,
    CornerDownLeft,
    FileText,
    Hash,
    LoaderCircle,
    Search,
    TextSearch,
    X,
  } from '@lucide/svelte';
  import type { PageSearchResult, SearchResponse } from '../../api/pages';
  import { workspaceStore, type SearchMode } from '../../stores/workspace.svelte';
  import { parsePageTitle } from '../../utils/pageTitle';
  import { buildHighlightedSnippet, splitHighlightSegments } from '../../utils/searchHighlight';

  const DOUBLE_SHIFT_MS = 400;
  const DEBOUNCE_MS = 250;
  const RESULT_LIMIT = 15;

  interface SearchTabMeta {
    id: SearchMode;
    label: string;
    minLength: number;
    placeholder: string;
    hint: string;
  }

  const TABS: readonly SearchTabMeta[] = [
    {
      id: 'fulltext',
      label: 'Full Text',
      minLength: 2,
      placeholder: 'Search page titles and note content…',
      hint: 'Type at least 2 characters to search titles and blocks across your notes.',
    },
    {
      id: 'tags',
      label: 'Tags',
      minLength: 1,
      placeholder: 'Search pages by tag name…',
      hint: 'Type a tag name to find matching pages.',
    },
  ];

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform);
  const cmdShortcutLabel = isMac ? '⌘K' : 'Ctrl K';

  const open = $derived(workspaceStore.quickSearchOpen);
  const mode = $derived(workspaceStore.quickSearchMode);
  const activeTab = $derived(TABS.find((t) => t.id === mode) ?? TABS[0]);

  let dialogEl = $state<HTMLDialogElement | null>(null);
  let inputEl = $state<HTMLInputElement | null>(null);
  let listEl = $state<HTMLUListElement | null>(null);
  let tabEls = $state<Record<SearchMode, HTMLButtonElement | null>>({
    fulltext: null,
    tags: null,
  });

  let query = $state('');
  let keywordResults = $state<PageSearchResult[]>([]);
  let tagResults = $state<SearchResponse[]>([]);
  let loading = $state(false);
  let error = $state<string | null>(null);
  let activeIndex = $state(0);
  let searchedQuery = $state('');

  let lastShiftAt = 0;
  let pressedOutside = false;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let abortController: AbortController | null = null;

  const resultCount = $derived(mode === 'fulltext' ? keywordResults.length : tagResults.length);

  const activeOptionId = $derived.by(() => {
    if (mode === 'fulltext') {
      const item = keywordResults[activeIndex];
      return item ? `quick-search-opt-kw-${item.pageId}-${activeIndex}` : undefined;
    }
    const item = tagResults[activeIndex];
    return item ? `quick-search-opt-tag-${item.pageId}-${activeIndex}` : undefined;
  });

  function clearPending() {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    abortController?.abort();
    abortController = null;
  }

  function resetResults() {
    clearPending();
    keywordResults = [];
    tagResults = [];
    loading = false;
    error = null;
    activeIndex = 0;
    searchedQuery = '';
  }

  function resetSearchState() {
    query = '';
    resetResults();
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
    if (
      event.key === 'Shift' &&
      !event.repeat &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !event.isComposing
    ) {
      const now = Date.now();
      if (now - lastShiftAt <= DOUBLE_SHIFT_MS) {
        lastShiftAt = 0;
        event.preventDefault();
        workspaceStore.setQuickSearchOpen(!workspaceStore.quickSearchOpen);
      } else {
        lastShiftAt = now;
      }
      return;
    }
    lastShiftAt = 0;

    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !event.altKey) {
      event.preventDefault();
      workspaceStore.setQuickSearchOpen(!workspaceStore.quickSearchOpen);
    }
  }

  function isPointerOutsideDialog(event: PointerEvent, el: HTMLDialogElement): boolean {
    const rect = el.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  }

  function handleDialogPointerDown(event: PointerEvent) {
    if (!dialogEl || 'closedBy' in HTMLDialogElement.prototype) return;
    pressedOutside = isPointerOutsideDialog(event, dialogEl);
  }

  function handleDialogPointerUp(event: PointerEvent) {
    if (!dialogEl || 'closedBy' in HTMLDialogElement.prototype) return;
    if (pressedOutside && isPointerOutsideDialog(event, dialogEl)) {
      closeModal();
    }
    pressedOutside = false;
  }

  function scrollActiveIntoView(index: number) {
    queueMicrotask(() => {
      const option = listEl?.querySelector<HTMLElement>(`[data-option-index="${index}"]`);
      option?.scrollIntoView({ block: 'nearest' });
    });
  }

  function executeSearch(trimmed: string, targetMode: SearchMode) {
    const controller = new AbortController();
    abortController = controller;

    const promise =
      targetMode === 'fulltext'
        ? workspaceStore
            .searchPagesByKeyword(trimmed, RESULT_LIMIT, controller.signal)
            .then((nextResults) => {
              if (abortController !== controller || workspaceStore.quickSearchMode !== targetMode) {
                return;
              }
              keywordResults = nextResults;
              searchedQuery = trimmed;
              activeIndex = 0;
            })
        : workspaceStore.searchPagesByTag(trimmed, controller.signal).then((nextResults) => {
            if (abortController !== controller || workspaceStore.quickSearchMode !== targetMode) {
              return;
            }
            tagResults = nextResults;
            searchedQuery = trimmed;
            activeIndex = 0;
          });

    promise
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (abortController !== controller || workspaceStore.quickSearchMode !== targetMode) return;
        error =
          err instanceof Error
            ? err.message
            : targetMode === 'fulltext'
              ? 'Unable to search notes'
              : 'Unable to search tags';
        keywordResults = [];
        tagResults = [];
        searchedQuery = trimmed;
      })
      .finally(() => {
        if (abortController === controller) {
          loading = false;
        }
      });
  }

  function runSearch(trimmed: string, targetMode: SearchMode, immediate = false) {
    clearPending();
    loading = true;
    error = null;

    if (immediate) {
      executeSearch(trimmed, targetMode);
      return;
    }

    debounceTimer = setTimeout(() => {
      executeSearch(trimmed, targetMode);
    }, DEBOUNCE_MS);
  }

  function handleInput() {
    clearPending();
    error = null;
    const trimmed = query.trim();

    if (trimmed.length < activeTab.minLength) {
      keywordResults = [];
      tagResults = [];
      searchedQuery = '';
      loading = false;
      activeIndex = 0;
      return;
    }

    runSearch(trimmed, mode);
  }

  function switchMode(nextMode: SearchMode, focusInput: boolean) {
    if (nextMode !== mode) {
      workspaceStore.setQuickSearchMode(nextMode);
      resetResults();
      const tabMeta = TABS.find((t) => t.id === nextMode) ?? TABS[0];
      const trimmed = query.trim();
      if (trimmed.length >= tabMeta.minLength) {
        runSearch(trimmed, nextMode, true);
      }
    }
    if (focusInput) {
      queueMicrotask(() => inputEl?.focus());
    }
  }

  function handleTabKeydown(event: KeyboardEvent, index: number) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TABS.length - 1;
    }

    if (nextIndex >= 0) {
      event.preventDefault();
      const nextTab = TABS[nextIndex];
      switchMode(nextTab.id, false);
      tabEls[nextTab.id]?.focus();
    }
  }

  function handleRetry() {
    const trimmed = query.trim();
    if (trimmed.length >= activeTab.minLength) {
      runSearch(trimmed, mode, true);
    }
  }

  function selectKeywordResult(item: PageSearchResult) {
    workspaceStore.openSearchResult(item);
    closeModal();
  }

  function selectTagResult(item: SearchResponse) {
    workspaceStore.openPageById(item.pageId, item.title);
    closeModal();
  }

  function handleInputKeydown(event: KeyboardEvent) {
    if (resultCount === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      activeIndex = (activeIndex + 1) % resultCount;
      scrollActiveIntoView(activeIndex);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      activeIndex = (activeIndex - 1 + resultCount) % resultCount;
      scrollActiveIntoView(activeIndex);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (mode === 'fulltext') {
        const item = keywordResults[activeIndex] ?? keywordResults[0];
        if (item) selectKeywordResult(item);
      } else {
        const item = tagResults[activeIndex] ?? tagResults[0];
        if (item) selectTagResult(item);
      }
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<dialog
  bind:this={dialogEl}
  aria-label="Search notes"
  data-mode={mode}
  {...({ closedby: 'any' } as Record<string, unknown>)}
  onclose={handleDialogClose}
  onpointerdown={handleDialogPointerDown}
  onpointerup={handleDialogPointerUp}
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
        aria-expanded={resultCount > 0}
        aria-controls="quick-search-listbox"
        aria-activedescendant={activeOptionId}
        aria-autocomplete="list"
        placeholder={activeTab.placeholder}
        aria-label={`${activeTab.label} search query`}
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

    <!-- Search Mode Tabs (Full Text / Tags) -->
    <div
      role="tablist"
      aria-label="Search mode"
      class="flex items-center gap-1 border-b border-[var(--sn-island-border)] bg-[var(--sn-sidebar)] px-3 overflow-x-auto"
    >
      {#each TABS as tab, idx (tab.id)}
        {@const isSelected = mode === tab.id}
        <button
          bind:this={tabEls[tab.id]}
          type="button"
          id={`search-tab-${tab.id}`}
          role="tab"
          aria-selected={isSelected}
          tabindex={isSelected ? 0 : -1}
          onclick={() => switchMode(tab.id, true)}
          onkeydown={(e) => handleTabKeydown(e, idx)}
          class="sn-search-tab"
        >
          {#if tab.id === 'fulltext'}
            <TextSearch class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {:else}
            <Hash class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {/if}
          <span>{tab.label}</span>
        </button>
      {/each}
    </div>

    <!-- Results Region -->
    <div
      role="tabpanel"
      aria-labelledby={`search-tab-${mode}`}
      class="min-h-0 flex-1 overflow-y-auto"
      aria-live="polite"
    >
      <div class="p-2">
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
        {:else if query.trim().length < activeTab.minLength}
          <div class="flex items-center gap-2.5 px-3 py-5 text-xs text-[var(--sn-muted)]">
            {#if mode === 'fulltext'}
              <TextSearch class="h-4 w-4 shrink-0" aria-hidden="true" />
            {:else}
              <Hash class="h-4 w-4 shrink-0" aria-hidden="true" />
            {/if}
            <span>{activeTab.hint}</span>
          </div>
        {:else if mode === 'fulltext' && keywordResults.length > 0}
          <ul
            bind:this={listEl}
            id="quick-search-listbox"
            role="listbox"
            aria-label="Full-text search results"
            class="space-y-1"
          >
            {#each keywordResults as item, idx (`${item.pageId}-${item.blockId ?? 'page'}-${idx}`)}
              {@const parsed = parsePageTitle(item.title)}
              {@const isBlockMatch = item.blockId !== null}
              {@const titleSegments = splitHighlightSegments(parsed.text || 'Untitled', searchedQuery || query)}
              {@const snippetSegments = buildHighlightedSnippet(item.snippet, searchedQuery || query)}
              {@const isActive = idx === activeIndex}
              <li>
                <button
                  type="button"
                  id={`quick-search-opt-kw-${item.pageId}-${idx}`}
                  data-option-index={idx}
                  role="option"
                  aria-selected={isActive}
                  data-active={isActive}
                  onmouseenter={() => (activeIndex = idx)}
                  onclick={() => selectKeywordResult(item)}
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
        {:else if mode === 'tags' && tagResults.length > 0}
          <ul
            bind:this={listEl}
            id="quick-search-listbox"
            role="listbox"
            aria-label="Tag search results"
            class="space-y-1"
          >
            {#each tagResults as item, idx (item.pageId)}
              {@const parsed = parsePageTitle(item.title)}
              {@const isActive = idx === activeIndex}
              <li>
                <button
                  type="button"
                  id={`quick-search-opt-tag-${item.pageId}-${idx}`}
                  data-option-index={idx}
                  role="option"
                  aria-selected={isActive}
                  data-active={isActive}
                  onmouseenter={() => (activeIndex = idx)}
                  onclick={() => selectTagResult(item)}
                  class="sn-tree-row gap-2.5 px-3 py-2.5"
                >
                  <span class="flex h-5 w-5 shrink-0 items-center justify-center" aria-hidden="true">
                    {#if parsed.icon}
                      <span class="text-sm leading-none">{parsed.icon}</span>
                    {:else}
                      <FileText class="h-4 w-4 text-[var(--sn-muted)]" />
                    {/if}
                  </span>

                  <span class="min-w-0 flex-1 truncate text-sm font-medium text-[var(--sn-ink)]">
                    {parsed.text || 'Untitled'}
                  </span>

                  <span class="shrink-0 inline-flex items-center gap-0.5 rounded-full bg-[var(--sn-chip-bg)] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--sn-muted)]">
                    <Hash class="h-2.5 w-2.5" aria-hidden="true" />
                    <span>Tag</span>
                  </span>

                  {#if isActive}
                    <CornerDownLeft
                      class="h-3.5 w-3.5 shrink-0 text-[var(--sn-muted)]"
                      aria-hidden="true"
                    />
                  {/if}
                </button>
              </li>
            {/each}
          </ul>
        {:else if !loading && searchedQuery}
          <p class="px-3 py-6 text-center text-xs text-[var(--sn-muted)]">
            {#if mode === 'fulltext'}
              No notes found for “{searchedQuery}”.
            {:else}
              No pages found for tag “{searchedQuery}”.
            {/if}
          </p>
        {:else}
          <div class="space-y-1.5 p-2">
            <div class="h-11 rounded-lg bg-[var(--sn-hover)] animate-pulse"></div>
            <div class="h-11 rounded-lg bg-[var(--sn-hover)] animate-pulse opacity-75"></div>
          </div>
        {/if}
      </div>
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
        <kbd class="sn-kbd">Shift × 2</kbd>
        <span aria-hidden="true">·</span>
        <kbd class="sn-kbd">{cmdShortcutLabel}</kbd>
      </span>
    </div>
  </div>
</dialog>
