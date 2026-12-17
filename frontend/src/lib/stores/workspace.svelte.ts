import {
  createBlock as createBlockApi,
  DEFAULT_USER_ID,
  fetchChildPages,
  fetchPageBlocks,
  fetchRootPages,
  updateBlock as updateBlockApi,
  updatePageTitle,
  type BlockCreationRequest,
  type BlockResponse,
  type BlockUpdateRequest,
  type PageResponse,
} from '../api/pages';

export interface TreeNodeState {
  children: PageResponse[];
  loaded: boolean;
  loading: boolean;
  expanded: boolean;
  error: string | null;
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

/**
 * Shared Svelte 5 workspace store managing Private Notes tree state,
 * active page selection, breadcrumbs, blocks, and page title updates.
 */
class WorkspaceStore {
  sidebarHoverOpen = $state(false);

  privateNotesOpen = $state(true);
  rootPages = $state<PageResponse[]>([]);
  rootPagesLoaded = $state(false);
  loadingRootPages = $state(false);
  rootPagesError = $state<string | null>(null);
  nodeStates = $state<Record<number, TreeNodeState>>({});

  selectedPage = $state<PageResponse | null>(null);
  breadcrumbs = $state<PageResponse[]>([]);
  savingTitle = $state(false);
  saveTitleError = $state<string | null>(null);

  blocks = $state<BlockResponse[]>([]);
  loadingBlocks = $state(false);
  blocksError = $state<string | null>(null);
  savingBlock = $state(false);
  blockActionError = $state<string | null>(null);

  childPages = $state<PageResponse[]>([]);
  childPagesLoaded = $state(false);
  loadingChildPages = $state(false);
  childPagesError = $state<string | null>(null);
  childPagesOpen = $state(false);

  private blocksAbortController: AbortController | null = null;
  private childrenAbortController: AbortController | null = null;

  setSidebarHoverOpen(open: boolean): void {
    this.sidebarHoverOpen = open;
    if (open && this.privateNotesOpen && !this.rootPagesLoaded) {
      void this.loadRootPages();
    }
  }

  toggleSidebarDrawer(): void {
    const next = !this.sidebarHoverOpen;
    this.setSidebarHoverOpen(next);
    if (next) {
      this.privateNotesOpen = true;
    }
  }

  togglePrivateNotes(): void {
    this.privateNotesOpen = !this.privateNotesOpen;
    if (this.privateNotesOpen && !this.rootPagesLoaded) {
      void this.loadRootPages();
    }
  }

  async loadRootPages(force = false): Promise<void> {
    if (this.loadingRootPages) return;
    if (this.rootPagesLoaded && !force) return;

    this.loadingRootPages = true;
    this.rootPagesError = null;
    try {
      this.rootPages = await fetchRootPages(DEFAULT_USER_ID);
      this.rootPagesLoaded = true;
    } catch (err) {
      this.rootPagesError = err instanceof Error ? err.message : 'Unable to load root pages';
    } finally {
      this.loadingRootPages = false;
    }
  }

  async toggleTreeNode(pageId: number): Promise<void> {
    const existing = this.nodeStates[pageId];
    const nextExpanded = !(existing?.expanded ?? false);

    this.nodeStates[pageId] = {
      children: existing?.children ?? [],
      loaded: existing?.loaded ?? false,
      loading: existing?.loading ?? false,
      expanded: nextExpanded,
      error: existing?.error ?? null,
    };

    if (!nextExpanded || existing?.loaded || existing?.loading) {
      return;
    }

    this.nodeStates[pageId] = { ...this.nodeStates[pageId], loading: true, error: null };
    try {
      const children = await fetchChildPages(pageId, DEFAULT_USER_ID);
      this.nodeStates[pageId] = {
        ...this.nodeStates[pageId],
        children,
        loaded: true,
        loading: false,
      };
    } catch (err) {
      this.nodeStates[pageId] = {
        ...this.nodeStates[pageId],
        loading: false,
        error: err instanceof Error ? err.message : 'Unable to load subpages',
      };
    }
  }

