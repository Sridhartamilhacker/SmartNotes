<script lang="ts">
  import { onMount } from 'svelte';
  import { FileText, Trash2 } from '@lucide/svelte';
  import type { EmojiClickEvent } from 'emoji-picker-element/shared';
  import emojiDataUrl from 'emoji-picker-element-data/en/emojibase/data.json?url';
  import { themeStore } from '../../theme.svelte';

  interface Props {
    currentIcon: string | null;
    disabled?: boolean;
    onSelectIcon: (emoji: string | null) => void;
  }

  let { currentIcon, disabled = false, onSelectIcon }: Props = $props();

  let popoverEl = $state<HTMLDivElement | null>(null);
  let pickerEl = $state<HTMLElement | null>(null);
  let hasOpened = $state(false);
  let pickerReady = $state(false);

  onMount(() => {
    void import('emoji-picker-element').then(() => {
      pickerReady = true;
    });
  });

  function choose(emoji: string | null) {
    popoverEl?.hidePopover?.();
    onSelectIcon(emoji);
  }

  function handlePopoverToggle(event: Event) {
    const toggleEvent = event as ToggleEvent;
    if (toggleEvent.newState === 'open') {
      hasOpened = true;
    }
  }

  $effect(() => {
    const el = pickerEl;
    if (!el) return;

    const handleEmojiClick = (event: Event) => {
      const detail = (event as EmojiClickEvent).detail;
      const unicode = detail?.unicode;
      if (unicode) {
        choose(unicode);
      }
    };

    el.addEventListener('emoji-click', handleEmojiClick);
    return () => {
      el.removeEventListener('emoji-click', handleEmojiClick);
    };
  });
</script>

<div class="relative shrink-0">
  <button
    type="button"
    popovertarget="page-emoji-popover"
    disabled={disabled}
    aria-label={currentIcon ? `Change page icon (${currentIcon})` : 'Choose page emoji icon'}
    title="Choose page icon"
    class="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--sn-chip-bg)] text-[var(--sn-accent)] transition-colors hover:bg-[var(--sn-chip-hover)] disabled:opacity-50 cursor-pointer"
  >
    {#if currentIcon}
      <span class="text-2xl leading-none" aria-hidden="true">{currentIcon}</span>
    {:else}
      <FileText class="h-5 w-5" aria-hidden="true" />
    {/if}
  </button>

  <div
    bind:this={popoverEl}
    id="page-emoji-popover"
    popover="auto"
    ontoggle={handlePopoverToggle}
    aria-label="Page emoji picker"
    class="sn-emoji-popover sn-island"
  >
    <div class="mb-2 flex items-center justify-between gap-2 px-1">
      <span class="text-xs font-semibold uppercase tracking-wider text-[var(--sn-muted)]">
        Page Icon
      </span>
      {#if currentIcon}
        <button
          type="button"
          onclick={() => choose(null)}
          class="sn-btn sn-btn-ghost !min-h-7 !px-2 !text-xs"
        >
          <Trash2 class="h-3 w-3" aria-hidden="true" />
          <span>Remove</span>
        </button>
      {/if}
    </div>

    {#if hasOpened && pickerReady}
      <emoji-picker
        bind:this={pickerEl}
        data-source={emojiDataUrl}
        class={themeStore.current === 'dark' ? 'dark sn-emoji-picker' : 'light sn-emoji-picker'}
      ></emoji-picker>
    {:else}
      <div class="flex h-[21rem] items-center justify-center text-xs text-[var(--sn-muted)]">
        Loading emojis...
      </div>
    {/if}
  </div>
</div>
