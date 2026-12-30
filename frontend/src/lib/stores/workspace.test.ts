import { describe, expect, it } from 'vitest';
import type {
  BlockCreationRequest,
  BlockResponse,
  BlockUpdateRequest,
  PageCreationRequest,
  PageResponse,
  PageSearchResult,
  PageUpdateRequest,
  TagResponse,
  TrashPageResponse,
  WorkspaceGateway,
} from '../api/pages';
import { createWorkspaceStore } from './workspace.svelte';

function createInMemoryGateway(): WorkspaceGateway {
  let nextPageId = 10;
  let nextBlockId = 100;
  let nextTagId = 1;

  const pages: PageResponse[] = [
    {
      id: 1,
      parentId: null,
      title: 'Root Note',
      sortOrder: 0,
      description: null,
      cover: null,
      createdAt: '2026-12-18T00:00:00Z',
      updatedAt: '2026-12-18T00:00:00Z',
    },
  ];
  const blocks = new Map<number, BlockResponse[]>();
  const tags: TagResponse[] = [];
  const pageTags = new Map<number, Set<number>>();
  const trash: TrashPageResponse[] = [];

  return {
    async fetchRootPages() {
      return pages.filter((p) => p.parentId === null);
    },
    async fetchChildPages(pageId: number) {
      return pages.filter((p) => p.parentId === pageId);
    },
    async fetchPageBlocks(pageId: number) {
      return [...(blocks.get(pageId) ?? [])];
    },
    async createPage(payload: PageCreationRequest) {
      const page: PageResponse = {
        id: nextPageId++,
        parentId: payload.parentId ?? null,
        title: payload.title,
        sortOrder: payload.sortOrder ?? 0,
        description: payload.description ?? null,
        cover: payload.cover ?? null,
        createdAt: '2026-12-18T00:00:00Z',
        updatedAt: '2026-12-18T00:00:00Z',
      };
      pages.push(page);
      return page;
    },
    async updatePage(pageId: number, payload: PageUpdateRequest) {
      const page = pages.find((p) => p.id === pageId)!;
      if (payload.title !== undefined && payload.title !== null) page.title = payload.title;
      if (payload.description !== undefined) page.description = payload.description;
      if (payload.cover !== undefined && payload.cover !== null) {
        const trimmedCover = payload.cover.trim();
        page.cover = trimmedCover === '' ? null : trimmedCover;
      }
      if (payload.sortOrder !== undefined && payload.sortOrder !== null) page.sortOrder = payload.sortOrder;
      if (payload.tagIds?.length) {
        const set = pageTags.get(pageId) ?? new Set<number>();
        payload.tagIds.forEach((id) => set.add(id));
        pageTags.set(pageId, set);
      }
      return { ...page };
    },
    async deletePage(pageId: number) {
      const idx = pages.findIndex((p) => p.id === pageId);
      if (idx >= 0) {
        const [removed] = pages.splice(idx, 1);
        trash.unshift({
          id: removed.id,
          parentId: removed.parentId,
          title: removed.title,
          deletedAt: '2026-12-21T08:00:00Z',
        });
      }
    },
    async createBlock(pageId: number, payload: BlockCreationRequest) {
      const block: BlockResponse = {
        id: nextBlockId++,
        parentBlockId: payload.parentId ?? null,
        type: payload.type,
        content: payload.content,
        properties: payload.properties ?? null,
        sortOrder: payload.sortOrder ?? 0,
        createdAt: '2026-12-18T00:00:00Z',
        updateAt: '2026-12-18T00:00:00Z',
      };
      blocks.set(pageId, [...(blocks.get(pageId) ?? []), block]);
      return block;
    },
    async updateBlock(pageId: number, blockId: number, payload: BlockUpdateRequest) {
      const list = blocks.get(pageId) ?? [];
      const target = list.find((b) => b.id === blockId)!;
      if (payload.type) target.type = payload.type;
      if (payload.content !== undefined && payload.content !== null) target.content = payload.content;
      if (payload.properties !== undefined) {
        target.properties =
          payload.properties && Object.keys(payload.properties).length > 0
            ? { ...payload.properties }
            : null;
      }
      if (payload.sortOrder !== undefined && payload.sortOrder !== null) target.sortOrder = payload.sortOrder;
      return { ...target };
    },
    async deleteBlock(pageId: number, blockId: number) {
      blocks.set(
        pageId,
        (blocks.get(pageId) ?? []).filter((b) => b.id !== blockId),
      );
    },
    async fetchUserTags() {
      return [...tags];
    },
    async createTag(name: string) {
      const tag: TagResponse = { id: nextTagId++, name };
      tags.push(tag);
      return tag;
    },
    async deleteUserTag(tagId: number) {
      const idx = tags.findIndex((t) => t.id === tagId);
      if (idx >= 0) tags.splice(idx, 1);
      pageTags.forEach((set) => set.delete(tagId));
    },
    async fetchPageTags(pageId: number) {
      const ids = pageTags.get(pageId) ?? new Set<number>();
      return tags.filter((t) => ids.has(t.id));
    },
    async detachTagFromPage(pageId: number, tagId: number) {
      pageTags.get(pageId)?.delete(tagId);
    },
    async searchPagesByTag(query: string) {
      const q = query.trim().toLowerCase();
      if (!q) return [];
      const matchingTagIds = new Set(
        tags.filter((t) => t.name.toLowerCase().includes(q)).map((t) => t.id),
      );
      return pages
        .filter((p) => {
          const ids = pageTags.get(p.id);
          return ids && [...ids].some((id) => matchingTagIds.has(id));
        })
        .map((p) => ({ pageId: p.id, title: p.title }));
    },
    async searchPagesByKeyword(query: string, limit = 10): Promise<PageSearchResult[]> {
      const q = query.trim().toLowerCase();
      if (!q) return [];
      const hits: PageSearchResult[] = [];
      for (const page of pages) {
        if (page.title.toLowerCase().includes(q)) {
          hits.push({
            pageId: page.id,
            title: page.title,
            blockId: null,
            matchType: 'PAGE',
            snippet: page.description ?? page.title,
            score: 2.0,
          });
          continue;
        }
        const matchedBlock = (blocks.get(page.id) ?? []).find((b) =>
          b.content.toLowerCase().includes(q),
        );
        if (matchedBlock) {
          hits.push({
            pageId: page.id,
            title: page.title,
            blockId: matchedBlock.id,
            matchType: 'BLOCK',
            snippet: matchedBlock.content,
            score: 1.0,
          });
        }
      }
      return hits.slice(0, limit);
    },
    async fetchTrashPages(page = 0, size = 20) {
      const start = page * size;
      const content = trash.slice(start, start + size);
      return {
        content,
        totalElements: trash.length,
        totalPages: Math.max(1, Math.ceil(trash.length / size)),
        number: page,
        size,
      };
    },
    async restoreTrashPage(pageId: number) {
      const idx = trash.findIndex((t) => t.id === pageId);
      if (idx >= 0) {
        const [item] = trash.splice(idx, 1);
        pages.push({
          id: item.id,
          parentId: item.parentId,
          title: item.title,
          sortOrder: pages.length,
          description: null,
          cover: null,
          createdAt: '2026-12-18T00:00:00Z',
          updatedAt: '2026-12-21T08:05:00Z',
        });
      }
    },
    async exportPageMarkdown(pageId: number) {
      const page = pages.find((p) => p.id === pageId);
      if (!page) throw new Error(`Page ${pageId} not found`);
      const body = `# ${page.title}\n\n`;
      return {
        fileName: `${page.title}.md`,
        blob: new Blob([body], { type: 'text/markdown; charset=utf-8' }),
      };
    },
  };
}

