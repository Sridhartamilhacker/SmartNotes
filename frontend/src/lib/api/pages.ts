export type BlockType =
  | 'TEXT'
  | 'H1'
  | 'H2'
  | 'H3'
  | 'H4'
  | 'H5'
  | 'H6'
  | 'BULLETED_LIST'
  | 'NUMBERED_LIST'
  | 'TODO'
  | 'QUOTE'
  | 'CODE'
  | 'DIVIDER'
  | 'TABLE'
  | 'IMAGE'
  | 'CALLOUT';

export type BlockProperties = Record<string, unknown>;

export interface PageResponse {
  id: number;
  parentId: number | null;
  title: string;
  sortOrder: number;
  description: string | null;
  cover: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TagResponse {
  id: number;
  name: string;
}

export interface SearchResponse {
  pageId: number;
  title: string;
}

export interface PageSearchResult {
  pageId: number;
  title: string;
  blockId: number | null;
  matchType: 'PAGE' | 'BLOCK' | string;
  snippet: string;
  score: number;
}

export interface TrashPageResponse {
  id: number;
  parentId: number | null;
  title: string;
  deletedAt: string;
}

export interface ExportedFile {
  fileName: string;
  blob: Blob;
}

export interface SpringPage<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface BlockResponse {
  id: number;
  parentBlockId: number | null;
  type: BlockType;
  content: string;
  properties: BlockProperties | null;
  sortOrder: number;
  createdAt: string;
  updateAt: string;
}

export const DEFAULT_USER_ID = 1;

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');

async function throwResponseError(response: Response): Promise<never> {
  let message = `Request failed with HTTP ${response.status}`;
  try {
    const raw = await response.text();
    if (raw) {
      const body = JSON.parse(raw) as { detail?: string; message?: string; title?: string; error?: string };
      if (body.detail) message = body.detail;
      else if (body.message) message = body.message;
      else if (body.title) message = body.title;
      else if (body.error) message = body.error;
    }
  } catch {
    // Ignore non-JSON error payloads
  }
  throw new Error(message);
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${url}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    await throwResponseError(response);
  }

  return (await response.json()) as T;
}

