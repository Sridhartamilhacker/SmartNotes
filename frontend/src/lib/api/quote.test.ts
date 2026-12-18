import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchRandomQuote } from './quote';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchRandomQuote', () => {
  it('returns parsed quote from API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ quote: 'Stay curious.', author: 'Ada' }),
      }),
    );
    await expect(fetchRandomQuote()).resolves.toEqual({ text: 'Stay curious.', author: 'Ada' });
  });

  it('falls back cleanly when fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const result = await fetchRandomQuote();
    expect(result.text.length).toBeGreaterThan(0);
    expect(result.author.length).toBeGreaterThan(0);
  });
});
