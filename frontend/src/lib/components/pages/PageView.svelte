<script lang="ts">
  import {
    ChevronRight,
    CircleAlert,
    FileText,
    LoaderCircle,
    RefreshCw,
  } from '@lucide/svelte';
  import { workspaceStore } from '../../stores/workspace.svelte';
  import { CODE_LANGUAGE_OPTIONS } from '../../utils/codeHighlight';
  import { composePageTitle, parsePageTitle } from '../../utils/pageTitle';
  import BlockRenderer from './BlockRenderer.svelte';
  import EmojiPickerPopover from './EmojiPickerPopover.svelte';
  import InlineTextField from './InlineTextField.svelte';
  import PageTags from './PageTags.svelte';

  const page = $derived(workspaceStore.selectedPage);
  const parsedTitle = $derived(page ? parsePageTitle(page.title) : { icon: null, text: '' });

  let editorScrollEl = $state<HTMLDivElement | null>(null);
  let viewportSlots = $state(10);
  let extraScrollSlots = $state(0);

  const emptySlotCount = $derived(viewportSlots + extraScrollSlots);

  const CODE_LANGUAGES = CODE_LANGUAGE_OPTIONS.filter((lang) => lang !== 'plain');

  // Reset scroll-added slots whenever the active page changes.
  $effect(() => {
    page?.id;
    extraScrollSlots = 0;
  });

  // Dynamically size empty ghost blocks to fill the visible editor area.
  $effect(() => {
    const el = editorScrollEl;
    if (!el) return;

    const updateSlots = () => {
      viewportSlots = Math.max(6, Math.ceil(el.clientHeight / 44));
    };
    updateSlots();

    const observer = new ResizeObserver(updateSlots);
    observer.observe(el);
    return () => observer.disconnect();
  });

  function handleEditorScroll() {
    const el = editorScrollEl;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 100) {
      extraScrollSlots += 4;
    }
  }

  async function commitTitleText(nextDraft: string) {
    if (!page) return;
    const typedParsed = parsePageTitle(nextDraft);
    const nextTitle = typedParsed.icon
      ? composePageTitle(typedParsed.icon, typedParsed.text)
      : composePageTitle(parsedTitle.icon, nextDraft);

    if (nextTitle !== page.title) {
      await workspaceStore.updateTitle(nextTitle);
    }
  }

  function handleSelectEmoji(nextEmoji: string | null) {
    if (!page) return;
    const nextTitle = composePageTitle(nextEmoji, parsedTitle.text);
    if (nextTitle !== page.title) {
      void workspaceStore.updateTitle(nextTitle);
    }
  }

  async function commitDescriptionText(nextDraft: string) {
    if (!page) return;
    const nextDescription = nextDraft.trim();
    if (nextDescription !== (page.description ?? '')) {
      await workspaceStore.updateDescription(nextDescription);
    }
  }
</script>

