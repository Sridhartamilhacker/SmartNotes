<script lang="ts">
  import { CircleAlert, PanelTop, Plus, Trash2 } from '@lucide/svelte';
  import type { BlockResponse, BlockUpdateRequest } from '../../api/pages';
  import { sanitizeBlockPropertiesForType } from '../../utils/inlineFormat';
  import {
    DEFAULT_COL_WIDTH,
    MAX_COL_WIDTH,
    MAX_ROW_HEIGHT,
    MAX_TABLE_COLUMNS,
    MAX_TABLE_ROWS,
    MIN_COL_WIDTH,
    MIN_ROW_HEIGHT,
    addTableColumn,
    addTableRow,
    clampColumnWidth,
    clampRowHeight,
    getTableProperties,
    parseTableContent,
    removeTableColumn,
    removeTableRow,
    serializeTableContent,
    updateTableCell,
    withTableProperties,
    type TableModel,
    type TableProperties,
  } from '../../utils/tableModel';

  interface Props {
    block: BlockResponse;
    onUpdateBlock?: (blockId: number, payload: BlockUpdateRequest) => Promise<BlockResponse | null>;
  }

  let { block, onUpdateBlock }: Props = $props();

  const AUTO_SAVE_DELAY_MS = 500;
  const KEYBOARD_RESIZE_STEP = 16;
  const KEYBOARD_RESIZE_LARGE_STEP = 48;

  function buildInitialState(currentBlock: BlockResponse): {
    model: TableModel;
    props: TableProperties;
    hasCustomRowHeights: boolean;
  } {
    const parsed = parseTableContent(currentBlock.content) ?? {
      headers: ['Column 1'],
      rows: [['']],
    };
    const totalRows = 1 + parsed.rows.length;
    return {
      model: parsed,
      props: getTableProperties(currentBlock.properties, parsed.headers.length, totalRows),
      hasCustomRowHeights: Array.isArray(currentBlock.properties?.rowHeights),
    };
  }

  let model = $state<TableModel>({ headers: ['Column 1'], rows: [['']] });
  let tableProps = $state<TableProperties>({
    columnWidths: [180],
    rowHeights: [40, 40],
    hasHeaderRow: true,
  });
  let hasCustomRowHeights = $state(false);
  let dirtyContent = $state(false);
  let isSaving = $state(false);
  let activeCellKey = $state<string | null>(null);
  let resizingColIdx = $state<number | null>(null);
  let resizingRowIdx = $state<number | null>(null);
  let liveAnnouncement = $state('');

  let tableEl = $state<HTMLTableElement | null>(null);
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let announceTimer: ReturnType<typeof setTimeout> | null = null;
  let lastSyncedBlockId = -1;
  let lastSyncedContent = '';
  let lastSyncedPropsJson = '';

  const colCount = $derived(model.headers.length);
  const totalRowCount = $derived(1 + model.rows.length);
  const isOversized = $derived(colCount > MAX_TABLE_COLUMNS || totalRowCount > MAX_TABLE_ROWS);
  const canEdit = $derived(Boolean(onUpdateBlock));
  const canAddCol = $derived(canEdit && colCount < MAX_TABLE_COLUMNS);
  const canAddRow = $derived(canEdit && totalRowCount < MAX_TABLE_ROWS);
  const canRemoveCol = $derived(canEdit && colCount > 1);
  const canRemoveRow = $derived(canEdit && model.rows.length > 1);
  const resizeMode = $derived(
    resizingColIdx !== null ? 'col' : resizingRowIdx !== null ? 'row' : undefined,
  );

  interface TableSnapshot {
    model: TableModel;
    tableProps: TableProperties;
    hasCustomRowHeights: boolean;
    dirtyContent: boolean;
  }

  function captureSnapshot(): TableSnapshot {
    return {
      model,
      tableProps,
      hasCustomRowHeights,
      dirtyContent,
    };
  }

  function restoreSnapshot(snapshot: TableSnapshot) {
    model = snapshot.model;
    tableProps = snapshot.tableProps;
    hasCustomRowHeights = snapshot.hasCustomRowHeights;
    dirtyContent = snapshot.dirtyContent;
    if (activeCellKey) {
      const [rowStr, colStr] = activeCellKey.split(':');
      if (Number(rowStr) >= 1 + model.rows.length || Number(colStr) >= model.headers.length) {
        activeCellKey = null;
      }
    }
  }

  let activeColResize: { colIdx: number; startX: number; startWidth: number } | null = null;
  let activeRowResize: { rowIdx: number; startY: number; startHeight: number } | null = null;

  function announce(message: string) {
    liveAnnouncement = message;
    if (announceTimer) clearTimeout(announceTimer);
    announceTimer = setTimeout(() => {
      liveAnnouncement = '';
      announceTimer = null;
    }, 1200);
  }

  function clearDebounce() {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  }

  // Cleanup timers on unmount without firing stray mutations.
  $effect(() => {
    return () => {
      clearDebounce();
      if (announceTimer) clearTimeout(announceTimer);
    };
  });

  // Sync local table state from props only when no edit or drag is in progress.
  $effect(() => {
    const incomingId = block.id;
    const incomingContent = block.content;
    const incomingPropsJson = JSON.stringify(block.properties ?? null);
    const isNewBlock = incomingId !== lastSyncedBlockId;

    if (!isNewBlock) {
      if (dirtyContent || activeCellKey !== null || resizingColIdx !== null || resizingRowIdx !== null) {
        return;
      }
      if (incomingContent === lastSyncedContent && incomingPropsJson === lastSyncedPropsJson) {
        return;
      }
    }

    const next = buildInitialState(block);
    model = next.model;
    tableProps = next.props;
    hasCustomRowHeights = next.hasCustomRowHeights;
    dirtyContent = false;
    lastSyncedBlockId = incomingId;
    lastSyncedContent = incomingContent;
    lastSyncedPropsJson = incomingPropsJson;
  });

  function autoSizeTextarea(el: HTMLTextAreaElement) {
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }

  function autoResizeAction(el: HTMLTextAreaElement, _value: string) {
    autoSizeTextarea(el);
    return {
      update() {
        autoSizeTextarea(el);
      },
    };
  }

  function buildPropertiesPayload(nextProps: TableProperties, includeRowHeights: boolean) {
    return sanitizeBlockPropertiesForType(
      'TABLE',
      withTableProperties(block.properties, {
        columnWidths: nextProps.columnWidths,
        rowHeights: includeRowHeights ? nextProps.rowHeights : [],
        hasHeaderRow: nextProps.hasHeaderRow,
      }),
    );
  }

  async function saveContentOnly(): Promise<void> {
    if (!onUpdateBlock || !dirtyContent) return;
    const serialized = serializeTableContent(model);
    if (serialized === lastSyncedContent) {
      dirtyContent = false;
      return;
    }

    isSaving = true;
    dirtyContent = false;
    try {
      const updated = await onUpdateBlock(block.id, {
        type: 'TABLE',
        content: serialized,
      });
      if (updated) {
        lastSyncedContent = updated.content;
      } else {
        dirtyContent = true;
      }
    } catch {
      dirtyContent = true;
    } finally {
      isSaving = false;
    }
  }

  async function saveFullState(
    nextModel: TableModel,
    nextProps: TableProperties,
    includeRowHeights: boolean,
    rollback: TableSnapshot,
  ): Promise<void> {
    if (!onUpdateBlock) return;
    if (isSaving) {
      restoreSnapshot(rollback);
      announce('Save in progress. Change reverted.');
      return;
    }
    clearDebounce();
    const serialized = serializeTableContent(nextModel);
    const mergedProps = buildPropertiesPayload(nextProps, includeRowHeights);

    isSaving = true;
    dirtyContent = false;
    try {
      const updated = await onUpdateBlock(block.id, {
        type: 'TABLE',
        content: serialized,
        properties: mergedProps,
      });
      if (updated) {
        lastSyncedContent = updated.content;
        lastSyncedPropsJson = JSON.stringify(updated.properties ?? null);
      } else {
        restoreSnapshot(rollback);
        announce('Unable to save table change. Reverted.');
      }
    } catch {
      restoreSnapshot(rollback);
      announce('Unable to save table change. Reverted.');
    } finally {
      isSaving = false;
    }
  }

  function scheduleContentSave() {
    clearDebounce();
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void saveContentOnly();
    }, AUTO_SAVE_DELAY_MS);
  }

  function handleCellInput(rowIdx: number, colIdx: number, event: Event) {
    if (!canEdit) return;
    const el = event.currentTarget as HTMLTextAreaElement;
    model = updateTableCell(model, rowIdx, colIdx, el.value);
    dirtyContent = true;
    autoSizeTextarea(el);
    scheduleContentSave();
  }

  function handleCellFocus(rowIdx: number, colIdx: number) {
    activeCellKey = `${rowIdx}:${colIdx}`;
  }

  function handleCellBlur(rowIdx: number, colIdx: number) {
    if (activeCellKey === `${rowIdx}:${colIdx}`) {
      activeCellKey = null;
    }
    if (dirtyContent) {
      clearDebounce();
      void saveContentOnly();
    }
  }

  function focusCell(rowIdx: number, colIdx: number) {
    queueMicrotask(() => {
      const target = tableEl?.querySelector<HTMLTextAreaElement>(
        `[data-sn-cell="${rowIdx}:${colIdx}"]`,
      );
      if (target) {
        target.focus();
      }
    });
  }

  function handleCellKeydown(rowIdx: number, colIdx: number, event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      (event.currentTarget as HTMLTextAreaElement).blur();
      return;
    }

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      const nextRow = rowIdx + 1;
      if (nextRow < totalRowCount) {
        focusCell(nextRow, colIdx);
      } else {
        (event.currentTarget as HTMLTextAreaElement).blur();
      }
      return;
    }

    if (event.key === 'Tab') {
      const flatIdx = rowIdx * colCount + colIdx;
      const totalCells = totalRowCount * colCount;
      const targetIdx = event.shiftKey ? flatIdx - 1 : flatIdx + 1;
      if (targetIdx >= 0 && targetIdx < totalCells) {
        event.preventDefault();
        focusCell(Math.floor(targetIdx / colCount), targetIdx % colCount);
      }
    }
  }

  function handleToggleHeaderRow() {
    if (!canEdit || isSaving) return;
    const rollback = captureSnapshot();
    const nextProps: TableProperties = {
      ...tableProps,
      hasHeaderRow: !tableProps.hasHeaderRow,
    };
    tableProps = nextProps;
    announce(nextProps.hasHeaderRow ? 'Header row enabled' : 'Header row disabled');
    void saveFullState(model, nextProps, hasCustomRowHeights, rollback);
  }

  function handleAddColumn() {
    if (!canEdit || isSaving) return;
    if (colCount >= MAX_TABLE_COLUMNS) {
      announce(`Maximum ${MAX_TABLE_COLUMNS} columns reached`);
      return;
    }
    const next = addTableColumn(model, tableProps);
    if (next.model === model) {
      announce(`Maximum ${MAX_TABLE_COLUMNS} columns reached`);
      return;
    }
    const rollback = captureSnapshot();
    model = next.model;
    tableProps = next.properties;
    const nextCount = next.model.headers.length;
    announce(
      nextCount >= MAX_TABLE_COLUMNS
        ? `Added column ${nextCount}. Maximum ${MAX_TABLE_COLUMNS} columns reached`
        : `Added column ${nextCount}`,
    );
    void saveFullState(next.model, next.properties, hasCustomRowHeights, rollback);
    focusCell(0, nextCount - 1);
  }

  function handleRemoveColumn(colIdx: number) {
    if (!canRemoveCol || isSaving) return;
    const next = removeTableColumn(model, tableProps, colIdx);
    if (next.model === model) return;
    const rollback = captureSnapshot();
    model = next.model;
    tableProps = next.properties;
    announce(`Removed column ${colIdx + 1}`);
    void saveFullState(next.model, next.properties, hasCustomRowHeights, rollback);
  }

  function handleAddRow() {
    if (!canEdit || isSaving) return;
    if (totalRowCount >= MAX_TABLE_ROWS) {
      announce(`Maximum ${MAX_TABLE_ROWS} rows reached`);
      return;
    }
    const next = addTableRow(model, tableProps);
    if (next.model === model) {
      announce(`Maximum ${MAX_TABLE_ROWS} rows reached`);
      return;
    }
    const rollback = captureSnapshot();
    model = next.model;
    tableProps = next.properties;
    hasCustomRowHeights = true;
    const nextTotalRows = 1 + next.model.rows.length;
    announce(
      nextTotalRows >= MAX_TABLE_ROWS
        ? `Added row ${nextTotalRows}. Maximum ${MAX_TABLE_ROWS} rows reached`
        : `Added row ${nextTotalRows}`,
    );
    void saveFullState(next.model, next.properties, hasCustomRowHeights, rollback);
    focusCell(next.model.rows.length, 0);
  }

  function handleRemoveRow(dataRowIdx: number) {
    if (!canRemoveRow || isSaving) return;
    const next = removeTableRow(model, tableProps, dataRowIdx);
    if (next.model === model) return;
    const rollback = captureSnapshot();
    model = next.model;
    tableProps = next.properties;
    hasCustomRowHeights = true;
    announce(`Removed row ${dataRowIdx + 2}`);
    void saveFullState(next.model, next.properties, hasCustomRowHeights, rollback);
  }

  // Column drag-to-resize (pointer capture + 60 FPS preview + single PATCH on pointerup)
  function startColResize(colIdx: number, event: PointerEvent) {
    if (!canEdit || isSaving || event.button !== 0 || colIdx >= tableProps.columnWidths.length) return;
    event.preventDefault();
    event.stopPropagation();

    const handle = event.currentTarget as HTMLElement;
    activeColResize = {
      colIdx,
      startX: event.clientX,
      startWidth: tableProps.columnWidths[colIdx],
    };
    resizingColIdx = colIdx;
    handle.setPointerCapture(event.pointerId);
  }

  function moveColResize(event: PointerEvent) {
    if (!activeColResize) return;
    const handle = event.currentTarget as HTMLElement;
    if (!handle.hasPointerCapture(event.pointerId)) return;

    const delta = event.clientX - activeColResize.startX;
    const nextWidth = clampColumnWidth(activeColResize.startWidth + delta);
    if (tableProps.columnWidths[activeColResize.colIdx] !== nextWidth) {
      const nextWidths = [...tableProps.columnWidths];
      nextWidths[activeColResize.colIdx] = nextWidth;
      tableProps = { ...tableProps, columnWidths: nextWidths };
    }
  }

  function endColResize(event: PointerEvent, cancelled = false) {
    if (!activeColResize) return;
    const handle = event.currentTarget as HTMLElement;
    if (handle.hasPointerCapture(event.pointerId)) {
      handle.releasePointerCapture(event.pointerId);
    }

    const { colIdx, startWidth } = activeColResize;
    activeColResize = null;
    resizingColIdx = null;

    if (cancelled) {
      const reverted = [...tableProps.columnWidths];
      reverted[colIdx] = startWidth;
      tableProps = { ...tableProps, columnWidths: reverted };
      return;
    }

    const finalWidth = tableProps.columnWidths[colIdx];
    if (finalWidth !== startWidth) {
      const reverted = [...tableProps.columnWidths];
      reverted[colIdx] = startWidth;
      const rollback: TableSnapshot = {
        model,
        tableProps: { ...tableProps, columnWidths: reverted },
        hasCustomRowHeights,
        dirtyContent,
      };
      announce(`Column ${colIdx + 1} width ${finalWidth} pixels`);
      void saveFullState(model, tableProps, hasCustomRowHeights, rollback);
    }
  }

  function handleColResizeKeydown(colIdx: number, event: KeyboardEvent) {
    if (!canEdit || isSaving || colIdx >= tableProps.columnWidths.length) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopPropagation();

    const step = event.shiftKey ? KEYBOARD_RESIZE_LARGE_STEP : KEYBOARD_RESIZE_STEP;
    const delta = event.key === 'ArrowRight' ? step : -step;
    const current = tableProps.columnWidths[colIdx];
    const nextWidth = clampColumnWidth(current + delta);
    if (nextWidth === current) return;

    const rollback = captureSnapshot();
    const nextWidths = [...tableProps.columnWidths];
    nextWidths[colIdx] = nextWidth;
    tableProps = { ...tableProps, columnWidths: nextWidths };
    announce(`Column ${colIdx + 1} width ${nextWidth} pixels`);
    void saveFullState(model, tableProps, hasCustomRowHeights, rollback);
  }

  // Row drag-to-resize (pointer capture + 60 FPS preview + single PATCH on pointerup)
  function startRowResize(visualRowIdx: number, event: PointerEvent) {
    if (!canEdit || isSaving || event.button !== 0 || visualRowIdx >= tableProps.rowHeights.length) return;
    event.preventDefault();
    event.stopPropagation();

    const handle = event.currentTarget as HTMLElement;
    activeRowResize = {
      rowIdx: visualRowIdx,
      startY: event.clientY,
      startHeight: tableProps.rowHeights[visualRowIdx],
    };
    resizingRowIdx = visualRowIdx;
    handle.setPointerCapture(event.pointerId);
  }

  function moveRowResize(event: PointerEvent) {
    if (!activeRowResize) return;
    const handle = event.currentTarget as HTMLElement;
    if (!handle.hasPointerCapture(event.pointerId)) return;

    const delta = event.clientY - activeRowResize.startY;
    const nextHeight = clampRowHeight(activeRowResize.startHeight + delta);
    if (tableProps.rowHeights[activeRowResize.rowIdx] !== nextHeight) {
      const nextHeights = [...tableProps.rowHeights];
      nextHeights[activeRowResize.rowIdx] = nextHeight;
      tableProps = { ...tableProps, rowHeights: nextHeights };
    }
  }

  function endRowResize(event: PointerEvent, cancelled = false) {
    if (!activeRowResize) return;
    const handle = event.currentTarget as HTMLElement;
    if (handle.hasPointerCapture(event.pointerId)) {
      handle.releasePointerCapture(event.pointerId);
    }

    const { rowIdx, startHeight } = activeRowResize;
    activeRowResize = null;
    resizingRowIdx = null;

    if (cancelled) {
      const reverted = [...tableProps.rowHeights];
      reverted[rowIdx] = startHeight;
      tableProps = { ...tableProps, rowHeights: reverted };
      return;
    }

    const finalHeight = tableProps.rowHeights[rowIdx];
    if (finalHeight !== startHeight) {
      const reverted = [...tableProps.rowHeights];
      reverted[rowIdx] = startHeight;
      const rollback: TableSnapshot = {
        model,
        tableProps: { ...tableProps, rowHeights: reverted },
        hasCustomRowHeights,
        dirtyContent,
      };
      hasCustomRowHeights = true;
      announce(`Row ${rowIdx + 1} height ${finalHeight} pixels`);
      void saveFullState(model, tableProps, true, rollback);
    }
  }

  function handleRowResizeKeydown(visualRowIdx: number, event: KeyboardEvent) {
    if (!canEdit || isSaving || visualRowIdx >= tableProps.rowHeights.length) return;
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    event.stopPropagation();

    const step = event.shiftKey ? KEYBOARD_RESIZE_LARGE_STEP : KEYBOARD_RESIZE_STEP;
    const delta = event.key === 'ArrowDown' ? step : -step;
    const current = tableProps.rowHeights[visualRowIdx];
    const nextHeight = clampRowHeight(current + delta);
    if (nextHeight === current) return;

    const rollback = captureSnapshot();
    const nextHeights = [...tableProps.rowHeights];
    nextHeights[visualRowIdx] = nextHeight;
    tableProps = { ...tableProps, rowHeights: nextHeights };
    hasCustomRowHeights = true;
    announce(`Row ${visualRowIdx + 1} height ${nextHeight} pixels`);
    void saveFullState(model, tableProps, true, rollback);
  }

  function rowHeightStyle(visualRowIdx: number): string | undefined {
    const h = tableProps.rowHeights[visualRowIdx];
    return h ? `height: ${h}px;` : undefined;
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="sn-table-shell group/table my-1.5 space-y-1"
  data-resizing={resizeMode}
  ondragstart={(e) => e.preventDefault()}
>
  <div class="visually-hidden" aria-live="polite">{liveAnnouncement}</div>

  <!-- Subtle hover/focus-within toolbar -->
  <div class="flex items-center justify-between gap-2 px-0.5 opacity-0 transition-opacity group-hover/table:opacity-100 group-focus-within/table:opacity-100">
    <div class="flex items-center gap-1.5">
      {#if canEdit}
        <button
          type="button"
          disabled={isSaving}
          onclick={handleToggleHeaderRow}
          aria-pressed={tableProps.hasHeaderRow}
          title={tableProps.hasHeaderRow ? 'Disable header row styling' : 'Enable header row styling'}
          class={[
            'sn-btn sn-btn-ghost !min-h-6 !px-2 !text-[11px] !gap-1',
            tableProps.hasHeaderRow ? '!bg-[var(--sn-chip-bg)] !text-[var(--sn-ink)]' : '',
          ].join(' ')}
        >
          <PanelTop class="h-3 w-3" aria-hidden="true" />
          <span>Header row</span>
        </button>
      {/if}
      <span class="text-[11px] text-[var(--sn-muted)] tabular-nums">
        {colCount} × {totalRowCount}
      </span>
      {#if !canAddCol && !canAddRow}
        <span class="text-[11px] text-[var(--sn-muted)]">
          Max {MAX_TABLE_COLUMNS} × {MAX_TABLE_ROWS} reached
        </span>
      {:else if !canAddCol}
        <span class="text-[11px] text-[var(--sn-muted)]">
          Max {MAX_TABLE_COLUMNS} columns
        </span>
      {:else if !canAddRow}
        <span class="text-[11px] text-[var(--sn-muted)]">
          Max {MAX_TABLE_ROWS} rows
        </span>
      {/if}
    </div>

    {#if isSaving}
      <span class="text-[11px] text-[var(--sn-muted)]" aria-live="polite">Saving…</span>
    {/if}
  </div>

  {#if isOversized}
    <div
      role="alert"
      class="flex items-center gap-2 rounded-xl bg-[var(--sn-danger-surface)] px-3 py-2 text-xs font-medium text-[var(--sn-danger)]"
    >
      <CircleAlert class="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        Table exceeds {MAX_TABLE_COLUMNS}×{MAX_TABLE_ROWS} limit ({colCount} × {totalRowCount}). Remove extra columns or rows to keep it within limit.
      </span>
    </div>
  {/if}

  <!-- Table + right-edge add-column rail -->
  <div class="flex items-stretch gap-1">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      tabindex="0"
      role="region"
      aria-label="Editable data table"
      class="sn-table-scroll min-w-0 flex-1 rounded-xl border border-[var(--sn-island-border)] bg-[var(--sn-bg)]"
    >
      <table bind:this={tableEl} class="sn-table text-left">
        <colgroup>
          {#if canEdit}
            <col style="width: 36px;" />
          {/if}
          {#each model.headers as _header, colIdx (colIdx)}
            <col style="width: {tableProps.columnWidths[colIdx] ?? DEFAULT_COL_WIDTH}px;" />
          {/each}
        </colgroup>

        {#if tableProps.hasHeaderRow}
          <thead>
            <tr class="group/row" style={rowHeightStyle(0)}>
              {#if canEdit}
                <th scope="col" class="sn-table-gutter-cell">
                  <span class="visually-hidden">Row actions</span>
                  <button
                    type="button"
                    aria-label="Resize header row height. Use Up and Down arrow keys."
                    data-active={resizingRowIdx === 0 ? 'true' : undefined}
                    onpointerdown={(e) => startRowResize(0, e)}
                    onpointermove={moveRowResize}
                    onpointerup={(e) => endRowResize(e)}
                    onpointercancel={(e) => endRowResize(e, true)}
                    onlostpointercapture={(e) => endRowResize(e)}
                    onkeydown={(e) => handleRowResizeKeydown(0, e)}
                    class="sn-table-row-resizer"
                  ></button>
                </th>
              {/if}

              {#each model.headers as header, colIdx (colIdx)}
                <th scope="col" class="sn-table-header-cell group/col">
                  <textarea
                    rows={1}
                    value={header}
                    readonly={!canEdit}
                    aria-label={`Header column ${colIdx + 1}`}
                    data-sn-cell={`0:${colIdx}`}
                    placeholder={`Column ${colIdx + 1}`}
                    use:autoResizeAction={header}
                    oninput={(e) => handleCellInput(0, colIdx, e)}
                    onfocus={() => handleCellFocus(0, colIdx)}
                    onblur={() => handleCellBlur(0, colIdx)}
                    onkeydown={(e) => handleCellKeydown(0, colIdx, e)}
                    class="sn-table-cell-input"
                  ></textarea>

                  {#if canRemoveCol}
                    <button
                      type="button"
                      disabled={isSaving}
                      onclick={() => handleRemoveColumn(colIdx)}
                      aria-label={`Delete column ${colIdx + 1}`}
                      title={`Delete column ${colIdx + 1}`}
                      class="sn-btn sn-btn-ghost sn-table-danger-btn absolute top-1 end-1.5 z-[3] !min-h-5 !min-w-5 !p-0.5 opacity-0 transition-opacity group-hover/col:opacity-100 focus-visible:opacity-100"
                    >
                      <Trash2 class="h-3 w-3" aria-hidden="true" />
                    </button>
                  {/if}

                  {#if canEdit}
                    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
                    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                    <div
                      role="separator"
                      aria-orientation="vertical"
                      tabindex="0"
                      aria-label={`Resize column ${colIdx + 1} width. Use Left and Right arrow keys.`}
                      aria-valuemin={MIN_COL_WIDTH}
                      aria-valuemax={MAX_COL_WIDTH}
                      aria-valuenow={tableProps.columnWidths[colIdx] ?? DEFAULT_COL_WIDTH}
                      data-active={resizingColIdx === colIdx ? 'true' : undefined}
                      onpointerdown={(e) => startColResize(colIdx, e)}
                      onpointermove={moveColResize}
                      onpointerup={(e) => endColResize(e)}
                      onpointercancel={(e) => endColResize(e, true)}
                      onlostpointercapture={(e) => endColResize(e)}
                      onkeydown={(e) => handleColResizeKeydown(colIdx, e)}
                      class="sn-table-col-resizer"
                    ></div>

                    <div
                      aria-hidden="true"
                      data-active={resizingRowIdx === 0 ? 'true' : undefined}
                      onpointerdown={(e) => startRowResize(0, e)}
                      onpointermove={moveRowResize}
                      onpointerup={(e) => endRowResize(e)}
                      onpointercancel={(e) => endRowResize(e, true)}
                      onlostpointercapture={(e) => endRowResize(e)}
                      class="sn-table-row-resizer"
                    ></div>
                  {/if}
                </th>
              {/each}
            </tr>
          </thead>
        {/if}

        <tbody>
          {#if !tableProps.hasHeaderRow}
            <tr class="sn-table-row group/row" style={rowHeightStyle(0)}>
              {#if canEdit}
                <td class="sn-table-gutter-cell">
                  <span class="visually-hidden">Row 1</span>
                  <button
                    type="button"
                    aria-label="Resize row 1 height. Use Up and Down arrow keys."
                    data-active={resizingRowIdx === 0 ? 'true' : undefined}
                    onpointerdown={(e) => startRowResize(0, e)}
                    onpointermove={moveRowResize}
                    onpointerup={(e) => endRowResize(e)}
                    onpointercancel={(e) => endRowResize(e, true)}
                    onlostpointercapture={(e) => endRowResize(e)}
                    onkeydown={(e) => handleRowResizeKeydown(0, e)}
                    class="sn-table-row-resizer"
                  ></button>
                </td>
              {/if}

              {#each model.headers as header, colIdx (colIdx)}
                <td class="sn-table-data-cell group/col">
                  <textarea
                    rows={1}
                    value={header}
                    readonly={!canEdit}
                    aria-label={`Row 1 column ${colIdx + 1}`}
                    data-sn-cell={`0:${colIdx}`}
                    placeholder="Empty"
                    use:autoResizeAction={header}
                    oninput={(e) => handleCellInput(0, colIdx, e)}
                    onfocus={() => handleCellFocus(0, colIdx)}
                    onblur={() => handleCellBlur(0, colIdx)}
                    onkeydown={(e) => handleCellKeydown(0, colIdx, e)}
                    class="sn-table-cell-input"
                  ></textarea>

                  {#if canRemoveCol}
                    <button
                      type="button"
                      disabled={isSaving}
                      onclick={() => handleRemoveColumn(colIdx)}
                      aria-label={`Delete column ${colIdx + 1}`}
                      title={`Delete column ${colIdx + 1}`}
                      class="sn-btn sn-btn-ghost sn-table-danger-btn absolute top-1 end-1.5 z-[3] !min-h-5 !min-w-5 !p-0.5 opacity-0 transition-opacity group-hover/col:opacity-100 focus-visible:opacity-100"
                    >
                      <Trash2 class="h-3 w-3" aria-hidden="true" />
                    </button>
                  {/if}

                  {#if canEdit}
                    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
                    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
                    <div
                      role="separator"
                      aria-orientation="vertical"
                      tabindex="0"
                      aria-label={`Resize column ${colIdx + 1} width. Use Left and Right arrow keys.`}
                      aria-valuemin={MIN_COL_WIDTH}
                      aria-valuemax={MAX_COL_WIDTH}
                      aria-valuenow={tableProps.columnWidths[colIdx] ?? DEFAULT_COL_WIDTH}
                      data-active={resizingColIdx === colIdx ? 'true' : undefined}
                      onpointerdown={(e) => startColResize(colIdx, e)}
                      onpointermove={moveColResize}
                      onpointerup={(e) => endColResize(e)}
                      onpointercancel={(e) => endColResize(e, true)}
                      onlostpointercapture={(e) => endColResize(e)}
                      onkeydown={(e) => handleColResizeKeydown(colIdx, e)}
                      class="sn-table-col-resizer"
                    ></div>

                    <div
                      aria-hidden="true"
                      data-active={resizingRowIdx === 0 ? 'true' : undefined}
                      onpointerdown={(e) => startRowResize(0, e)}
                      onpointermove={moveRowResize}
                      onpointerup={(e) => endRowResize(e)}
                      onpointercancel={(e) => endRowResize(e, true)}
                      onlostpointercapture={(e) => endRowResize(e)}
                      class="sn-table-row-resizer"
                    ></div>
                  {/if}
                </td>
              {/each}
            </tr>
          {/if}

          {#each model.rows as row, dataRowIdx (dataRowIdx)}
            {@const visualRowIdx = dataRowIdx + 1}
            <tr class="sn-table-row group/row" style={rowHeightStyle(visualRowIdx)}>
              {#if canEdit}
                <td class="sn-table-gutter-cell">
                  {#if canRemoveRow}
                    <button
                      type="button"
                      disabled={isSaving}
                      onclick={() => handleRemoveRow(dataRowIdx)}
                      aria-label={`Delete row ${visualRowIdx + 1}`}
                      title={`Delete row ${visualRowIdx + 1}`}
                      class="sn-btn sn-btn-ghost sn-table-danger-btn !min-h-6 !min-w-6 !p-0.5 opacity-0 transition-opacity group-hover/row:opacity-100 focus-visible:opacity-100"
                    >
                      <Trash2 class="h-3 w-3" aria-hidden="true" />
                    </button>
                  {/if}

                  <button
                    type="button"
                    aria-label={`Resize row ${visualRowIdx + 1} height. Use Up and Down arrow keys.`}
                    data-active={resizingRowIdx === visualRowIdx ? 'true' : undefined}
                    onpointerdown={(e) => startRowResize(visualRowIdx, e)}
                    onpointermove={moveRowResize}
                    onpointerup={(e) => endRowResize(e)}
                    onpointercancel={(e) => endRowResize(e, true)}
                    onlostpointercapture={(e) => endRowResize(e)}
                    onkeydown={(e) => handleRowResizeKeydown(visualRowIdx, e)}
                    class="sn-table-row-resizer"
                  ></button>
                </td>
              {/if}

              {#each row as cell, colIdx (colIdx)}
                <td class="sn-table-data-cell">
                  <textarea
                    rows={1}
                    value={cell}
                    readonly={!canEdit}
                    aria-label={`Row ${visualRowIdx + 1} column ${colIdx + 1}`}
                    data-sn-cell={`${visualRowIdx}:${colIdx}`}
                    placeholder=""
                    use:autoResizeAction={cell}
                    oninput={(e) => handleCellInput(visualRowIdx, colIdx, e)}
                    onfocus={() => handleCellFocus(visualRowIdx, colIdx)}
                    onblur={() => handleCellBlur(visualRowIdx, colIdx)}
                    onkeydown={(e) => handleCellKeydown(visualRowIdx, colIdx, e)}
                    class="sn-table-cell-input"
                  ></textarea>

                  {#if canEdit}
                    <div
                      aria-hidden="true"
                      data-active={resizingRowIdx === visualRowIdx ? 'true' : undefined}
                      onpointerdown={(e) => startRowResize(visualRowIdx, e)}
                      onpointermove={moveRowResize}
                      onpointerup={(e) => endRowResize(e)}
                      onpointercancel={(e) => endRowResize(e, true)}
                      onlostpointercapture={(e) => endRowResize(e)}
                      class="sn-table-row-resizer"
                    ></div>
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>

    {#if canEdit}
      <button
        type="button"
        disabled={!canAddCol || isSaving}
        onclick={handleAddColumn}
        aria-label={canAddCol
          ? 'Add column'
          : `Add column (maximum ${MAX_TABLE_COLUMNS} columns reached)`}
        title={canAddCol ? 'Add column' : `Maximum ${MAX_TABLE_COLUMNS} columns reached`}
        class="sn-btn sn-btn-ghost !min-h-full !min-w-7 !w-7 !px-0 !rounded-xl border border-transparent hover:border-[var(--sn-island-border)] opacity-60 hover:opacity-100 focus-visible:opacity-100"
      >
        <Plus class="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    {/if}
  </div>

  {#if canEdit}
    <div class="pe-8">
      <button
        type="button"
        disabled={!canAddRow || isSaving}
        onclick={handleAddRow}
        aria-label={canAddRow ? 'Add row' : `Add row (maximum ${MAX_TABLE_ROWS} rows reached)`}
        title={canAddRow ? 'Add row' : `Maximum ${MAX_TABLE_ROWS} rows reached`}
        class="sn-btn sn-btn-ghost !min-h-7 !w-full !justify-start !px-2.5 !rounded-xl !text-xs opacity-65 hover:opacity-100 focus-visible:opacity-100"
      >
        <Plus class="h-3.5 w-3.5" aria-hidden="true" />
        <span>{canAddRow ? 'New row' : `Maximum ${MAX_TABLE_ROWS} rows reached`}</span>
      </button>
    </div>
  {/if}
</div>
