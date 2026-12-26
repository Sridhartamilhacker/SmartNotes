<script lang="ts">
  import { untrack } from 'svelte';
  import { Check, CircleAlert, ImagePlus, LoaderCircle, Trash2 } from '@lucide/svelte';
  import { COVER_PRESETS, MAX_COVER_LENGTH, validateCoverUrl } from '../../utils/pageCover';

  type PreviewStatus = 'idle' | 'loading' | 'loaded' | 'error';

  interface Props {
    currentCover: string | null;
    pageId: number;
    disabled?: boolean;
    errorMessage?: string | null;
    triggerLabel?: string;
    triggerVariant?: 'ghost' | 'secondary';
    triggerClass?: string;
    align?: 'start' | 'end';
    onOpenChange?: (open: boolean) => void;
    onSelectCover: (cover: string) => Promise<boolean>;
    onRemoveCover: () => Promise<boolean>;
  }

  let {
    currentCover,
    pageId,
    disabled = false,
    errorMessage = null,
    triggerLabel = 'Add cover',
    triggerVariant = 'ghost',
    triggerClass = '',
    align = 'start',
    onOpenChange,
    onSelectCover,
    onRemoveCover,
  }: Props = $props();

  const uid = $props.id();
  const popoverId = $derived(`cover-picker-${uid}`);
  const urlInputId = $derived(`cover-url-input-${uid}`);
  const urlHintId = $derived(`cover-url-hint-${uid}`);
  const urlErrorId = $derived(`cover-url-error-${uid}`);

  let popoverEl = $state<HTMLDivElement | null>(null);
  let urlInputEl = $state<HTMLInputElement | null>(null);
  let previewImgEl = $state<HTMLImageElement | null>(null);

  let urlDraft = $state('');
  let previewedUrl = $state('');
  let previewStatus = $state<PreviewStatus>('idle');
  let urlError = $state<string | null>(null);
  let previewRequestId = $state(0);

  const canApplyPreview = $derived(
    previewStatus === 'loaded' && previewedUrl.length > 0 && !disabled,
  );
  const describedByIds = $derived(urlError ? `${urlHintId} ${urlErrorId}` : urlHintId);

  function closePopoverIfOpen() {
    if (popoverEl?.matches?.(':popover-open')) {
      popoverEl.hidePopover?.();
    }
  }

  function resetPreviewState() {
    previewRequestId += 1;
    previewedUrl = '';
    previewStatus = 'idle';
    urlError = null;
  }

  // Close popover and clear URL preview state when switching pages.
  $effect(() => {
    pageId;
    untrack(() => {
      closePopoverIfOpen();
      urlDraft = '';
      resetPreviewState();
    });
  });

  // Handle already-cached preview images that may finish loading before onload attaches.
  $effect(() => {
    const img = previewImgEl;
    if (!img || previewStatus !== 'loading' || !previewedUrl) return;
    if (img.complete) {
      previewStatus = img.naturalWidth > 0 ? 'loaded' : 'error';
    }
  });

  function handleToggle(event: Event) {
    const toggleEvent = event as ToggleEvent;
    onOpenChange?.(toggleEvent.newState === 'open');
  }

  function handleUrlInput() {
    // Editing the URL invalidates any previously loaded preview until re-previewed.
    resetPreviewState();
  }

  function handlePreviewSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (disabled) return;

    const validation = validateCoverUrl(urlDraft);
    if (!validation.valid) {
      previewRequestId += 1;
      previewedUrl = '';
      previewStatus = 'idle';
      urlError = validation.error;
      urlInputEl?.focus();
      return;
    }

    urlError = null;
    previewRequestId += 1;
    const isSameUrl = previewedUrl === validation.url;
    previewedUrl = validation.url;
    previewStatus = 'loading';

    if (isSameUrl && previewImgEl?.complete) {
      previewStatus = previewImgEl.naturalWidth > 0 ? 'loaded' : 'error';
    }
  }

  function handlePreviewLoad(requestId: number) {
    if (requestId !== previewRequestId) return;
    previewStatus = 'loaded';
  }

  function handlePreviewError(requestId: number) {
    if (requestId !== previewRequestId) return;
    previewStatus = 'error';
  }

  async function handleSelectPreset(presetKey: string) {
    if (disabled) return;
    const ok = await onSelectCover(presetKey);
    if (ok) {
      resetPreviewState();
      urlDraft = '';
      closePopoverIfOpen();
    }
  }

  async function handleApplyPreview() {
    if (!canApplyPreview) return;
    const ok = await onSelectCover(previewedUrl);
    if (ok) {
      resetPreviewState();
      urlDraft = '';
      closePopoverIfOpen();
    }
  }

  async function handleRemove() {
    if (disabled) return;
    const ok = await onRemoveCover();
    if (ok) {
      resetPreviewState();
      urlDraft = '';
      closePopoverIfOpen();
    }
  }
