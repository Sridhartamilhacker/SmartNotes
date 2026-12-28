import {
  DEFAULT_USER_ID,
  httpWorkspaceGateway,
  type BlockCreationRequest,
  type BlockResponse,
  type BlockUpdateRequest,
  type PageResponse,
  type PageSearchResult,
  type SearchResponse,
  type TagResponse,
  type TrashPageResponse,
  type WorkspaceGateway,
} from '../api/pages';
import { sanitizeBlockPropertiesForType } from '../utils/inlineFormat';

export type SearchMode = 'fulltext' | 'tags';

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
  private readonly gateway: WorkspaceGateway;

  constructor(gateway: WorkspaceGateway = httpWorkspaceGateway) {
    this.gateway = gateway;
  }

  sidebarHoverOpen = $state(false);
  openPageMenuId = $state<number | null>(null);
  quickSearchOpen = $state(false);
  quickSearchMode = $state<SearchMode>('fulltext');
  highlightedBlockId = $state<number | null>(null);
  trashOpen = $state(false);

  trashPages = $state<TrashPageResponse[]>([]);
  trashPage = $state(0);
  trashTotalPages = $state(0);
  trashTotalElements = $state(0);
  trashLoaded = $state(false);
  loadingTrash = $state(false);
  restoringPageId = $state<number | null>(null);
  trashError = $state<string | null>(null);

  privateNotesOpen = $state(true);
  rootPages = $state<PageResponse[]>([]);
  rootPagesLoaded = $state(false);
  loadingRootPages = $state(false);
  rootPagesError = $state<string | null>(null);
  nodeStates = $state<Record<number, TreeNodeState>>({});

  selectedPage = $state<PageResponse | null>(null);
  breadcrumbs = $state<PageResponse[]>([]);
  creatingPage = $state(false);
  deletingPageId = $state<number | null>(null);
  exportingPageId = $state<number | null>(null);
  pageActionError = $state<string | null>(null);
  savingTitle = $state(false);
  savingDescription = $state(false);
  savingCover = $state(false);
  saveTitleError = $state<string | null>(null);
  saveCoverError = $state<string | null>(null);

  blocks = $state<BlockResponse[]>([]);
  loadingBlocks = $state(false);
  blocksError = $state<string | null>(null);
  savingBlock = $state(false);
  deletingBlockId = $state<number | null>(null);
  blockActionError = $state<string | null>(null);

  childPages = $state<PageResponse[]>([]);
  childPagesLoaded = $state(false);
  loadingChildPages = $state(false);
  childPagesError = $state<string | null>(null);
  childPagesOpen = $state(false);

  userTags = $state<TagResponse[]>([]);
  userTagsLoaded = $state(false);
  loadingUserTags = $state(false);
  pageTags = $state<TagResponse[]>([]);
  loadingPageTags = $state(false);
  pageTagsError = $state<string | null>(null);
  savingTag = $state(false);
  tagActionError = $state<string | null>(null);

  private blocksAbortController: AbortController | null = null;
  private childrenAbortController: AbortController | null = null;
  private tagsAbortController: AbortController | null = null;
  private trashAbortController: AbortController | null = null;

  setQuickSearchMode(mode: SearchMode): void {
    this.quickSearchMode = mode;
  }

  setQuickSearchOpen(open: boolean, mode?: SearchMode): void {
    if (open && mode) {
      this.quickSearchMode = mode;
    }
    this.quickSearchOpen = open;
    if (open) {
      this.trashOpen = false;
    }
  }

  clearHighlightedBlock(): void {
    this.highlightedBlockId = null;
  }

  setTrashOpen(open: boolean): void {
    this.trashOpen = open;
    if (open && !this.trashLoaded) {
      void this.loadTrashPages(0);
    }
  }

  async loadTrashPages(page = this.trashPage, force = false): Promise<void> {
    if (this.loadingTrash && !force) return;

    this.trashAbortController?.abort();
    const controller = new AbortController();
    this.trashAbortController = controller;

    this.loadingTrash = true;
    this.trashError = null;
    try {
      const result = await this.gateway.fetchTrashPages(page, 20, DEFAULT_USER_ID, controller.signal);
      this.trashPages = result.content;
      this.trashPage = result.number;
      this.trashTotalPages = result.totalPages;
      this.trashTotalElements = result.totalElements;
      this.trashLoaded = true;
    } catch (err) {
      if (isAbortError(err)) return;
      this.trashError = err instanceof Error ? err.message : 'Unable to load trash';
    } finally {
      if (this.trashAbortController === controller) {
        this.loadingTrash = false;
      }
    }
  }

  async restoreTrashPage(item: TrashPageResponse): Promise<boolean> {
    if (this.restoringPageId !== null) return false;

    this.restoringPageId = item.id;
    this.trashError = null;
    try {
      await this.gateway.restoreTrashPage(item.id, DEFAULT_USER_ID);

      const nextPage =
        this.trashPages.length <= 1 && this.trashPage > 0 ? this.trashPage - 1 : this.trashPage;
      await this.loadTrashPages(nextPage, true);

      if (item.parentId === null) {
        await this.loadRootPages(true);
      } else {
        const parentNode = this.nodeStates[item.parentId];
        if (parentNode?.loaded) {
          const children = await this.gateway.fetchChildPages(item.parentId, DEFAULT_USER_ID);
          this.nodeStates = {
            ...this.nodeStates,
            [item.parentId]: {
              ...parentNode,
              children,
              loaded: true,
              loading: false,
              error: null,
            },
          };
        }
        if (this.selectedPage?.id === item.parentId && this.childPagesLoaded) {
          await this.loadChildPagesForPage(item.parentId, true);
        }
      }
      return true;
    } catch (err) {
      this.trashError = err instanceof Error ? err.message : 'Unable to restore page';
      return false;
    } finally {
      this.restoringPageId = null;
    }
  }

  async searchPagesByTag(query: string, signal?: AbortSignal): Promise<SearchResponse[]> {
    return this.gateway.searchPagesByTag(query, DEFAULT_USER_ID, signal);
  }

  async searchPagesByKeyword(
    query: string,
    limit = 10,
    signal?: AbortSignal,
  ): Promise<PageSearchResult[]> {
    return this.gateway.searchPagesByKeyword(query, limit, DEFAULT_USER_ID, signal);
  }

  setOpenPageMenuId(pageId: number | null): void {
    this.openPageMenuId = pageId;
  }

  setSidebarHoverOpen(open: boolean): void {
    this.sidebarHoverOpen = open;
    if (!open) {
      this.openPageMenuId = null;
    }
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
      this.rootPages = await this.gateway.fetchRootPages(DEFAULT_USER_ID);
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
      const children = await this.gateway.fetchChildPages(pageId, DEFAULT_USER_ID);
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
      this.blocks = await this.gateway.fetchPageBlocks(pageId, DEFAULT_USER_ID, controller.signal);
    } catch (err) {
      if (isAbortError(err)) return;
      this.blocksError = err instanceof Error ? err.message : 'Unable to load page contents';
    } finally {
      if (this.blocksAbortController === controller) {
        this.loadingBlocks = false;
      }
    }
  }

  private async loadTagsForPage(pageId: number): Promise<void> {
    this.tagsAbortController?.abort();
    const controller = new AbortController();
    this.tagsAbortController = controller;

    this.loadingPageTags = true;
    this.pageTagsError = null;
    try {
      this.pageTags = await this.gateway.fetchPageTags(pageId, DEFAULT_USER_ID, controller.signal);
    } catch (err) {
      if (isAbortError(err)) return;
      this.pageTagsError = err instanceof Error ? err.message : 'Unable to load page tags';
    } finally {
      if (this.tagsAbortController === controller) {
        this.loadingPageTags = false;
      }
    }
  }

  async loadUserTags(force = false): Promise<void> {
    if (this.loadingUserTags) return;
    if (this.userTagsLoaded && !force) return;

    this.loadingUserTags = true;
    try {
      this.userTags = await this.gateway.fetchUserTags(DEFAULT_USER_ID);
      this.userTagsLoaded = true;
    } catch (err) {
      this.tagActionError = err instanceof Error ? err.message : 'Unable to load tags';
    } finally {
      this.loadingUserTags = false;
    }
  }

  async attachTagToPage(tag: TagResponse): Promise<void> {
    if (!this.selectedPage || this.savingTag) return;
    if (this.pageTags.some((t) => t.id === tag.id)) return;

    const targetPageId = this.selectedPage.id;
    this.savingTag = true;
    this.tagActionError = null;
    try {
      const updated = await this.gateway.updatePage(targetPageId, { tagIds: [tag.id] }, DEFAULT_USER_ID);
      this.applyUpdatedPage(updated);
      if (this.selectedPage?.id === targetPageId && !this.pageTags.some((t) => t.id === tag.id)) {
        this.pageTags = [...this.pageTags, tag].sort((a, b) => a.name.localeCompare(b.name));
      }
    } catch (err) {
      this.tagActionError = err instanceof Error ? err.message : 'Unable to attach tag';
    } finally {
      this.savingTag = false;
    }
  }

  async createAndAttachTag(rawName: string): Promise<void> {
    if (!this.selectedPage || this.savingTag) return;
    const name = rawName.trim();
    if (!name) return;

    const existing = this.userTags.find((t) => t.name.toLowerCase() === name.toLowerCase());
    if (existing) {
      await this.attachTagToPage(existing);
      return;
    }

    const targetPageId = this.selectedPage.id;
    this.savingTag = true;
    this.tagActionError = null;
    try {
      const created = await this.gateway.createTag(name, DEFAULT_USER_ID);
      this.userTags = [...this.userTags, created].sort((a, b) => a.name.localeCompare(b.name));
      this.userTagsLoaded = true;

      const updated = await this.gateway.updatePage(targetPageId, { tagIds: [created.id] }, DEFAULT_USER_ID);
      this.applyUpdatedPage(updated);
      if (this.selectedPage?.id === targetPageId && !this.pageTags.some((t) => t.id === created.id)) {
        this.pageTags = [...this.pageTags, created].sort((a, b) => a.name.localeCompare(b.name));
      }
    } catch (err) {
      this.tagActionError = err instanceof Error ? err.message : 'Unable to create tag';
    } finally {
      this.savingTag = false;
    }
  }

  async detachTagFromPage(tagId: number): Promise<void> {
    if (!this.selectedPage || this.savingTag) return;
    const targetPageId = this.selectedPage.id;
    this.savingTag = true;
    this.tagActionError = null;
    try {
      await this.gateway.detachTagFromPage(targetPageId, tagId, DEFAULT_USER_ID);
      if (this.selectedPage?.id === targetPageId) {
        this.pageTags = this.pageTags.filter((t) => t.id !== tagId);
      }
    } catch (err) {
      this.tagActionError = err instanceof Error ? err.message : 'Unable to remove tag';
    } finally {
      this.savingTag = false;
    }
  }

  async deleteUserTag(tagId: number): Promise<void> {
    if (this.savingTag) return;
    this.savingTag = true;
    this.tagActionError = null;
    try {
      await this.gateway.deleteUserTag(tagId, DEFAULT_USER_ID);
      this.userTags = this.userTags.filter((t) => t.id !== tagId);
      this.pageTags = this.pageTags.filter((t) => t.id !== tagId);
    } catch (err) {
      this.tagActionError = err instanceof Error ? err.message : 'Unable to delete tag';
    } finally {
      this.savingTag = false;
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
      this.childPages = await this.gateway.fetchChildPages(pageId, DEFAULT_USER_ID, controller.signal);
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
    this.saveCoverError = null;
    this.blockActionError = null;
    this.blocks = [];
    this.pageTags = [];
    this.pageTagsError = null;
    this.tagActionError = null;
    this.childPages = [];
    this.childPagesLoaded = false;
    this.childPagesError = null;
    this.childPagesOpen = false;
    this.sidebarHoverOpen = false;
    this.highlightedBlockId = null;

    void this.loadBlocksForPage(page.id);
    void this.loadTagsForPage(page.id);
  }

  selectPage(page: PageResponse): void {
    const trail =
      page.parentId !== null ? [...this.buildTrailForParent(page.parentId), page] : [page];
    this.openPage(page, trail);
  }

  openPageById(pageId: number, title: string): void {
    const existing = this.findPageById(pageId);
    this.selectPage(
      existing ?? {
        id: pageId,
        parentId: null,
        title,
        sortOrder: 0,
        description: null,
        cover: null,
        createdAt: '',
        updatedAt: '',
      },
    );
  }

  openSearchResult(result: PageSearchResult): void {
    if (this.selectedPage?.id === result.pageId) {
      this.sidebarHoverOpen = false;
      this.highlightedBlockId = result.blockId ?? null;
      return;
    }
    this.openPageById(result.pageId, result.title);
    this.highlightedBlockId = result.blockId ?? null;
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
      void this.loadTagsForPage(this.selectedPage.id);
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
    this.tagsAbortController?.abort();
    this.selectedPage = null;
    this.breadcrumbs = [];
    this.saveTitleError = null;
    this.saveCoverError = null;
    this.blockActionError = null;
    this.blocks = [];
    this.pageTags = [];
    this.pageTagsError = null;
    this.tagActionError = null;
    this.childPages = [];
    this.childPagesLoaded = false;
    this.childPagesOpen = false;
    this.highlightedBlockId = null;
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
      const updated = await this.gateway.updatePage(targetPage.id, { title: newTitle }, DEFAULT_USER_ID);
      this.applyUpdatedPage(updated);
    } catch (err) {
      this.saveTitleError = err instanceof Error ? err.message : 'Unable to update page title';
    } finally {
      this.savingTitle = false;
    }
  }

  async updateDescription(newDescription: string): Promise<void> {
    if (!this.selectedPage || this.savingDescription) return;
    const targetPage = this.selectedPage;
    this.savingDescription = true;
    this.saveTitleError = null;
    try {
      const updated = await this.gateway.updatePage(targetPage.id, { description: newDescription }, DEFAULT_USER_ID);
      this.applyUpdatedPage(updated);
    } catch (err) {
      this.saveTitleError = err instanceof Error ? err.message : 'Unable to update page description';
    } finally {
      this.savingDescription = false;
    }
  }

  async updateCover(cover: string | null): Promise<boolean> {
    if (!this.selectedPage || this.savingCover) return false;
    const targetPage = this.selectedPage;
    this.savingCover = true;
    this.saveCoverError = null;
    try {
      const payloadCover = cover === null ? '' : cover;
      const updated = await this.gateway.updatePage(
        targetPage.id,
        { cover: payloadCover },
        DEFAULT_USER_ID,
      );
      this.applyUpdatedPage(updated);
      return true;
    } catch (err) {
      if (this.selectedPage?.id === targetPage.id) {
        this.saveCoverError = err instanceof Error ? err.message : 'Unable to update page cover';
      }
      return false;
    } finally {
      this.savingCover = false;
    }
  }

  private findPageById(pageId: number): PageResponse | null {
    const rootMatch = this.rootPages.find((p) => p.id === pageId);
    if (rootMatch) return rootMatch;
    if (this.selectedPage?.id === pageId) return this.selectedPage;
    const crumbMatch = this.breadcrumbs.find((p) => p.id === pageId);
    if (crumbMatch) return crumbMatch;
    for (const node of Object.values(this.nodeStates)) {
      const match = node.children.find((p) => p.id === pageId);
      if (match) return match;
    }
    return null;
  }

  private buildTrailForParent(parentId: number): PageResponse[] {
    const existingIndex = this.breadcrumbs.findIndex((p) => p.id === parentId);
    if (existingIndex >= 0) {
      return this.breadcrumbs.slice(0, existingIndex + 1);
    }
    const chain: PageResponse[] = [];
    let current = this.findPageById(parentId);
    const seen = new Set<number>();
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      chain.unshift(current);
      current = current.parentId !== null ? this.findPageById(current.parentId) : null;
    }
    return chain;
  }

  async createPage(parentId: number | null = null): Promise<PageResponse | null> {
    if (this.creatingPage) return null;
    this.creatingPage = true;
    this.pageActionError = null;
    try {
      const sortOrder =
        parentId === null
          ? this.rootPages.length
          : (this.nodeStates[parentId]?.children.length ?? 0);

      const created = await this.gateway.createPage(
        { parentId, title: 'Untitled', sortOrder },
        DEFAULT_USER_ID,
      );

      if (parentId === null) {
        this.privateNotesOpen = true;
        this.rootPages = [...this.rootPages, created].sort((a, b) => a.sortOrder - b.sortOrder);
        this.rootPagesLoaded = true;
        this.openPage(created, [created]);
      } else {
        const existingNode = this.nodeStates[parentId];
        const nextChildren = [...(existingNode?.children ?? []), created].sort(
          (a, b) => a.sortOrder - b.sortOrder,
        );
        this.nodeStates = {
          ...this.nodeStates,
          [parentId]: {
            children: nextChildren,
            loaded: true,
            loading: false,
            expanded: true,
            error: null,
          },
        };
        if (this.selectedPage?.id === parentId) {
          this.childPages = nextChildren;
          this.childPagesLoaded = true;
        }
        const trail = [...this.buildTrailForParent(parentId), created];
        this.openPage(created, trail);
      }

      return created;
    } catch (err) {
      this.pageActionError = err instanceof Error ? err.message : 'Unable to create page';
      return null;
    } finally {
      this.creatingPage = false;
    }
  }

  private collectDescendantPageIds(rootPageId: number): Set<number> {
    const ids = new Set<number>([rootPageId]);
    const queue = [rootPageId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      const node = this.nodeStates[current];
      if (!node) continue;
      for (const child of node.children) {
        if (!ids.has(child.id)) {
          ids.add(child.id);
          queue.push(child.id);
        }
      }
    }
    return ids;
  }

  async deletePage(pageId: number): Promise<void> {
    if (this.deletingPageId !== null) return;
    this.deletingPageId = pageId;
    this.pageActionError = null;
    try {
      await this.gateway.deletePage(pageId, DEFAULT_USER_ID);
      const removedIds = this.collectDescendantPageIds(pageId);

      this.rootPages = this.rootPages.filter((p) => !removedIds.has(p.id));
      this.childPages = this.childPages.filter((p) => !removedIds.has(p.id));

      const nextNodeStates: Record<number, TreeNodeState> = {};
      for (const [key, node] of Object.entries(this.nodeStates)) {
        const numericKey = Number(key);
        if (removedIds.has(numericKey)) continue;
        nextNodeStates[numericKey] = {
          ...node,
          children: node.children.filter((c) => !removedIds.has(c.id)),
        };
      }
      this.nodeStates = nextNodeStates;

      if (
        (this.selectedPage && removedIds.has(this.selectedPage.id)) ||
        this.breadcrumbs.some((b) => removedIds.has(b.id))
      ) {
        this.closePage();
      }

      this.trashLoaded = false;
      if (this.trashOpen) {
        void this.loadTrashPages(0, true);
      }
    } catch (err) {
      this.pageActionError = err instanceof Error ? err.message : 'Unable to delete page';
    } finally {
      this.deletingPageId = null;
    }
  }

  async exportPage(pageId: number): Promise<boolean> {
    if (this.exportingPageId !== null) return false;
    this.exportingPageId = pageId;
    this.pageActionError = null;
    try {
      const exported = await this.gateway.exportPageMarkdown(pageId, DEFAULT_USER_ID);
      if (typeof document !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const objectUrl = URL.createObjectURL(exported.blob);
        try {
          const link = document.createElement('a');
          link.href = objectUrl;
          link.download = exported.fileName;
          link.rel = 'noopener';
          document.body.appendChild(link);
          link.click();
          link.remove();
        } finally {
          setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        }
      }
      return true;
    } catch (err) {
      this.pageActionError = err instanceof Error ? err.message : 'Unable to export page';
      return false;
    } finally {
      this.exportingPageId = null;
    }
  }

  private sanitizeCreatePayload(payload: BlockCreationRequest): BlockCreationRequest {
    if (payload.properties == null) return payload;
    const sanitized = sanitizeBlockPropertiesForType(payload.type, payload.properties);
    return {
      ...payload,
      properties: Object.keys(sanitized).length > 0 ? sanitized : null,
    };
  }

  private sanitizeUpdatePayload(blockId: number, payload: BlockUpdateRequest): BlockUpdateRequest {
    if (payload.properties == null) return payload;
    const targetType = payload.type ?? this.blocks.find((b) => b.id === blockId)?.type;
    if (!targetType) return payload;
    return {
      ...payload,
      properties: sanitizeBlockPropertiesForType(targetType, payload.properties),
    };
  }

  async createBlock(payload: BlockCreationRequest): Promise<BlockResponse | null> {
    if (!this.selectedPage || this.savingBlock) return null;
    const targetPageId = this.selectedPage.id;
    this.savingBlock = true;
    this.blockActionError = null;
    try {
      const created = await this.gateway.createBlock(
        targetPageId,
        this.sanitizeCreatePayload(payload),
        DEFAULT_USER_ID,
      );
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

  async createBlocks(payloads: BlockCreationRequest[]): Promise<BlockResponse[]> {
    if (!this.selectedPage || this.savingBlock || payloads.length === 0) return [];
    const targetPageId = this.selectedPage.id;
    this.savingBlock = true;
    this.blockActionError = null;
    const createdList: BlockResponse[] = [];
    try {
      for (const payload of payloads) {
        const created = await this.gateway.createBlock(
          targetPageId,
          this.sanitizeCreatePayload(payload),
          DEFAULT_USER_ID,
        );
        createdList.push(created);
      }
      if (this.selectedPage?.id === targetPageId && createdList.length > 0) {
        this.blocks = [...this.blocks, ...createdList].sort((a, b) => a.sortOrder - b.sortOrder);
      }
      return createdList;
    } catch (err) {
      if (createdList.length > 0) {
        await Promise.allSettled(
          createdList.map((block) =>
            this.gateway.deleteBlock(targetPageId, block.id, DEFAULT_USER_ID),
          ),
        );
      }
      this.blockActionError = err instanceof Error ? err.message : 'Unable to create blocks';
      return [];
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
      const updated = await this.gateway.updateBlock(
        targetPageId,
        blockId,
        this.sanitizeUpdatePayload(blockId, payload),
        DEFAULT_USER_ID,
      );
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
          this.gateway.updateBlock(targetPageId, block.id, { sortOrder: block.sortOrder }, DEFAULT_USER_ID),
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

  async deleteBlock(blockId: number): Promise<void> {
    if (!this.selectedPage || this.deletingBlockId !== null || this.savingBlock) return;
    const targetPageId = this.selectedPage.id;
    this.deletingBlockId = blockId;
    this.blockActionError = null;
    try {
      await this.gateway.deleteBlock(targetPageId, blockId, DEFAULT_USER_ID);
      if (this.selectedPage?.id === targetPageId) {
        const removedIds = new Set<number>([blockId]);
        let added = true;
        while (added) {
          added = false;
          for (const block of this.blocks) {
            if (
              block.parentBlockId !== null &&
              removedIds.has(block.parentBlockId) &&
              !removedIds.has(block.id)
            ) {
              removedIds.add(block.id);
              added = true;
            }
          }
        }
        this.blocks = this.blocks.filter((b) => !removedIds.has(b.id));
      }
    } catch (err) {
      this.blockActionError = err instanceof Error ? err.message : 'Unable to delete block';
    } finally {
      this.deletingBlockId = null;
    }
  }
}

export function createWorkspaceStore(gateway: WorkspaceGateway = httpWorkspaceGateway): WorkspaceStore {
  return new WorkspaceStore(gateway);
}

export const workspaceStore = new WorkspaceStore();
