<script lang="ts">
  import { CircleAlert, Hash, LoaderCircle, Plus, Trash2, X } from '@lucide/svelte';
  import { workspaceStore } from '../../stores/workspace.svelte';

  let pickerOpen = $state(false);
  let query = $state('');
  let confirmDeleteTagId = $state<number | null>(null);
  let containerEl = $state<HTMLDivElement | null>(null);
  let inputEl = $state<HTMLInputElement | null>(null);

  const pageId = $derived(workspaceStore.selectedPage?.id ?? null);
  const attachedIds = $derived(new Set(workspaceStore.pageTags.map((t) => t.id)));

  const normalizedQuery = $derived(query.trim());
  const availableTags = $derived.by(() => {
    const q = normalizedQuery.toLowerCase();
    return workspaceStore.userTags.filter(
      (tag) => !attachedIds.has(tag.id) && (!q || tag.name.toLowerCase().includes(q)),
    );
  });

  const exactMatchExists = $derived.by(() => {
    if (!normalizedQuery) return true;
    const q = normalizedQuery.toLowerCase();
    return workspaceStore.userTags.some((t) => t.name.toLowerCase() === q);
  });

  // Reset picker state when switching pages.
  $effect(() => {
    pageId;
    pickerOpen = false;
    query = '';
    confirmDeleteTagId = null;
  });

  // Close picker on outside click.
  $effect(() => {
    if (!pickerOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (containerEl && !containerEl.contains(event.target as Node)) {
        pickerOpen = false;
        confirmDeleteTagId = null;
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  });

  function openPicker() {
    pickerOpen = true;
    query = '';
    void workspaceStore.loadUserTags();
    queueMicrotask(() => {
      inputEl?.focus();
    });
  }

  function togglePicker() {
    if (pickerOpen) {
      pickerOpen = false;
      confirmDeleteTagId = null;
    } else {
      openPicker();
    }
  }

  async function handleCreateOrAttach() {
    const name = normalizedQuery;
    if (!name || workspaceStore.savingTag) return;
    await workspaceStore.createAndAttachTag(name);
    query = '';
    inputEl?.focus();
  }

  async function handleAttachExisting(tagId: number) {
    const tag = workspaceStore.userTags.find((t) => t.id === tagId);
    if (!tag || workspaceStore.savingTag) return;
    await workspaceStore.attachTagToPage(tag);
    query = '';
    inputEl?.focus();
  }

  function handleInputKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (normalizedQuery) {
        void handleCreateOrAttach();
      } else if (availableTags.length > 0) {
        void handleAttachExisting(availableTags[0].id);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (confirmDeleteTagId !== null) {
        confirmDeleteTagId = null;
      } else {
        pickerOpen = false;
      }
    }
  }
</script>

<div bind:this={containerEl} class="relative ms-[56px] pt-1">
  <div class="flex flex-wrap items-center gap-1.5" aria-label="Page tags">
    {#each workspaceStore.pageTags as tag (tag.id)}
      <span
        class="inline-flex items-center gap-1 rounded-full bg-[var(--sn-chip-bg)] ps-2.5 pe-1.5 py-0.5 text-xs font-medium text-[var(--sn-ink)] border border-[var(--sn-border)]/25"
      >
        <Hash class="h-3 w-3 text-[var(--sn-muted)]" aria-hidden="true" />
        <span>{tag.name}</span>
        <button
          type="button"
          onclick={() => void workspaceStore.detachTagFromPage(tag.id)}
          disabled={workspaceStore.savingTag}
          aria-label={`Remove tag ${tag.name}`}
          title={`Remove ${tag.name}`}
          class="inline-flex h-4 w-4 items-center justify-center rounded-full text-[var(--sn-muted)] hover:bg-[var(--sn-chip-hover)] hover:text-[var(--sn-ink)] transition-colors cursor-pointer disabled:opacity-50"
        >
          <X class="h-3 w-3" aria-hidden="true" />
        </button>
      </span>
    {/each}

    <button
      type="button"
      onclick={togglePicker}
      aria-expanded={pickerOpen}
      aria-haspopup="dialog"
      class="sn-btn sn-btn-ghost !min-h-6 !px-2 !py-0.5 !text-xs text-[var(--sn-muted)] hover:text-[var(--sn-ink)]"
    >
      <Plus class="h-3 w-3" aria-hidden="true" />
      <span>Add tag</span>
    </button>

    {#if workspaceStore.loadingPageTags || workspaceStore.savingTag}
      <LoaderCircle class="h-3.5 w-3.5 animate-spin text-[var(--sn-muted)]" aria-label="Syncing tags" />
    {/if}
  </div>

  {#if pickerOpen}
    <div
      role="dialog"
      aria-label="Manage page tags"
      class="sn-island absolute left-0 top-full z-30 mt-1.5 w-64 bg-[var(--sn-elevated)] p-2 space-y-1.5"
    >
      <input
        bind:this={inputEl}
        bind:value={query}
        type="text"
        maxlength="50"
        placeholder="Search or create tag..."
        aria-label="Search or create tag"
        onkeydown={handleInputKeydown}
        class="w-full rounded-lg bg-[var(--sn-surface)] px-2.5 py-1.5 text-xs text-[var(--sn-ink)] placeholder:text-[var(--sn-muted)]/60 border border-[var(--sn-border)]/25 focus:outline-none focus:border-[var(--sn-accent)]"
      />

      {#if workspaceStore.loadingUserTags && !workspaceStore.userTagsLoaded}
        <div class="flex items-center gap-2 px-2 py-1.5 text-xs text-[var(--sn-muted)]">
          <LoaderCircle class="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          <span>Loading tags...</span>
        </div>
      {:else}
        <div class="max-h-44 overflow-y-auto space-y-0.5">
          {#if normalizedQuery && !exactMatchExists}
            <button
              type="button"
              onclick={() => void handleCreateOrAttach()}
              disabled={workspaceStore.savingTag}
              class="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-[var(--sn-accent)] hover:bg-[var(--sn-hover)] transition-colors cursor-pointer"
            >
              <Plus class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span class="truncate">Create "{normalizedQuery}"</span>
            </button>
          {/if}

          {#each availableTags as tag (tag.id)}
            <div class="group flex items-center justify-between rounded-lg hover:bg-[var(--sn-hover)] transition-colors">
              <button
                type="button"
                onclick={() => void handleAttachExisting(tag.id)}
                disabled={workspaceStore.savingTag}
                class="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-xs text-[var(--sn-ink)] cursor-pointer"
              >
                <Hash class="h-3 w-3 shrink-0 text-[var(--sn-muted)]" aria-hidden="true" />
                <span class="truncate">{tag.name}</span>
              </button>
              {#if confirmDeleteTagId === tag.id}
                <div class="me-1 flex items-center gap-1">
                  <button
                    type="button"
                    onclick={async () => {
                      await workspaceStore.deleteUserTag(tag.id);
                      confirmDeleteTagId = null;
                    }}
                    disabled={workspaceStore.savingTag}
                    aria-label={`Confirm delete tag ${tag.name} everywhere`}
                    class="rounded-md bg-[var(--sn-danger-surface)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--sn-danger)] cursor-pointer disabled:opacity-50"
                  >
                    Delete?
                  </button>
                  <button
                    type="button"
                    onclick={() => (confirmDeleteTagId = null)}
                    aria-label="Cancel delete"
                    class="inline-flex h-5 w-5 items-center justify-center rounded-md text-[var(--sn-muted)] hover:text-[var(--sn-ink)] cursor-pointer"
                  >
                    <X class="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              {:else}
                <button
                  type="button"
                  onclick={() => (confirmDeleteTagId = tag.id)}
                  disabled={workspaceStore.savingTag}
                  aria-label={`Delete tag ${tag.name} everywhere`}
                  title="Delete tag everywhere"
                  class="me-1 inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--sn-muted)] opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-[var(--sn-danger-surface)] hover:text-[var(--sn-danger)] transition-all cursor-pointer"
                >
                  <Trash2 class="h-3 w-3" aria-hidden="true" />
                </button>
              {/if}
            </div>
          {/each}

          {#if availableTags.length === 0 && (!normalizedQuery || exactMatchExists)}
            <p class="px-2 py-1.5 text-xs text-[var(--sn-muted)]">
              {normalizedQuery ? 'Tag already attached or no match.' : 'Type a name to create a tag.'}
            </p>
          {/if}
        </div>
      {/if}
    </div>
  {/if}

  {#if workspaceStore.pageTagsError || workspaceStore.tagActionError}
    <div
      role="alert"
      class="mt-1.5 flex items-center gap-1.5 rounded-xl bg-[var(--sn-danger-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--sn-danger)]"
    >
      <CircleAlert class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{workspaceStore.tagActionError ?? workspaceStore.pageTagsError}</span>
    </div>
  {/if}
</div>