</script>

<div class="relative inline-flex shrink-0">
  <button
    type="button"
    popovertarget={popoverId}
    disabled={disabled}
    class={`sn-btn ${triggerVariant === 'secondary' ? 'sn-btn-secondary' : 'sn-btn-ghost'} ${triggerClass}`}
  >
    <ImagePlus class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    <span>{triggerLabel}</span>
  </button>

  <div
    bind:this={popoverEl}
    id={popoverId}
    popover="auto"
    ontoggle={handleToggle}
    aria-label="Page cover picker"
    class={`sn-cover-popover sn-island ${align === 'end' ? 'sn-cover-popover-end' : ''}`}
  >
    <div class="mb-3 flex items-center justify-between gap-2">
      <div class="flex items-center gap-1.5">
        <span class="text-xs font-semibold uppercase tracking-wider text-[var(--sn-muted)]">
          Cover
        </span>
        {#if disabled}
          <LoaderCircle
            class="h-3.5 w-3.5 animate-spin text-[var(--sn-muted)]"
            aria-label="Saving page cover"
          />
        {/if}
      </div>

      {#if currentCover !== null}
        <button
          type="button"
          onclick={() => void handleRemove()}
          disabled={disabled}
          class="sn-btn sn-btn-ghost sn-cover-danger-btn !min-h-7 !px-2 !text-xs"
        >
          <Trash2 class="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Remove</span>
        </button>
      {/if}
    </div>

    {#if errorMessage}
      <div
        role="alert"
        class="mb-3 flex items-start gap-2 rounded-xl bg-[var(--sn-danger-surface)] px-2.5 py-2 text-xs font-medium text-[var(--sn-danger)]"
      >
        <CircleAlert class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{errorMessage}</span>
      </div>
    {/if}

    <!-- 6 Curated Gradient Presets -->
    <div class="mb-3.5">
      <p class="mb-2 text-[11px] font-medium text-[var(--sn-muted)]">Gradients</p>
      <div class="grid grid-cols-3 gap-2">
        {#each COVER_PRESETS as preset (preset.key)}
          {@const isActive = currentCover === preset.key}
          <button
            type="button"
            disabled={disabled}
            aria-pressed={isActive}
            onclick={() => void handleSelectPreset(preset.key)}
            class={`group relative flex h-14 w-full items-end justify-start overflow-hidden rounded-xl p-1.5 text-left transition-transform active:scale-[0.98] disabled:opacity-50 cursor-pointer ${preset.cssClass} ${isActive ? 'ring-2 ring-[var(--sn-accent)] ring-offset-2 ring-offset-[var(--sn-elevated)]' : 'border border-[var(--sn-island-border)] hover:brightness-105'}`}
          >
            <span class="sn-cover-swatch-label inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold leading-none">
              {preset.label}
            </span>
            {#if isActive}
              <span
                class="absolute end-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--sn-accent)] text-[var(--sn-accent-ink)]"
                aria-hidden="true"
              >
                <Check class="h-2.5 w-2.5" strokeWidth={3} />
              </span>
            {/if}
          </button>
        {/each}
      </div>
    </div>

    <!-- Custom Image URL (mandatory preview-before-save) -->
    <div class="border-t border-[var(--sn-island-border)] pt-3">
      <form onsubmit={handlePreviewSubmit} novalidate class="space-y-2.5">
        <div class="space-y-1">
          <div class="flex items-baseline justify-between gap-2">
            <label for={urlInputId} class="text-[11px] font-medium text-[var(--sn-ink)]">
              Image URL
            </label>
            <span id={urlHintId} class="text-[10px] text-[var(--sn-muted)]">
              http(s) only, max {MAX_COVER_LENGTH} chars
            </span>
          </div>

          <div class="flex items-center gap-1.5">
            <input
              bind:this={urlInputEl}
              id={urlInputId}
              name="coverUrl"
              type="url"
              maxlength={MAX_COVER_LENGTH}
              bind:value={urlDraft}
              oninput={handleUrlInput}
              autocomplete="url"
              autocorrect="off"
              autocapitalize="none"
              spellcheck="false"
              enterkeyhint="go"
              placeholder="https://example.com/cover.jpg"
              aria-invalid={urlError || previewStatus === 'error' ? 'true' : 'false'}
              aria-describedby={describedByIds}
              class="min-w-0 flex-1 rounded-lg border border-[var(--sn-border)] bg-[var(--sn-surface)] px-2.5 py-1.5 text-xs text-[var(--sn-ink)] placeholder:text-[var(--sn-muted)]/70 focus-visible:outline-2 focus-visible:outline-[var(--sn-accent)] focus-visible:outline-offset-0"
            />

            <button
              type="submit"
              disabled={disabled}
              class="sn-btn sn-btn-secondary !min-h-8 !px-3 !text-xs shrink-0"
            >
              Preview
            </button>
          </div>

          {#if urlError}
            <p
              id={urlErrorId}
              role="alert"
              class="flex items-start gap-1.5 pt-0.5 text-[11px] font-medium text-[var(--sn-danger)]"
            >
              <CircleAlert class="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{urlError}</span>
            </p>
          {/if}
        </div>

        {#if previewedUrl && (previewStatus === 'loading' || previewStatus === 'loaded')}
          {@const reqId = previewRequestId}
          <div class="relative h-28 w-full overflow-hidden rounded-xl border border-[var(--sn-island-border)] bg-[var(--sn-surface)]">
            <img
              bind:this={previewImgEl}
              src={previewedUrl}
              alt="Selected cover preview"
              referrerpolicy="no-referrer"
              onload={() => handlePreviewLoad(reqId)}
              onerror={() => handlePreviewError(reqId)}
              class={`h-full w-full object-cover transition-opacity duration-150 ${previewStatus === 'loaded' ? 'opacity-100' : 'opacity-0'}`}
            />
            {#if previewStatus === 'loading'}
              <div class="absolute inset-0 flex items-center justify-center gap-2 text-xs text-[var(--sn-muted)]">
                <LoaderCircle class="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Loading preview...</span>
              </div>
            {/if}
          </div>
        {:else if previewStatus === 'error'}
          <div
            role="alert"
            class="flex items-start gap-2 rounded-xl bg-[var(--sn-danger-surface)] px-2.5 py-2.5 text-xs text-[var(--sn-danger)]"
          >
            <CircleAlert class="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Could not load image from this URL. Check the link and try previewing again.</span>
          </div>
        {/if}

        <div class="flex items-center justify-between gap-2 pt-0.5">
          <span class="text-[10px] text-[var(--sn-muted)]">
            {#if previewStatus === 'loaded'}
              Preview ready to apply.
            {:else}
              Preview required before applying.
            {/if}
          </span>

          <button
            type="button"
            disabled={!canApplyPreview}
            onclick={() => void handleApplyPreview()}
            class="sn-btn sn-btn-primary !min-h-8 !px-3.5 !text-xs shrink-0"
          >
            {#if disabled}
              <LoaderCircle class="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            {/if}
            <span>Apply cover</span>
          </button>
        </div>
      </form>
    </div>
  </div>
</div>
