<script lang="ts">
  interface Props {
    value: string;
    placeholder: string;
    ariaLabel: string;
    editLabel: string;
    editTitle: string;
    maxlength?: number;
    selectOnFocus?: boolean;
    asHeading?: boolean;
    buttonClass?: string;
    displayClass?: string;
    inputClass?: string;
    wrapperClass?: string;
    resetKey?: unknown;
    onCommit: (nextValue: string) => Promise<void> | void;
  }

  let {
    value,
    placeholder,
    ariaLabel,
    editLabel,
    editTitle,
    maxlength = 255,
    selectOnFocus = false,
    asHeading = false,
    buttonClass = '',
    displayClass = '',
    inputClass = '',
    wrapperClass = '',
    resetKey,
    onCommit,
  }: Props = $props();

  let isEditing = $state(false);
  let draft = $state('');
  let inputEl = $state<HTMLInputElement | null>(null);

  $effect(() => {
    resetKey;
    value;
    isEditing = false;
    draft = value;
  });

  function startEditing() {
    draft = value;
    isEditing = true;
    queueMicrotask(() => {
      inputEl?.focus();
      if (selectOnFocus) {
        inputEl?.select();
      }
    });
  }

  async function commit() {
    if (!isEditing) return;
    isEditing = false;
    await onCommit(draft);
  }

  function cancel() {
    isEditing = false;
    draft = value;
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter') {
      event.preventDefault();
      void commit();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      cancel();
    }
  }
</script>

{#if isEditing}
  <div class={wrapperClass}>
    <input
      bind:this={inputEl}
      bind:value={draft}
      type="text"
      {maxlength}
      aria-label={ariaLabel}
      {placeholder}
      onblur={() => void commit()}
      onkeydown={handleKeydown}
      class={inputClass}
    />
  </div>
{:else}
  <button
    type="button"
    onclick={startEditing}
    aria-label={editLabel}
    title={editTitle}
    class={buttonClass}
  >
    {#if asHeading}
      <h1 class={displayClass}>{value || placeholder}</h1>
    {:else}
      <p class={displayClass}>{value || placeholder}</p>
    {/if}
  </button>
{/if}