async function requestVoid(url: string, init?: RequestInit): Promise<void> {
  const response = await fetch(`${API_BASE}${url}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    await throwResponseError(response);
  }
}

/** GET /api/{userId}/pages — loads top-level root pages for the user. */
export async function fetchRootPages(
  userId: number = DEFAULT_USER_ID,
  signal?: AbortSignal,
): Promise<PageResponse[]> {
  const pages = await requestJson<PageResponse[]>(`/api/${userId}/pages`, { signal });
  return [...pages].sort((a, b) => a.sortOrder - b.sortOrder);
}

/** GET /api/{userId}/pages?pageId={pageId} — loads direct child pages of a page. */
export async function fetchChildPages(
  pageId: number,
  userId: number = DEFAULT_USER_ID,
  signal?: AbortSignal,
): Promise<PageResponse[]> {
  const params = new URLSearchParams({ pageId: String(pageId) });
  const pages = await requestJson<PageResponse[]>(`/api/${userId}/pages?${params.toString()}`, { signal });
  return [...pages].sort((a, b) => a.sortOrder - b.sortOrder);
}

/** GET /api/{userId}/pages/{pageId} — loads blocks belonging to a page. */
export async function fetchPageBlocks(
  pageId: number,
  userId: number = DEFAULT_USER_ID,
  signal?: AbortSignal,
): Promise<BlockResponse[]> {
  const blocks = await requestJson<BlockResponse[]>(`/api/${userId}/pages/${pageId}`, { signal });
  return [...blocks].sort((a, b) => a.sortOrder - b.sortOrder);
}

export interface PageCreationRequest {
  parentId?: number | null;
  title: string;
  description?: string | null;
  cover?: string | null;
  sortOrder?: number | null;
}

export interface PageUpdateRequest {
  title?: string | null;
  description?: string | null;
  cover?: string | null;
  sortOrder?: number | null;
  tagIds?: number[] | null;
}

export interface BlockCreationRequest {
  parentId?: number | null;
  type: BlockType;
  content: string;
  properties?: BlockProperties | null;
  sortOrder?: number | null;
}

export interface BlockUpdateRequest {
  type?: BlockType | null;
  content?: string | null;
  properties?: BlockProperties | null;
  parentBlockId?: number | null;
  sortOrder?: number | null;
}

/**
 * POST /api/{userId}/pages — creates a new root or nested page.
 */
export async function createPage(
  payload: PageCreationRequest,
  userId: number = DEFAULT_USER_ID,
): Promise<PageResponse> {
  return requestJson<PageResponse>(`/api/${userId}/pages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
}

/**
 * PATCH /api/{userId}/pages/{pageId} — updates page metadata (title, description, sortOrder).
 */
export async function updatePage(
  pageId: number,
  payload: PageUpdateRequest,
  userId: number = DEFAULT_USER_ID,
): Promise<PageResponse> {
  return requestJson<PageResponse>(`/api/${userId}/pages/${pageId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
}

/**
 * PATCH /api/{userId}/pages/{pageId} — updates page title.
 */
export async function updatePageTitle(
  pageId: number,
  title: string,
  userId: number = DEFAULT_USER_ID,
): Promise<PageResponse> {
  return updatePage(pageId, { title }, userId);
}

/**
 * DELETE /api/{userId}/pages/{pageId} — soft-deletes a page and its descendants.
 */
export async function deletePage(
  pageId: number,
  userId: number = DEFAULT_USER_ID,
): Promise<void> {
  return requestVoid(`/api/${userId}/pages/${pageId}`, {
    method: 'DELETE',
  });
}

/**
 * POST /api/{userId}/pages/{pageId}/blocks — creates a new block in a page.
 */
export async function createBlock(
  pageId: number,
  payload: BlockCreationRequest,
  userId: number = DEFAULT_USER_ID,
): Promise<BlockResponse> {
  return requestJson<BlockResponse>(`/api/${userId}/pages/${pageId}/blocks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
}

/**
 * PATCH /api/{userId}/pages/{pageId}/blocks/{blockId} — updates an existing block.
 */
export async function updateBlock(
  pageId: number,
  blockId: number,
  payload: BlockUpdateRequest,
  userId: number = DEFAULT_USER_ID,
): Promise<BlockResponse> {
  return requestJson<BlockResponse>(`/api/${userId}/pages/${pageId}/blocks/${blockId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
}

/**
 * DELETE /api/{userId}/pages/{pageId}/blocks/{blockId} — soft-deletes a block and its child blocks.
 */
export async function deleteBlock(
  pageId: number,
  blockId: number,
  userId: number = DEFAULT_USER_ID,
): Promise<void> {
  return requestVoid(`/api/${userId}/pages/${pageId}/blocks/${blockId}`, {
    method: 'DELETE',
  });
}

/** GET /api/{userId}/tags — loads all tags belonging to the user. */
export async function fetchUserTags(
  userId: number = DEFAULT_USER_ID,
  signal?: AbortSignal,
): Promise<TagResponse[]> {
  return requestJson<TagResponse[]>(`/api/${userId}/tags`, { signal });
}

/** POST /api/{userId}/tags — creates a new tag for the user. */
export async function createTag(
  name: string,
  userId: number = DEFAULT_USER_ID,
): Promise<TagResponse> {
  return requestJson<TagResponse>(`/api/${userId}/tags`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name }),
  });
}

/** DELETE /api/{userId}/tags/{tagId} — deletes a tag for the user. */
export async function deleteUserTag(
  tagId: number,
  userId: number = DEFAULT_USER_ID,
): Promise<void> {
  return requestVoid(`/api/${userId}/tags/${tagId}`, {
    method: 'DELETE',
  });
}

/** GET /api/{userId}/pages/{pageId}/tags — lazy-loads tags attached to a page. */
export async function fetchPageTags(
  pageId: number,
  userId: number = DEFAULT_USER_ID,
  signal?: AbortSignal,
): Promise<TagResponse[]> {
  return requestJson<TagResponse[]>(`/api/${userId}/pages/${pageId}/tags`, { signal });
}

/** DELETE /api/{userId}/pages/{pageId}/tags/{tagId} — detaches a tag from a page. */
export async function detachTagFromPage(
  pageId: number,
  tagId: number,
  userId: number = DEFAULT_USER_ID,
): Promise<void> {
  return requestVoid(`/api/${userId}/pages/${pageId}/tags/${tagId}`, {
    method: 'DELETE',
  });
}

/** GET /api/{userId}/search/?query=... — searches pages by tag name (Spring Page response). */
export async function searchPagesByTag(
  query: string,
  userId: number = DEFAULT_USER_ID,
  signal?: AbortSignal,
): Promise<SearchResponse[]> {
  const params = new URLSearchParams({ query, page: '0', size: '20' });
  const data = await requestJson<{ content?: SearchResponse[] }>(
    `/api/${userId}/search/?${params.toString()}`,
    { signal },
  );
  return data.content ?? [];
}

/** GET /api/{userId}/search/keyword?query=...&mode=keyword&limit=... — full-text keyword search across pages and blocks. */
export async function searchPagesByKeyword(
  query: string,
  limit = 10,
  userId: number = DEFAULT_USER_ID,
  signal?: AbortSignal,
): Promise<PageSearchResult[]> {
  const safeLimit = Math.min(Math.max(Math.trunc(limit), 10), 20);
  const params = new URLSearchParams({
    query,
    mode: 'keyword',
    limit: String(safeLimit),
  });
  return requestJson<PageSearchResult[]>(
    `/api/${userId}/search/keyword?${params.toString()}`,
    { signal },
  );
}

/** GET /api/{userId}/trash?page=...&size=... — loads top-level soft-deleted pages. */
export async function fetchTrashPages(
  page = 0,
  size = 20,
  userId: number = DEFAULT_USER_ID,
  signal?: AbortSignal,
): Promise<SpringPage<TrashPageResponse>> {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  const data = await requestJson<Partial<SpringPage<TrashPageResponse>>>(
    `/api/${userId}/trash?${params.toString()}`,
    { signal },
  );
  return {
    content: data.content ?? [],
    totalElements: data.totalElements ?? 0,
    totalPages: data.totalPages ?? 0,
    number: data.number ?? page,
    size: data.size ?? size,
  };
}

/** POST /api/{userId}/trash/{pageId} — restores a soft-deleted page and its deleted descendants. */
export async function restoreTrashPage(
  pageId: number,
  userId: number = DEFAULT_USER_ID,
): Promise<void> {
  return requestVoid(`/api/${userId}/trash/${pageId}`, {
    method: 'POST',
  });
}

/**
 * Extracts a safe download filename from a Content-Disposition header,
 * supporting RFC 5987 `filename*=UTF-8''...` and quoted/unquoted `filename=...`.
 */
export function parseContentDispositionFileName(
  header: string | null,
  fallback = 'note.md',
): string {
  if (!header) return fallback;

  const utf8Match = header.match(/filename\*\s*=\s*UTF-8''([^;\r\n]+)/i);
  if (utf8Match?.[1]) {
    try {
      const decoded = decodeURIComponent(utf8Match[1].trim().replace(/^"|"$/g, ''));
      if (decoded) return decoded;
    } catch {
      // Fall through to plain filename parameter
    }
  }

  const plainMatch = header.match(/filename\s*=\s*(?:"([^"]+)"|([^;\r\n]+))/i);
  const candidate = (plainMatch?.[1] ?? plainMatch?.[2] ?? '').trim();
  return candidate || fallback;
}

/** GET /api/{userId}/pages/{pageId}/export — exports a page as a downloadable Markdown file. */
export async function exportPageMarkdown(
  pageId: number,
  userId: number = DEFAULT_USER_ID,
  signal?: AbortSignal,
): Promise<ExportedFile> {
  const response = await fetch(`${API_BASE}/api/${userId}/pages/${pageId}/export`, {
    signal,
    headers: {
      Accept: 'text/markdown, application/json',
    },
  });

  if (!response.ok) {
    await throwResponseError(response);
  }

  const fileName = parseContentDispositionFileName(
    response.headers.get('Content-Disposition'),
    `note-${pageId}.md`,
  );
  const blob = await response.blob();
  return { fileName, blob };
}

/**
 * Transport seam for workspace data operations (HTTP in production, in-memory in tests).
 */
export interface WorkspaceGateway {
  fetchRootPages(userId?: number, signal?: AbortSignal): Promise<PageResponse[]>;
  fetchChildPages(pageId: number, userId?: number, signal?: AbortSignal): Promise<PageResponse[]>;
  fetchPageBlocks(pageId: number, userId?: number, signal?: AbortSignal): Promise<BlockResponse[]>;
  createPage(payload: PageCreationRequest, userId?: number): Promise<PageResponse>;
  updatePage(pageId: number, payload: PageUpdateRequest, userId?: number): Promise<PageResponse>;
  deletePage(pageId: number, userId?: number): Promise<void>;
  createBlock(pageId: number, payload: BlockCreationRequest, userId?: number): Promise<BlockResponse>;
  updateBlock(pageId: number, blockId: number, payload: BlockUpdateRequest, userId?: number): Promise<BlockResponse>;
  deleteBlock(pageId: number, blockId: number, userId?: number): Promise<void>;
  fetchUserTags(userId?: number, signal?: AbortSignal): Promise<TagResponse[]>;
  createTag(name: string, userId?: number): Promise<TagResponse>;
  deleteUserTag(tagId: number, userId?: number): Promise<void>;
  fetchPageTags(pageId: number, userId?: number, signal?: AbortSignal): Promise<TagResponse[]>;
  detachTagFromPage(pageId: number, tagId: number, userId?: number): Promise<void>;
  searchPagesByTag(query: string, userId?: number, signal?: AbortSignal): Promise<SearchResponse[]>;
  searchPagesByKeyword(
    query: string,
    limit?: number,
    userId?: number,
    signal?: AbortSignal,
  ): Promise<PageSearchResult[]>;
  fetchTrashPages(
    page?: number,
    size?: number,
    userId?: number,
    signal?: AbortSignal,
  ): Promise<SpringPage<TrashPageResponse>>;
  restoreTrashPage(pageId: number, userId?: number): Promise<void>;
  exportPageMarkdown(pageId: number, userId?: number, signal?: AbortSignal): Promise<ExportedFile>;
}

export const httpWorkspaceGateway: WorkspaceGateway = {
  fetchRootPages,
  fetchChildPages,
  fetchPageBlocks,
  createPage,
  updatePage,
  deletePage,
  createBlock,
  updateBlock,
  deleteBlock,
  fetchUserTags,
  createTag,
  deleteUserTag,
  fetchPageTags,
  detachTagFromPage,
  searchPagesByTag,
  searchPagesByKeyword,
  fetchTrashPages,
  restoreTrashPage,
  exportPageMarkdown,
};