  private async loadBlocksForPage(pageId: number): Promise<void> {
    this.blocksAbortController?.abort();
    const controller = new AbortController();
    this.blocksAbortController = controller;

    this.loadingBlocks = true;
    this.blocksError = null;
    try {
      this.blocks = await fetchPageBlocks(pageId, DEFAULT_USER_ID, controller.signal);
    } catch (err) {
      if (isAbortError(err)) return;
      this.blocksError = err instanceof Error ? err.message : 'Unable to load page contents';
    } finally {
      if (this.blocksAbortController === controller) {
        this.loadingBlocks = false;
      }
    }
  }

  async loadChildPagesForPage(pageId: number, force = false): Promise<void> {
    if (this.childPagesLoaded && !force) return;

    this.childrenAbortController?.abort();
    const controller = new AbortController();
    this.childrenAbortController = controller;

    this.loadingChildPages = true;
    this.childPagesError = null;
    try {
      this.childPages = await fetchChildPages(pageId, DEFAULT_USER_ID, controller.signal);
      this.childPagesLoaded = true;
    } catch (err) {
      if (isAbortError(err)) return;
      this.childPagesError = err instanceof Error ? err.message : 'Unable to load nested pages';
    } finally {
      if (this.childrenAbortController === controller) {
        this.loadingChildPages = false;
      }
    }
  }

  private openPage(page: PageResponse, trail: PageResponse[]): void {
    this.selectedPage = page;
    this.breadcrumbs = trail;
    this.saveTitleError = null;
    this.blockActionError = null;
    this.blocks = [];
    this.childPages = [];
    this.childPagesLoaded = false;
    this.childPagesError = null;
    this.childPagesOpen = false;
    this.sidebarHoverOpen = false;

    void this.loadBlocksForPage(page.id);
  }

  selectPage(page: PageResponse): void {
    this.openPage(page, [page]);
  }

  selectChildPage(child: PageResponse): void {
    const existingIndex = this.breadcrumbs.findIndex((item) => item.id === child.id);
    const nextTrail =
      existingIndex >= 0 ? this.breadcrumbs.slice(0, existingIndex + 1) : [...this.breadcrumbs, child];
    this.openPage(child, nextTrail);
  }

  navigateBreadcrumb(target: PageResponse): void {
    if (this.selectedPage?.id === target.id) return;
    const index = this.breadcrumbs.findIndex((item) => item.id === target.id);
    const nextTrail = index >= 0 ? this.breadcrumbs.slice(0, index + 1) : [target];
    this.openPage(target, nextTrail);
  }

  toggleChildPages(): void {
    if (!this.selectedPage) return;
    this.childPagesOpen = !this.childPagesOpen;
    if (this.childPagesOpen && !this.childPagesLoaded) {
      void this.loadChildPagesForPage(this.selectedPage.id);
    }
  }

  refreshActivePage(): void {
    if (this.selectedPage) {
      void this.loadBlocksForPage(this.selectedPage.id);
    }
  }

  refreshActiveChildPages(): void {
    if (this.selectedPage) {
      void this.loadChildPagesForPage(this.selectedPage.id, true);
    }
  }

  closePage(): void {
    this.blocksAbortController?.abort();
    this.childrenAbortController?.abort();
    this.selectedPage = null;
    this.breadcrumbs = [];
    this.saveTitleError = null;
    this.blockActionError = null;
    this.blocks = [];
    this.childPages = [];
    this.childPagesLoaded = false;
    this.childPagesOpen = false;
  }

