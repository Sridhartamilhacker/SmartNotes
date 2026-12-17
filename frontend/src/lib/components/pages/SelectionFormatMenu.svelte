<script lang="ts">
  import { Bold, Code, Italic, Sigma, Strikethrough } from '@lucide/svelte';
  import type { InlineFormatKind } from '../../utils/inlineFormat';

  interface Props {
    x: number;
    y: number;
    onApplyFormat: (format: InlineFormatKind) => void;
    onClose: () => void;
  }

  let { x, y, onApplyFormat, onClose }: Props = $props();

  let menuEl = $state<HTMLDivElement | null>(null);

  const clampedPosition = $derived.by(() => {
    if (typeof window === 'undefined') return { left: x, top: y };
    const menuWidth = 240;
    const menuHeight = 44;
    const left = Math.max(8, Math.min(x, window.innerWidth - menuWidth - 8));
    const top = Math.max(8, Math.min(y + 8, window.innerHeight - menuHeight - 8));
    return { left, top };
  });

  const actions: Array<{ id: InlineFormatKind; label: string; hint: string }> = [
    { id: 'bold', label: 'Bold', hint: '**text**' },
    { id: 'italic', label: 'Italic', hint: '*text*' },
    { id: 'strike', label: 'Strikethrough', hint: '~~text~~' },
    { id: 'code', label: 'Inline code', hint: '`text`' },
    { id: 'formula', label: 'Formula', hint: '$formula$' },
  ];

  $effect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (menuEl && !menuEl.contains(event.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  });
</script>

<div
  bind:this={menuEl}
  role="toolbar"
  aria-label="Text formatting"
  style:left={`${clampedPosition.left}px`}
  style:top={`${clampedPosition.top}px`}
  class="fixed z-50 flex items-center gap-0.5 rounded-xl border border-[var(--sn-island-border)] bg-[var(--sn-elevated)] p-1 shadow-xl shadow-black/15 dark:shadow-black/50"
>
  {#each actions as action (action.id)}
    <button
      type="button"
      onmousedown={(e) => e.preventDefault()}
      onclick={() => onApplyFormat(action.id)}
      aria-label={action.label}
      title={`${action.label} (${action.hint})`}
      class="sn-btn sn-btn-ghost !min-h-8 !min-w-8 !px-2 !py-1 gap-1 text-xs"
    >
      {#if action.id === 'bold'}
        <Bold class="h-3.5 w-3.5" aria-hidden="true" />
      {:else if action.id === 'italic'}
        <Italic class="h-3.5 w-3.5" aria-hidden="true" />
      {:else if action.id === 'strike'}
        <Strikethrough class="h-3.5 w-3.5" aria-hidden="true" />
      {:else if action.id === 'code'}
        <Code class="h-3.5 w-3.5" aria-hidden="true" />
      {:else}
        <Sigma class="h-3.5 w-3.5" aria-hidden="true" />
        <span class="text-[11px] font-medium">Formula</span>
      {/if}
    </button>
  {/each}
</div>