describe('WorkspaceStore (via InMemoryGateway)', () => {
  it('loads root pages, opens a page, creates blocks, searches, and attaches/detaches tags', async () => {
    const store = createWorkspaceStore(createInMemoryGateway());
    await store.loadRootPages();
    expect(store.rootPages).toHaveLength(1);

    store.selectPage(store.rootPages[0]);
    expect(store.selectedPage?.title).toBe('Root Note');

    const block = await store.createBlock({ type: 'TEXT', content: 'Hello', sortOrder: 0 });
    expect(block?.content).toBe('Hello');
    expect(store.blocks).toHaveLength(1);

    await store.createAndAttachTag('Architecture');
    expect(store.pageTags.map((t) => t.name)).toEqual(['Architecture']);

    const hits = await store.searchPagesByTag('arch');
    expect(hits).toEqual([{ pageId: 1, title: 'Root Note' }]);

    await store.detachTagFromPage(store.pageTags[0].id);
    expect(store.pageTags).toHaveLength(0);
  });

  it('saves title and description concurrently without dropping either', async () => {
    const store = createWorkspaceStore(createInMemoryGateway());
    await store.loadRootPages();
    store.selectPage(store.rootPages[0]);

    await Promise.all([store.updateTitle('Renamed'), store.updateDescription('Details')]);

    expect(store.selectedPage?.title).toBe('Renamed');
    expect(store.selectedPage?.description).toBe('Details');
  });

  it('rolls back already-created blocks when createBlocks fails mid-batch', async () => {
    const gateway = createInMemoryGateway();
    let calls = 0;
    const origCreate = gateway.createBlock;
    gateway.createBlock = async (pageId, payload) => {
      calls += 1;
      if (calls === 2) throw new Error('boom');
      return origCreate(pageId, payload);
    };

    const store = createWorkspaceStore(gateway);
    await store.loadRootPages();
    store.selectPage(store.rootPages[0]);

    const result = await store.createBlocks([
      { type: 'TEXT', content: 'one', sortOrder: 0 },
      { type: 'TEXT', content: 'two', sortOrder: 1 },
    ]);

    expect(result).toEqual([]);
    expect(store.blocks).toEqual([]);
    expect(store.blockActionError).toBe('boom');
    expect(await gateway.fetchPageBlocks(1)).toEqual([]);
  });

  it('loads trash pages, deletes a page into trash, and restores it back to root pages', async () => {
    const store = createWorkspaceStore(createInMemoryGateway());
    await store.loadRootPages();

    store.setTrashOpen(true);
    await Promise.resolve();
    await store.loadTrashPages(0, true);
    expect(store.trashPages).toEqual([]);

    await store.deletePage(1);
    await store.loadTrashPages(0, true);
    expect(store.rootPages).toEqual([]);
    expect(store.trashPages.map((p) => p.title)).toEqual(['Root Note']);
    expect(store.trashTotalElements).toBe(1);

    const restored = await store.restoreTrashPage(store.trashPages[0]);
    expect(restored).toBe(true);
    expect(store.trashPages).toEqual([]);
    expect(store.rootPages.map((p) => p.title)).toEqual(['Root Note']);
  });

  it('searches blocks by keyword and sets highlightedBlockId when opening a match', async () => {
    const store = createWorkspaceStore(createInMemoryGateway());
    await store.loadRootPages();
    store.selectPage(store.rootPages[0]);
    const block = await store.createBlock({
      type: 'TEXT',
      content: 'MariaDB fulltext search makes notes instant',
      sortOrder: 0,
    });

    store.closePage();
    const hits = await store.searchPagesByKeyword('fulltext');
    expect(hits).toHaveLength(1);
    expect(hits[0].blockId).toBe(block?.id);

    store.openSearchResult(hits[0]);
    expect(store.selectedPage?.id).toBe(1);
    expect(store.highlightedBlockId).toBe(block?.id);

    store.clearHighlightedBlock();
    expect(store.highlightedBlockId).toBeNull();
  });

  it('exports a page and resets exportingPageId afterwards', async () => {
    const store = createWorkspaceStore(createInMemoryGateway());
    await store.loadRootPages();

    const ok = await store.exportPage(1);
    expect(ok).toBe(true);
    expect(store.exportingPageId).toBeNull();
    expect(store.pageActionError).toBeNull();

    const missing = await store.exportPage(999);
    expect(missing).toBe(false);
    expect(store.exportingPageId).toBeNull();
    expect(store.pageActionError).toContain('999');
  });

  it('updates cover with preset key and clears cover by sending empty string', async () => {
    const gateway = createInMemoryGateway();
    const sentPayloads: PageUpdateRequest[] = [];
    const origUpdate = gateway.updatePage;
    gateway.updatePage = async (pageId, payload, userId) => {
      sentPayloads.push(payload);
      return origUpdate(pageId, payload, userId);
    };

    const store = createWorkspaceStore(gateway);
    await store.loadRootPages();
    store.selectPage(store.rootPages[0]);
    expect(store.selectedPage?.cover).toBeNull();

    const setOk = await store.updateCover('preset:ocean');
    expect(setOk).toBe(true);
    expect(store.selectedPage?.cover).toBe('preset:ocean');
    expect(store.rootPages[0].cover).toBe('preset:ocean');
    expect(store.savingCover).toBe(false);
    expect(store.saveCoverError).toBeNull();
    expect(sentPayloads[0]).toEqual({ cover: 'preset:ocean' });

    const clearOk = await store.updateCover(null);
    expect(clearOk).toBe(true);
    expect(store.selectedPage?.cover).toBeNull();
    expect(store.rootPages[0].cover).toBeNull();
    expect(sentPayloads[1]).toEqual({ cover: '' });
  });

  it('captures saveCoverError and returns false when updateCover fails', async () => {
    const gateway = createInMemoryGateway();
    gateway.updatePage = async () => {
      throw new Error('Invalid cover URL');
    };

    const store = createWorkspaceStore(gateway);
    await store.loadRootPages();
    store.selectPage(store.rootPages[0]);

    const ok = await store.updateCover('https://example.com/bad.png');
    expect(ok).toBe(false);
    expect(store.savingCover).toBe(false);
    expect(store.saveCoverError).toBe('Invalid cover URL');
    expect(store.selectedPage?.cover).toBeNull();
  });

  it('sanitizes block properties on create/update and preserves {} to clear stale JSON on type switch', async () => {
    const gateway = createInMemoryGateway();
    const sentCreates: BlockCreationRequest[] = [];
    const sentUpdates: BlockUpdateRequest[] = [];
    const origCreate = gateway.createBlock;
    const origUpdate = gateway.updateBlock;
    gateway.createBlock = async (pageId, payload, userId) => {
      sentCreates.push(payload);
      return origCreate(pageId, payload, userId);
    };
    gateway.updateBlock = async (pageId, blockId, payload, userId) => {
      sentUpdates.push(payload);
      return origUpdate(pageId, blockId, payload, userId);
    };

    const store = createWorkspaceStore(gateway);
    await store.loadRootPages();
    store.selectPage(store.rootPages[0]);

    const createdTodo = await store.createBlock({
      type: 'TODO',
      content: 'Ship validation',
      properties: { checked: true, language: 'java', unknown: 1 },
      sortOrder: 0,
    });
    expect(sentCreates[0].properties).toEqual({ checked: true });

    await store.createBlock({
      type: 'TEXT',
      content: 'Plain note',
      properties: { alt: 'stale' },
      sortOrder: 1,
    });
    expect(sentCreates[1].properties).toBeNull();

    await store.updateBlock(createdTodo!.id, {
      type: 'TEXT',
      content: 'Ship validation',
      properties: { checked: true },
    });
    expect(sentUpdates[0].properties).toEqual({});
    expect(store.blocks.find((b) => b.id === createdTodo!.id)?.properties).toBeNull();

    await store.updateBlock(createdTodo!.id, { sortOrder: 2 });
    expect('properties' in sentUpdates[1]).toBe(false);
  });

  it('returns null, records server detail in blockActionError, and leaves blocks unchanged when updateBlock fails with InvalidPropertyValueException', async () => {
    const gateway = createInMemoryGateway();
    const store = createWorkspaceStore(gateway);
    await store.loadRootPages();
    store.selectPage(store.rootPages[0]);

    const originalContent = '| A |\n| --- |\n| 1 |';
    const originalProps = { columnWidths: [180], hasHeaderRow: true };
    const created = await store.createBlock({
      type: 'TABLE',
      content: originalContent,
      properties: originalProps,
      sortOrder: 0,
    });
    expect(created).not.toBeNull();

    const detailMessage = 'columnWidths must contain at most 20 items';
    gateway.updateBlock = async () => {
      throw new Error(detailMessage);
    };

    const updated = await store.updateBlock(created!.id, {
      type: 'TABLE',
      content: '| A | B |\n| --- | --- |\n| 1 |  |',
      properties: { columnWidths: Array<number>(21).fill(180), hasHeaderRow: true },
    });

    expect(updated).toBeNull();
    expect(store.savingBlock).toBe(false);
    expect(store.blockActionError).toBe(detailMessage);
    expect(store.blocks).toHaveLength(1);
    expect(store.blocks[0].content).toBe(originalContent);
    expect(store.blocks[0].properties).toEqual(originalProps);
  });
});
