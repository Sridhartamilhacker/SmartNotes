export interface Quote {
  text: string;
  author: string;
}

const FALLBACK_QUOTES: Quote[] = [
  { text: 'Live as if you were to die tomorrow. Learn as if you were to live forever.', author: 'Mahatma Gandhi' },
  { text: 'The beautiful thing about learning is that no one can take it away from you.', author: 'B.B. King' },
  { text: 'Writing is thinking on paper.', author: 'William Zinsser' },
  { text: 'An investment in knowledge pays the best interest.', author: 'Benjamin Franklin' },
  { text: 'Education is not the filling of a pail, but the lighting of a fire.', author: 'W.B. Yeats' },
];

export function getFallbackQuote(excludeText?: string): Quote {
  const pool = excludeText
    ? FALLBACK_QUOTES.filter((q) => q.text !== excludeText)
    : FALLBACK_QUOTES;
  const list = pool.length > 0 ? pool : FALLBACK_QUOTES;
  return list[Math.floor(Math.random() * list.length)];
}

/** Fetches a random quote from DummyJSON (CORS-enabled, no key), falling back offline. */
export async function fetchRandomQuote(signal?: AbortSignal, excludeText?: string): Promise<Quote> {
  try {
    const response = await fetch('https://dummyjson.com/quotes/random', {
      headers: { Accept: 'application/json' },
      signal,
    });
    if (!response.ok) return getFallbackQuote(excludeText);
    const data = (await response.json()) as { quote?: unknown; author?: unknown };
    if (typeof data.quote === 'string' && data.quote.trim()) {
      return {
        text: data.quote.trim(),
        author: typeof data.author === 'string' && data.author.trim() ? data.author.trim() : 'Unknown',
      };
    }
    return getFallbackQuote(excludeText);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    return getFallbackQuote(excludeText);
  }
}