  private applyUpdatedPage(updated: PageResponse): void {
    const patchPage = (item: PageResponse): PageResponse =>
      item.id === updated.id ? updated : item;

    if (this.selectedPage?.id === updated.id) {
      this.selectedPage = updated;
    }
    this.breadcrumbs = this.breadcrumbs.map(patchPage);
    this.rootPages = this.rootPages.map(patchPage);
    this.childPages = this.childPages.map(patchPage);

    const nextNodeStates: Record<number, TreeNodeState> = {};
    for (const [key, node] of Object.entries(this.nodeStates)) {
      nextNodeStates[Number(key)] = {
        ...node,
        children: node.children.map(patchPage),
      };
    }
    this.nodeStates = nextNodeStates;
  }

  async updateTitle(newTitle: string): Promise<void> {
    if (!this.selectedPage || this.savingTitle) return;
    const targetPage = this.selectedPage;
    this.savingTitle = true;
    this.saveTitleError = null;
    try {
      const updated = await updatePageTitle(targetPage.id, newTitle, DEFAULT_USER_ID);
      this.applyUpdatedPage(updated);
    } catch (err) {
      this.saveTitleError = err instanceof Error ? err.message : 'Unable to update page title';
    } finally {
      this.savingTitle = false;
    }
  }

  async createBlock(payload: BlockCreationRequest): Promise<BlockResponse | null> {
    if (!this.selectedPage || this.savingBlock) return null;
    const targetPageId = this.selectedPage.id;
    this.savingBlock = true;
    this.blockActionError = null;
    try {
      const created = await createBlockApi(targetPageId, payload, DEFAULT_USER_ID);
      if (this.selectedPage?.id === targetPageId) {
        this.blocks = [...this.blocks, created].sort((a, b) => a.sortOrder - b.sortOrder);
      }
      return created;
    } catch (err) {
      this.blockActionError = err instanceof Error ? err.message : 'Unable to create block';
      return null;
    } finally {
      this.savingBlock = false;
    }
  }

  async updateBlock(blockId: number, payload: BlockUpdateRequest): Promise<BlockResponse | null> {
    if (!this.selectedPage || this.savingBlock) return null;
    const targetPageId = this.selectedPage.id;
    this.savingBlock = true;
    this.blockActionError = null;
    try {
      const updated = await updateBlockApi(targetPageId, blockId, payload, DEFAULT_USER_ID);
      if (this.selectedPage?.id === targetPageId) {
        this.blocks = this.blocks
          .map((item) => (item.id === updated.id ? updated : item))
          .sort((a, b) => a.sortOrder - b.sortOrder);
      }
      return updated;
    } catch (err) {
      this.blockActionError = err instanceof Error ? err.message : 'Unable to update block';
      return null;
    } finally {
      this.savingBlock = false;
    }
  }

  async reorderBlocks(orderedBlockIds: number[]): Promise<void> {
    if (!this.selectedPage || this.savingBlock) return;
    const targetPageId = this.selectedPage.id;
    const previousBlocks = this.blocks;
    const blockById = new Map(previousBlocks.map((b) => [b.id, b]));

    const reordered: BlockResponse[] = [];
    const changed: BlockResponse[] = [];

    orderedBlockIds.forEach((id, index) => {
      const existing = blockById.get(id);
      if (!existing) return;
      const updated = existing.sortOrder === index ? existing : { ...existing, sortOrder: index };
      reordered.push(updated);
      if (existing.sortOrder !== index) {
        changed.push(updated);
      }
    });

    if (changed.length === 0) return;

    this.blocks = reordered;
    this.savingBlock = true;
    this.blockActionError = null;
    try {
      await Promise.all(
        changed.map((block) =>
          updateBlockApi(targetPageId, block.id, { sortOrder: block.sortOrder }, DEFAULT_USER_ID),
        ),
      );
    } catch (err) {
      if (this.selectedPage?.id === targetPageId) {
        this.blocks = previousBlocks;
      }
      this.blockActionError = err instanceof Error ? err.message : 'Unable to reorder blocks';
    } finally {
      this.savingBlock = false;
    }
  }
}

export const workspaceStore = new WorkspaceStore();
