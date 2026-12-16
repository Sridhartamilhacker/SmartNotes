<script lang="ts">
  import { ChevronRight } from '@lucide/svelte';
  import { workspaceStore } from '../../stores/workspace.svelte';
  import { parsePageTitle } from '../../utils/pageTitle';
</script>

{#if workspaceStore.selectedPage}
  <nav aria-label="Page breadcrumb" class="flex items-center gap-1 min-w-0 overflow-x-auto">
    {#each workspaceStore.breadcrumbs as crumb, index (crumb.id)}
      {@const crumbParsed = parsePageTitle(crumb.title)}
      {#if index > 0}
        <ChevronRight class="h-3.5 w-3.5 shrink-0 text-[var(--sn-muted)]" aria-hidden="true" />
      {/if}
      <button
        type="button"
        onclick={() => workspaceStore.navigateBreadcrumb(crumb)}
        aria-current={crumb.id === workspaceStore.selectedPage?.id ? 'page' : undefined}
        class={[
          'sn-btn !min-h-7 !px-3 !text-xs max-w-[12rem] border-0',
          crumb.id === workspaceStore.selectedPage?.id ? 'sn-btn-primary' : 'sn-btn-ghost',
        ].join(' ')}
      >
        {#if crumbParsed.icon}
          <span class="text-sm leading-none" aria-hidden="true">{crumbParsed.icon}</span>
        {/if}
        <span class="truncate">{crumbParsed.text || 'Untitled'}</span>
      </button>
    {/each}
  </nav>
{/if}