{#if page}
  <div
    bind:this={editorScrollEl}
    onscroll={handleEditorScroll}
    class="flex-1 overflow-y-auto overscroll-contain px-6 py-6 sm:px-12"
  >
    <div class="mx-auto flex min-h-full max-w-[72ch] flex-col">
      <!-- Page Header: Clickable Emoji Icon + Inline Editable Title -->
      <header class="space-y-2 pb-6">
        <div class="flex items-start gap-3">
          <div class="pt-1.5">
            <EmojiPickerPopover
              currentIcon={parsedTitle.icon}
              disabled={workspaceStore.savingTitle}
              onSelectIcon={handleSelectEmoji}
            />
          </div>

          <div class="min-w-0 flex-1 flex items-center gap-2">
            <InlineTextField
              value={parsedTitle.text}
              placeholder="Untitled"
              ariaLabel="Page title"
              editLabel={`Edit page title: ${parsedTitle.text || 'Untitled'}`}
              editTitle="Click to rename page"
              maxlength={240}
              selectOnFocus={true}
              asHeading={true}
              resetKey={page.id}
              wrapperClass="min-w-0 flex-1"
              buttonClass="group min-w-0 flex-1 rounded-lg px-1.5 py-1 -mx-1.5 text-left transition-colors hover:bg-[var(--sn-hover)]/60 cursor-text"
              displayClass="break-words text-3xl sm:text-4xl leading-[1.25] font-bold tracking-tight text-[var(--sn-ink)]"
              inputClass="w-full min-w-0 rounded-lg bg-[var(--sn-surface)] px-2 py-1 text-3xl sm:text-4xl leading-[1.25] font-bold tracking-tight text-[var(--sn-ink)] focus:outline-none"
              onCommit={commitTitleText}
            />

            {#if workspaceStore.savingTitle || workspaceStore.savingDescription}
              <LoaderCircle class="h-4 w-4 shrink-0 animate-spin text-[var(--sn-muted)]" aria-label="Saving page details" />
            {/if}
          </div>
        </div>

        {#if workspaceStore.saveTitleError}
          <div
            role="alert"
            class="ms-[56px] flex items-center gap-2 rounded-xl bg-[var(--sn-danger-surface)] px-3 py-2 text-xs font-medium text-[var(--sn-danger)]"
          >
            <CircleAlert class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{workspaceStore.saveTitleError}</span>
          </div>
        {/if}

        <InlineTextField
          value={page.description ?? ''}
          placeholder="Add a description..."
          ariaLabel="Page description"
          editLabel={page.description ? `Edit description: ${page.description}` : 'Add a description'}
          editTitle="Click to edit description"
          maxlength={500}
          resetKey={page.id}
          wrapperClass="ps-[56px]"
          buttonClass="ms-[56px] block w-[calc(100%-56px)] rounded-lg px-1.5 py-0.5 -mx-1.5 text-left transition-colors hover:bg-[var(--sn-hover)]/60 cursor-text"
          displayClass={page.description
            ? 'text-[15px] leading-relaxed text-[var(--sn-muted)]'
            : 'text-[15px] leading-relaxed text-[var(--sn-muted)]/50 italic'}
          inputClass="w-full rounded-lg bg-[var(--sn-surface)] px-2 py-1 text-[15px] leading-relaxed text-[var(--sn-ink)] placeholder:text-[var(--sn-muted)]/60 focus:outline-none"
          onCommit={commitDescriptionText}
        />

        <PageTags />
      </header>

      <!-- 1. Contents (Blocks) -->
      <section aria-label="Page contents" class="flex-1 py-2">
        <div aria-live="polite">
          {#if workspaceStore.loadingBlocks && workspaceStore.blocks.length === 0}
            <div class="space-y-3 py-2">
              <div class="h-7 w-2/3 rounded-lg bg-[var(--sn-hover)] animate-pulse"></div>
              <div class="h-4 w-full rounded-lg bg-[var(--sn-hover)] animate-pulse"></div>
              <div class="h-4 w-5/6 rounded-lg bg-[var(--sn-hover)] animate-pulse"></div>
            </div>
          {:else if workspaceStore.blocksError}
            <div class="rounded-2xl bg-[var(--sn-danger-surface)] p-4 text-sm space-y-3">
              <div class="flex items-center gap-2 font-medium text-[var(--sn-danger)]">
                <CircleAlert class="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{workspaceStore.blocksError}</span>
              </div>
              <button
                type="button"
                onclick={() => workspaceStore.refreshActivePage()}
                class="sn-btn sn-btn-secondary !text-xs border-0"
              >
                <RefreshCw class="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry</span>
              </button>
            </div>
          {:else}
            <BlockRenderer
              blocks={workspaceStore.blocks}
              {emptySlotCount}
              savingBlock={workspaceStore.savingBlock}
              deletingBlockId={workspaceStore.deletingBlockId}
              onCreateBlock={(payload) => workspaceStore.createBlock(payload)}
              onCreateBlocks={(payloads) => workspaceStore.createBlocks(payloads)}
              onUpdateBlock={(blockId, payload) => workspaceStore.updateBlock(blockId, payload)}
              onReorderBlocks={(orderedIds) => workspaceStore.reorderBlocks(orderedIds)}
              onDeleteBlock={(blockId) => workspaceStore.deleteBlock(blockId)}
            />
          {/if}
        </div>

        {#if workspaceStore.blockActionError}
          <div
            role="alert"
            class="mt-3 flex items-center gap-2 rounded-xl bg-[var(--sn-danger-surface)] px-3 py-2 text-xs font-medium text-[var(--sn-danger)]"
          >
            <CircleAlert class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{workspaceStore.blockActionError}</span>
          </div>
        {/if}

        <datalist id="sn-code-languages">
          {#each CODE_LANGUAGES as lang (lang)}
            <option value={lang}></option>
          {/each}
        </datalist>
      </section>

      <!-- 2. Bottom Notion-style Left-Aligned Pages Dropdown -->
      <section aria-label="Sub-pages" class="mt-10 pt-4 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <button
            type="button"
            onclick={() => workspaceStore.toggleChildPages()}
            aria-expanded={workspaceStore.childPagesOpen}
            aria-controls="editor-child-pages"
            class="sn-tree-row gap-2 px-2 py-1.5"
          >
            <ChevronRight
              class={`h-4 w-4 shrink-0 text-[var(--sn-muted)] transition-transform duration-150 ${workspaceStore.childPagesOpen ? 'rotate-90' : ''}`}
              aria-hidden="true"
            />
            <span class="text-sm font-semibold text-[var(--sn-ink)]">Pages</span>
            {#if workspaceStore.childPagesLoaded}
              <span class="rounded-full bg-[var(--sn-chip-bg)] px-2 py-0.5 text-xs font-medium text-[var(--sn-muted)]">
                {workspaceStore.childPages.length}
              </span>
            {/if}
          </button>

          {#if workspaceStore.childPagesOpen}
            <button
              type="button"
              onclick={() => workspaceStore.refreshActiveChildPages()}
              aria-disabled={workspaceStore.loadingChildPages}
              aria-label="Refresh contained pages"
              class="sn-btn sn-btn-ghost !min-h-7 !min-w-7 !p-1 shrink-0"
            >
              <RefreshCw
                class={`h-3.5 w-3.5 ${workspaceStore.loadingChildPages ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          {/if}
        </div>

        {#if workspaceStore.childPagesOpen}
          <div id="editor-child-pages" aria-live="polite" class="ps-5 space-y-1">
            {#if workspaceStore.loadingChildPages && workspaceStore.childPages.length === 0}
              <div class="space-y-1.5 py-1">
                <div class="h-8 rounded-lg bg-[var(--sn-hover)] animate-pulse"></div>
              </div>
            {:else if workspaceStore.childPagesError}
              <div class="rounded-xl bg-[var(--sn-danger-surface)] p-3 text-xs space-y-2">
                <div class="flex items-center gap-2 font-medium text-[var(--sn-danger)]">
                  <CircleAlert class="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{workspaceStore.childPagesError}</span>
                </div>
                <button
                  type="button"
                  onclick={() => workspaceStore.refreshActiveChildPages()}
                  class="sn-btn sn-btn-secondary !min-h-7 !px-3 !text-xs border-0"
                >
                  <RefreshCw class="h-3 w-3" aria-hidden="true" />
                  <span>Retry</span>
                </button>
              </div>
            {:else if workspaceStore.childPages.length === 0}
              <p class="px-2 py-1.5 text-xs text-[var(--sn-muted)] italic">
                No pages inside this page.
              </p>
            {:else}
              <ul class="space-y-0.5">
                {#each workspaceStore.childPages as child (child.id)}
                  {@const childParsed = parsePageTitle(child.title)}
                  <li>
                    <button
                      type="button"
                      onclick={() => workspaceStore.selectChildPage(child)}
                      class="sn-tree-row gap-2.5 px-2.5 py-2"
                    >
                      {#if childParsed.icon}
                        <span class="flex h-4 w-4 shrink-0 items-center justify-center text-sm leading-none" aria-hidden="true">
                          {childParsed.icon}
                        </span>
                      {:else}
                        <FileText class="h-4 w-4 shrink-0 text-[var(--sn-muted)]" aria-hidden="true" />
                      {/if}
                      <span class="min-w-0 flex-1">
                        <span class="block truncate text-sm font-medium text-[var(--sn-ink)]">
                          {childParsed.text || 'Untitled'}
                        </span>
                        {#if child.description}
                          <span class="block truncate text-xs font-normal text-[var(--sn-muted)]">
                            {child.description}
                          </span>
                        {/if}
                      </span>
                      <ChevronRight class="h-4 w-4 shrink-0 text-[var(--sn-muted)]" aria-hidden="true" />
                    </button>
                  </li>
                {/each}
              </ul>
            {/if}
          </div>
        {/if}
      </section>
    </div>
  </div>
{/if}
