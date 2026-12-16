<script lang="ts">
  import { onMount } from 'svelte';
  import {
    PanelLeft,
    Sun,
    Moon,
    RefreshCw,
    FileText,
    Plus,
    Activity,
    Database,
    Clock,
    CircleAlert,
    CircleCheck,
  } from '@lucide/svelte';
  import { themeStore } from './lib/theme.svelte';
  import { checkBackendHealth, type HealthCheckResult } from './lib/api/health';

  let sidebarOpen = $state(true);
  let checking = $state(true);
  let health = $state<HealthCheckResult | null>(null);

  async function runHealthCheck() {
    checking = true;
    health = await checkBackendHealth();
    checking = false;
  }

  function handleKeydown(event: KeyboardEvent) {
    if ((event.metaKey || event.ctrlKey) && event.key === '\\') {
      event.preventDefault();
      sidebarOpen = !sidebarOpen;
    }
  }

  onMount(() => {
    void runHealthCheck();
  });
</script>

<svelte:window onkeydown={handleKeydown} />

<a href="#main-content" class="skip-link visually-hidden">Skip to main content</a>

<div class="flex h-dvh w-full overflow-hidden bg-[var(--sn-bg)] text-[var(--sn-ink)]">
  <!-- Collapsible Sidebar -->
  {#if sidebarOpen}
    <aside
      id="workspace-sidebar"
      aria-label="Workspace sidebar"
      class="flex w-64 shrink-0 flex-col border-r border-[var(--sn-border)] bg-[var(--sn-sidebar)] select-none"
    >
      <!-- Workspace Header -->
      <div class="flex h-12 items-center justify-between px-3 border-b border-[var(--sn-border)]">
        <div class="flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            class="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[var(--sn-ink)] text-xs font-semibold text-[var(--sn-bg)]"
          >
            S
          </span>
          <span class="truncate text-sm font-semibold tracking-tight">SmartNotes</span>
        </div>

        <button
          type="button"
          onclick={() => (sidebarOpen = false)}
          aria-expanded="true"
          aria-controls="workspace-sidebar"
          aria-label="Collapse sidebar"
          class="sn-btn sn-btn-ghost !min-w-7 !p-1"
        >
          <PanelLeft class="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <!-- Sidebar Sections -->
      <nav
        aria-label="Private notes"
        class="flex-1 overflow-y-auto overscroll-contain px-2 py-3 space-y-4"
      >
        <div>
          <div class="flex items-center justify-between px-2 pb-1">
            <span class="text-[11px] font-semibold uppercase tracking-wider text-[var(--sn-muted)]">
              Private Notes
            </span>
            <button
              type="button"
              aria-disabled="true"
              onclick={(e) => e.preventDefault()}
              aria-label="New page (available on Day 2)"
              class="sn-btn sn-btn-ghost !min-h-6 !min-w-6 !p-0.5"
            >
              <Plus class="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <ul class="space-y-0.5">
            <li>
              <div
                aria-current="page"
                class="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm bg-[var(--sn-hover)] font-medium"
              >
                <FileText class="h-4 w-4 shrink-0 text-[var(--sn-muted)]" aria-hidden="true" />
                <span class="truncate">Foundation &amp; Health</span>
              </div>
            </li>
          </ul>

          <p class="mt-2 px-2 text-xs text-[var(--sn-muted)] leading-relaxed">
            Nested pages arrive on Day 2 once the Spring Boot pages API is wired.
          </p>
        </div>
      </nav>

      <!-- Sidebar Footer -->
      <div class="border-t border-[var(--sn-border)] px-3 py-2.5 text-xs text-[var(--sn-muted)] flex items-center justify-between">
        <span>Day 1 / 14</span>
        <span class="rounded bg-[var(--sn-surface)] px-1.5 py-0.5 border border-[var(--sn-border)]">
          Local Mode
        </span>
      </div>
    </aside>
  {/if}

  <!-- Main Workspace Area -->
  <div class="flex flex-1 flex-col min-w-0">
    <!-- Top Bar -->
    <header class="flex h-12 shrink-0 items-center justify-between border-b border-[var(--sn-border)] px-4">
      <div class="flex items-center gap-2 min-w-0">
        {#if !sidebarOpen}
          <button
            type="button"
            onclick={() => (sidebarOpen = true)}
            aria-expanded="false"
            aria-controls="workspace-sidebar"
            aria-label="Expand sidebar"
            class="sn-btn sn-btn-ghost !min-w-7 !p-1.5"
          >
            <PanelLeft class="h-4 w-4" aria-hidden="true" />
          </button>
        {/if}

        <nav aria-label="Breadcrumb" class="flex items-center gap-1.5 text-sm text-[var(--sn-muted)] truncate">
          <span>Private Notes</span>
          <span aria-hidden="true">/</span>
          <span class="font-medium text-[var(--sn-ink)] truncate">Foundation &amp; Health</span>
        </nav>
      </div>

      <div class="flex items-center gap-2">
        <!-- Live Health Badge (Icon + Text, never color alone) -->
        <button
          type="button"
          onclick={runHealthCheck}
          aria-label="Recheck backend health"
          class="sn-btn sn-btn-secondary !rounded-full"
        >
          {#if checking}
            <RefreshCw class="h-3.5 w-3.5 animate-spin text-[var(--sn-muted)]" aria-hidden="true" />
            <span>Checking API</span>
          {:else if health?.ok}
            <CircleCheck class="h-3.5 w-3.5 text-[var(--sn-success)]" aria-hidden="true" />
            <span>API UP ({health.latencyMs}ms)</span>
          {:else}
            <CircleAlert class="h-3.5 w-3.5 text-[var(--sn-danger)]" aria-hidden="true" />
            <span>API Offline</span>
          {/if}
        </button>

        <!-- Theme Toggle (Two-state system-aware override) -->
        <button
          type="button"
          onclick={() => themeStore.toggle()}
          aria-label={themeStore.current === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          class="sn-btn sn-btn-secondary"
        >
          {#if themeStore.current === 'dark'}
            <Sun class="h-3.5 w-3.5" aria-hidden="true" />
            <span>Light</span>
          {:else}
            <Moon class="h-3.5 w-3.5" aria-hidden="true" />
            <span>Dark</span>
          {/if}
        </button>
      </div>
    </header>

    <!-- Main Document Canvas -->
    <main
      id="main-content"
      tabindex="-1"
      class="flex-1 overflow-y-auto overscroll-contain px-6 py-10 sm:px-12 focus:outline-none"
    >
      <div class="mx-auto max-w-3xl space-y-8">
        <!-- Page Title & Description (Preview of Day 3 Header) -->
        <header class="space-y-2 border-b border-[var(--sn-border)] pb-6">
          <p class="text-xs font-medium uppercase tracking-wider text-[var(--sn-muted)]">
            Day 1 • Project Foundation &amp; Health Check
          </p>
          <h1 class="text-3xl font-bold tracking-tight sm:text-4xl">
            SmartNotes Workspace
          </h1>
          <p class="text-base text-[var(--sn-muted)]">
            Svelte 5 + Tailwind CSS shell connected to your Java 27 Spring Boot API (<code class="font-mono text-sm">GET /api/health</code>).
          </p>
        </header>

        <!-- Health Check Card -->
        <section
          aria-labelledby="health-heading"
          class="rounded-xl border border-[var(--sn-border)] bg-[var(--sn-surface)] p-5 space-y-4"
        >
          <div class="flex items-center justify-between gap-4">
            <div class="flex items-center gap-2.5">
              <Activity class="h-5 w-5 text-[var(--sn-accent)]" aria-hidden="true" />
              <h2 id="health-heading" class="text-base font-semibold">
                Backend Connectivity (<code class="font-mono text-sm">GET /api/health</code>)
              </h2>
            </div>

            <button
              type="button"
              onclick={runHealthCheck}
              aria-disabled={checking}
              class="sn-btn sn-btn-secondary !bg-[var(--sn-bg)]"
            >
              <RefreshCw class={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Recheck</span>
            </button>
          </div>

          <div aria-live="polite" class="space-y-3">
            {#if checking && !health}
              <p class="text-sm text-[var(--sn-muted)]">
                Checking <code class="font-mono">/api/health</code>...
              </p>
            {:else if health?.ok && health.data}
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div class="rounded-lg border border-[var(--sn-border)] bg-[var(--sn-bg)] p-3">
                  <div class="flex items-center gap-1.5 text-xs text-[var(--sn-muted)]">
                    <CircleCheck class="h-3.5 w-3.5 text-[var(--sn-success)]" aria-hidden="true" />
                    <span>Service Status</span>
                  </div>
                  <p class="mt-1 text-sm font-semibold text-[var(--sn-success)]">
                    {health.data.status} (HTTP {health.httpStatus})
                  </p>
                </div>

                <div class="rounded-lg border border-[var(--sn-border)] bg-[var(--sn-bg)] p-3">
                  <div class="flex items-center gap-1.5 text-xs text-[var(--sn-muted)]">
                    <Database class="h-3.5 w-3.5" aria-hidden="true" />
                    <span>MariaDB</span>
                  </div>
                  <p class="mt-1 text-sm font-semibold">
                    {health.data.db ?? 'Not reported'}
                  </p>
                </div>

                <div class="rounded-lg border border-[var(--sn-border)] bg-[var(--sn-bg)] p-3">
                  <div class="flex items-center gap-1.5 text-xs text-[var(--sn-muted)]">
                    <Clock class="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Round-Trip Latency</span>
                  </div>
                  <p class="mt-1 text-sm font-semibold">
                    {health.latencyMs} ms
                  </p>
                </div>
              </div>

              <pre
                class="overflow-x-auto rounded-lg border border-[var(--sn-border)] bg-[var(--sn-bg)] p-3 text-xs font-mono text-[var(--sn-muted)]"
              >{JSON.stringify(health.data, null, 2)}</pre>
            {:else}
              <div class="rounded-lg border border-[var(--sn-danger)] bg-[var(--sn-danger-surface)] p-4 text-sm space-y-2">
                <div class="flex items-center gap-2 font-medium text-[var(--sn-danger)]">
                  <CircleAlert class="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Waiting for Spring Boot backend on <code class="font-mono">http://localhost:8080/api/health</code>
                  </span>
                </div>
                <p class="text-xs text-[var(--sn-muted)]">
                  {#if health?.error}
                    Last check: {health.error} ({health.latencyMs}ms).
                  {/if}
                  Once your Spring Boot server is running with <code class="font-mono">GET /api/health</code>, select
                  <strong>Recheck</strong> above.
                </p>
              </div>
            {/if}
          </div>
        </section>

        <!-- Keyboard Shortcut Tip -->
        <p class="text-xs text-[var(--sn-muted)]">
          Tip: Press <kbd class="rounded border border-[var(--sn-border)] bg-[var(--sn-surface)] px-1.5 py-0.5 font-mono">Ctrl + \</kbd> to toggle the sidebar.
        </p>
      </div>
    </main>
  </div>
</div>
