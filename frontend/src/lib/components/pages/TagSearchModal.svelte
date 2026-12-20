<script lang="ts">
  import { onDestroy } from 'svelte';
  import { CircleAlert, FileText, Hash, LoaderCircle, Search, X } from '@lucide/svelte';
  import type { SearchResponse } from '../../api/pages';
  import { workspaceStore } from '../../stores/workspace.svelte';
  import { parsePageTitle } from '../../utils/pageTitle';

  const DOUBLE_SHIFT_MS = 400;
  const DEBOUNCE_MS = 1000;

  const open = $derived(workspaceStore.tagSearchOpen);
  let query = $state('');
  let results = $state<SearchResponse[]>([]);
  let loading = $state(false);
  let error = $state<string | null>(null);
  let activeIndex = $state(0);
  let searchedQuery = $state('');
  let inputEl = $state<HTMLInputElement | null>(null);

  let lastShiftAt = 0;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let abortController: AbortController | null = null;

  function clearPending() {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = null;
    abortController?.abort();
    abortController = null;
  }

  function openModal() {
    workspaceStore.setTagSearchOpen(true);
    query = '';
    results = [];
    error = null;
    searchedQuery = '';
    activeIndex = 0;
    queueMicrotask(() => inputEl?.focus());
  }

  function closeModal() {
    clearPending();
    workspaceStore.setTagSearchOpen(false);
    loading = false;
  }

  onDestroy(() => {
    clearPending();
    workspaceStore.setTagSearchOpen(false);
  });

  function handleWindowKeydown(event: KeyboardEvent) {
    if (event.key === 'Shift' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = Date.now();
      if (now - lastShiftAt <= DOUBLE_SHIFT_MS) {
        lastShiftAt = 0;
        event.preventDefault();
        open ? closeModal() : openModal();
      } else {
        lastShiftAt = now;
      }
      return;
    }
    lastShiftAt = 0;
    if (open && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeModal();
    }
  }

  function handleInput() {
    clearPending();
    error = null;
    const q = query.trim();
    if (!q) {
      results = [];
      searchedQuery = '';
      loading = false;
      return;
    }
    loading = true;
    debounceTimer = setTimeout(async () => {
      const controller = new AbortController();
      abortController = controller;
      try {
        results = await workspaceStore.searchPagesByTag(q, controller.signal);
        searchedQuery = q;
        activeIndex = 0;
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          error = err instanceof Error ? err.message : 'Unable to search tags';
          results = [];
        }
      } finally {
        if (abortController === controller) loading = false;
      }
    }, DEBOUNCE_MS);
  }

  function selectResult(item: SearchResponse) {
    workspaceStore.openPageById(item.pageId, item.title);
    closeModal();
  }

  function handleInputKeydown(event: KeyboardEvent) {
    if (results.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      activeIndex = (activeIndex + 1) % results.length;
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      activeIndex = (activeIndex - 1 + results.length) % results.length;
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const item = results[activeIndex] ?? results[0];
      if (item) selectResult(item);
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

{#if open}
  <div
    class="fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[14vh] backdrop-blur-[2px]"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget) closeModal();
    }}
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search pages by tag"
      class="sn-island w-full max-w-lg overflow-hidden bg-[var(--sn-elevated)] text-[var(--sn-ink)]"
    >
      <div class="flex items-center gap-2.5 border-b border-[var(--sn-island-border)] px-4 py-3">
        <Search class="h-4 w-4 shrink-0 text-[var(--sn-muted)]" aria-hidden="true" />
        <input
          bind:this={inputEl}
          bind:value={query}
          oninput={handleInput}
          onkeydown={handleInputKeydown}
          type="text"
          placeholder="Search pages by tag name…"
          aria-label="Tag search query"
          class="min-w-0 flex-1 bg-transparent text-sm text-[var(--sn-ink)] placeholder:text-[var(--sn-muted)] focus:outline-none"
        />
        {#if loading}
          <LoaderCircle class="h-4 w-4 shrink-0 animate-spin text-[var(--sn-muted)]" aria-label="Searching" />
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

      <div class="max-h-72 overflow-y-auto p-2" aria-live="polite">
        {#if error}
          <div role="alert" class="flex items-center gap-2 rounded-xl bg-[var(--sn-danger-surface)] px-3 py-2 text-xs text-[var(--sn-danger)]">
            <CircleAlert class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        {:else if !query.trim()}
          <p class="flex items-center gap-2 px-3 py-4 text-xs text-[var(--sn-muted)]">
            <Hash class="h-3.5 w-3.5" aria-hidden="true" />
            <span>Type a tag name to find matching pages · Double-press Shift to toggle.</span>
          </p>
        {:else if results.length > 0}
          <ul role="listbox" aria-label="Matching pages" class="space-y-0.5">
            {#each results as item, idx (item.pageId)}
              {@const parsed = parsePageTitle(item.title)}
              <li>
                <button
                  type="button"
                  role="option"
                  aria-selected={idx === activeIndex}
                  data-active={idx === activeIndex}
                  onmouseenter={() => (activeIndex = idx)}
                  onclick={() => selectResult(item)}
                  class="sn-tree-row gap-2.5 px-3 py-2"
                >
                  {#if parsed.icon}
                    <span class="text-sm leading-none" aria-hidden="true">{parsed.icon}</span>
                  {:else}
                    <FileText class="h-4 w-4 shrink-0 text-[var(--sn-muted)]" aria-hidden="true" />
                  {/if}
                  <span class="min-w-0 flex-1 truncate">{parsed.text || 'Untitled'}</span>
                </button>
              </li>
            {/each}
          </ul>
        {:else if !loading && searchedQuery}
          <p class="px-3 py-4 text-center text-xs text-[var(--sn-muted)]">
            No pages found for tag “{searchedQuery}”.
          </p>
        {:else}
          <p class="px-3 py-4 text-center text-xs text-[var(--sn-muted)]">
            Waiting to search…
          </p>
        {/if}
      </div>
    </div>
  </div>
{/if}
