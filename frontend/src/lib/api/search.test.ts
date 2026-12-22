import { afterEach, describe, expect, it, vi } from 'vitest';
import { searchPagesByKeyword } from './pages';

describe('searchPagesByKeyword API client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('requests /api/{userId}/search/keyword with mode=keyword and clamped limit', async () => {
    const payload = [
      {
        pageId: 12,
        title: 'Spring Boot Notes',
        blockId: 44,
        matchType: 'BLOCK',
        snippet: 'MariaDB fulltext index guide',
        score: 1.45,
      },
    ];
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(payload), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const results = await searchPagesByKeyword('spring boot', 99, 1);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url] = fetchSpy.mock.calls[0];
    expect(url).toBe('/api/1/search/keyword?query=spring+boot&mode=keyword&limit=20');
    expect(results).toEqual(payload);
  });
});
