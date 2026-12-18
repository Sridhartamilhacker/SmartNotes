<script lang="ts">
  import { BookOpen, Plus, RefreshCw } from '@lucide/svelte';
  import { onMount, untrack } from 'svelte';
  import { fetchRandomQuote, getFallbackQuote, type Quote } from '../../api/quote';
  import { workspaceStore } from '../../stores/workspace.svelte';

  const REFRESH_INTERVAL_MS = 5 * 60 * 1000;

  let quote = $state<Quote>(getFallbackQuote());
  let loading = $state(false);
  let abortController: AbortController | null = null;

  async function loadQuote() {
    abortController?.abort();
    const controller = new AbortController();
    abortController = controller;
    loading = true;
    const currentText = untrack(() => quote.text);
    try {
      quote = await fetchRandomQuote(controller.signal, currentText);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        quote = getFallbackQuote(currentText);
      }
    } finally {
      if (abortController === controller) {
        loading = false;
      }
    }
  }

  onMount(() => {
    void loadQuote();
    const timer = window.setInterval(() => {
      void loadQuote();
    }, REFRESH_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
      abortController?.abort();
    };
  });
</script>

<section
  aria-label="Workspace home"
  class="flex flex-1 flex-col items-center justify-center px-6 py-12 sm:px-12"
>
  <div class="w-full max-w-xl text-center space-y-6">
    <div class="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--sn-surface)] text-[var(--sn-accent)]">
      <BookOpen class="h-5 w-5" aria-hidden="true" />
    </div>

    <figure class="space-y-3" aria-live="polite">
      <blockquote class="text-xl sm:text-2xl leading-relaxed font-medium tracking-tight text-[var(--sn-ink)] text-balance">
        “{quote.text}”
      </blockquote>
      <figcaption class="text-sm text-[var(--sn-muted)]">
        — {quote.author}
      </figcaption>
    </figure>

    <div class="flex flex-wrap items-center justify-center gap-2 pt-2">
      <button
        type="button"
        onclick={() => void workspaceStore.createPage(null)}
        disabled={workspaceStore.creatingPage}
        class="sn-btn sn-btn-primary"
      >
        <Plus class="h-4 w-4" aria-hidden="true" />
        <span>New page</span>
      </button>

      <button
        type="button"
        onclick={() => void loadQuote()}
        disabled={loading}
        aria-label="Load another quote"
        class="sn-btn sn-btn-ghost"
      >
        <RefreshCw class={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        <span>New quote</span>
      </button>
    </div>
  </div>
</section>
