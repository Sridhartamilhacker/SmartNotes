import { describe, expect, it } from 'vitest';
import type {
  BlockCreationRequest,
  BlockResponse,
  BlockUpdateRequest,
  PageCreationRequest,
  PageResponse,
  PageUpdateRequest,
  TagResponse,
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
      parent_id: null,
      title: 'Root Note',
      sortOrder: 0,
      description: null,
      createdAt: '2026-12-18T00:00:00Z',
      updatedAt: '2026-12-18T00:00:00Z',
    },
  ];
  const blocks = new Map<number, BlockResponse[]>();
  const tags: TagResponse[] = [];
  const pageTags = new Map<number, Set<number>>();

  return {
    async fetchRootPages() {
      return pages.filter((p) => p.parent_id === null);
    },
    async fetchChildPages(pageId: number) {
      return pages.filter((p) => p.parent_id === pageId);
    },
    async fetchPageBlocks(pageId: number) {
      return [...(blocks.get(pageId) ?? [])];
    },
    async createPage(payload: PageCreationRequest) {
      const page: PageResponse = {
        id: nextPageId++,
        parent_id: payload.parentId ?? null,
        title: payload.title,
        sortOrder: payload.sortOrder ?? 0,
        description: payload.description ?? null,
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
      if (idx >= 0) pages.splice(idx, 1);
    },
    async createBlock(pageId: number, payload: BlockCreationRequest) {
      const block: BlockResponse = {
        id: nextBlockId++,
        parentBlockId: payload.parentId ?? null,
        type: payload.type,
        content: payload.content,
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
  };
}

describe('WorkspaceStore (via InMemoryGateway)', () => {
  it('loads root pages, opens a page, creates blocks, and attaches/detaches tags', async () => {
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

    await store.detachTagFromPage(store.pageTags[0].id);
    expect(store.pageTags).toHaveLength(0);
  });
});
