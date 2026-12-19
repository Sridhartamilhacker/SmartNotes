import { afterEach, describe, expect, it, vi } from 'vitest';
import { searchPagesByTag } from './pages';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('searchPagesByTag', () => {
  it('calls /api/{userId}/search/ and returns Spring Page content', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ content: [{ pageId: 7, title: 'Notes' }] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const results = await searchPagesByTag('java', 1);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/1/search/?query=java&page=0&size=20',
      expect.objectContaining({ headers: expect.any(Object) }),
    );
    expect(results).toEqual([{ pageId: 7, title: 'Notes' }]);
  });
});
