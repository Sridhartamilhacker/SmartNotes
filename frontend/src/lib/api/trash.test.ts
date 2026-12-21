import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchTrashPages, restoreTrashPage } from './pages';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchTrashPages', () => {
  it('calls /api/{userId}/trash and returns paginated deleted pages', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        content: [
          {
            id: 12,
            parentId: null,
            title: 'Archived Note',
            deletedAt: '2026-12-21T08:00:00Z',
          },
        ],
        totalElements: 1,
        totalPages: 1,
        number: 0,
        size: 20,
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchTrashPages(0, 20, 1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/1/trash?page=0&size=20',
      expect.objectContaining({ headers: expect.any(Object) }),
    );
    expect(result).toEqual({
      content: [
        {
          id: 12,
          parentId: null,
          title: 'Archived Note',
          deletedAt: '2026-12-21T08:00:00Z',
        },
      ],
      totalElements: 1,
      totalPages: 1,
      number: 0,
      size: 20,
    });
  });
});

describe('restoreTrashPage', () => {
  it('calls POST /api/{userId}/trash/{pageId}', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    await restoreTrashPage(12, 1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/1/trash/12',
      expect.objectContaining({
        method: 'POST',
        headers: expect.any(Object),
      }),
    );
  });
});
