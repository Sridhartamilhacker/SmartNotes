<script lang="ts">
  import { Check, Copy, GripVertical, Image as ImageIcon } from '@lucide/svelte';
  import type { BlockResponse } from '../../api/pages';

  interface Props {
    blocks: BlockResponse[];
  }

  let { blocks }: Props = $props();

  let copiedBlockId = $state<number | null>(null);

  function isRenderableImageUrl(value: string): boolean {
    const trimmed = value.trim();
    return (
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://') ||
      trimmed.startsWith('/') ||
      trimmed.startsWith('data:image/')
    );
  }

  async function copyCode(block: BlockResponse) {
    try {
      await navigator.clipboard.writeText(block.content);
      copiedBlockId = block.id;
      setTimeout(() => {
        if (copiedBlockId === block.id) {
          copiedBlockId = null;
        }
      }, 1800);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  }
</script>

<div class="space-y-1.5">
  {#each blocks as block (block.id)}
    <div
      class={[
        'group relative flex items-start gap-1.5 rounded-xl px-2 py-1 -mx-2 transition-colors hover:bg-[var(--sn-surface)]/80',
        block.parentBlockId !== null ? 'ms-6 border-s-2 border-[var(--sn-border)] ps-3' : '',
      ].join(' ')}
    >
      <span
        aria-hidden="true"
        class="mt-1.5 hidden sm:flex h-5 w-4 shrink-0 items-center justify-center text-[var(--sn-muted)] opacity-0 transition-opacity group-hover:opacity-60"
      >
        <GripVertical class="h-3.5 w-3.5" />
      </span>

      <div class="min-w-0 flex-1">
        {#if block.type === 'H1'}
          <h2 class="text-2xl sm:text-[1.75rem] font-bold tracking-tight text-[var(--sn-ink)] pt-2 pb-0.5 leading-snug">
            {block.content}
          </h2>
        {:else if block.type === 'H2'}
          <h3 class="text-xl sm:text-[1.375rem] font-semibold tracking-tight text-[var(--sn-ink)] pt-1.5 pb-0.5 leading-snug">
            {block.content}
          </h3>
        {:else if block.type === 'H3'}
          <h4 class="text-lg font-semibold text-[var(--sn-ink)] pt-1 leading-snug">
            {block.content}
          </h4>
        {:else if block.type === 'H4'}
          <h5 class="text-base font-semibold text-[var(--sn-ink)] pt-0.5 leading-snug">
            {block.content}
          </h5>
        {:else if block.type === 'H5'}
          <h6 class="text-sm font-semibold text-[var(--sn-muted)] pt-0.5">
            {block.content}
          </h6>
        {:else if block.type === 'CODE'}
          <div class="my-1.5 overflow-hidden rounded-2xl bg-[var(--sn-surface)]">
            <div class="flex items-center justify-between px-4 pt-2.5 pb-1">
              <span class="text-xs font-medium text-[var(--sn-muted)]">Code</span>
              <button
                type="button"
                onclick={() => copyCode(block)}
                aria-label={copiedBlockId === block.id ? 'Copied code' : 'Copy code'}
                class="sn-btn sn-btn-ghost !min-h-7 !px-2.5 !text-xs"
              >
                {#if copiedBlockId === block.id}
                  <Check class="h-3.5 w-3.5 text-[var(--sn-success)]" aria-hidden="true" />
                  <span>Copied</span>
                {:else}
                  <Copy class="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy</span>
                {/if}
              </button>
            </div>
            <pre class="overflow-x-auto px-4 pb-4 pt-1 text-[13px] leading-relaxed font-mono text-[var(--sn-ink)]"><code>{block.content}</code></pre>
          </div>
        {:else if block.type === 'IMAGE'}
          {#if isRenderableImageUrl(block.content)}
            <figure class="my-1.5 overflow-hidden rounded-2xl bg-[var(--sn-surface)]">
              <img
                src={block.content.trim()}
                alt="Page media block"
                class="max-h-80 w-full object-cover"
                loading="lazy"
              />
            </figure>
          {:else}
            <div class="my-1.5 flex items-center gap-2.5 rounded-2xl bg-[var(--sn-surface)] px-3.5 py-3 text-sm text-[var(--sn-muted)]">
              <ImageIcon class="h-4 w-4 shrink-0" aria-hidden="true" />
              <span class="truncate">{block.content}</span>
            </div>
          {/if}
        {:else}
          <p class="text-[15.5px] leading-[1.68] text-[var(--sn-ink)] whitespace-pre-wrap text-pretty py-0.5">
            {block.content}
          </p>
        {/if}
      </div>
    </div>
  {/each}
</div>
