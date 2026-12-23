# PROJECT_STRUCTURE.md — SmartNotes Live Codebase Map

> **For AI Assistants:** Read this file at the start of every new chat session (alongside `GEMINI.md`) to understand the current repository layout, implemented backend endpoints, and frontend architecture without having to re-scan the entire codebase.

---

## 1. Repository Root
- `GEMINI.md` — Persistent project rules, code ownership (`backend/` user-authored, `frontend/` assistant-authored), design system tokens, and 14-day progress tracker.
- `PRD.md` — Product requirements and Day 1–14 user stories.
- `SYSTEM_DESIGN.md` — Target architecture, Flyway blueprint, and REST/SSE contract.
- `PROJECT_STRUCTURE.md` — **This file** (live map of implemented files, endpoints, and frontend modules).
- `backend/smart-notes/` — Spring Boot (Java 27, Gradle Kotlin DSL, MariaDB 12.3.4, Flyway).
- `frontend/` — Svelte 5 + Vite + TypeScript + Tailwind CSS v4.

---

## 2. Backend (`backend/smart-notes/`, User-Authored)

### Package Structure (`src/main/java/sri/local/smart_notes/`)
- `SmartNotesApplication.java` — Spring Boot entry point.
- `config/`
  - `DataLoader.java` — Seeds initial sample pages/blocks on startup if empty.
  - `WebConfig.java` — Redirects `/` to `/scalar` (OpenAPI/Scalar UI).
- `controller/`
  - `HealthController.java` — `GET /api/health`
  - `PageController.java` — `/api/{userId}/pages` endpoints:
    - `GET /api/{userId}/pages` → `List<PageResponse>` (root pages)
    - `GET /api/{userId}/pages?pageId={pageId}` → `List<PageResponse>` (child pages)
    - `GET /api/{userId}/pages/{pageId}` → `List<BlockResponse>` (blocks belonging to a page)
    - `POST /api/{userId}/pages` → `201 Created` (`Location` header + `PageResponse`)
    - `PATCH /api/{userId}/pages/{pageId}` → `200 OK` (`PageResponse`)
    - `DELETE /api/{userId}/pages/{pageId}` → `204 No Content` (cascading soft-delete)
    - `POST /api/{userId}/pages/{pageId}/blocks` → `201 Created` (`Location` header + `BlockResponse`)
    - `PATCH /api/{userId}/pages/{pageId}/blocks/{blockId}` → `200 OK` (`BlockResponse`)
    - `DELETE /api/{userId}/pages/{pageId}/blocks/{blockId}` → `204 No Content` (cascading soft-delete)
  - `TrashController.java` — `/api/{userId}/trash` endpoints:
    - `GET /api/{userId}/trash?page={page}&size={size}` → `Page<TrashViewResponse>` (top-level soft-deleted trash-root pages, ordered by `deleted_at DESC`)
    - `POST /api/{userId}/trash/{pageId}` → `204 No Content` (restores soft-deleted page and its deleted descendants)
  - `SearchController.java` — `/api/{userId}/search/` endpoints:
    - `GET /api/{userId}/search/?query={query}&page={page}&size={size}` → `Page<SearchResponse>` (tag name search)
    - `GET /api/{userId}/search/keyword?query={query}&mode=keyword&limit={limit}` → `List<PageSearchResponse>` (MariaDB `FULLTEXT` keyword search across `pages` and `blocks`, deduplicated by `pageId`)
- `model/`
  - `Page.java` — Entity mapped to `pages` (`id`, `userId`, `parentId`, `title`, `description`, `sortOrder`, `isDeleted`, `createdAt`, `updatedAt`, `deletedAt`).
  - `Block.java` — Entity mapped to `blocks` (`id`, `pageId`, `parentBlockId`, `type`, `content`, `sortOrder`, `isDeleted`, `createdAt`, `updatedAt`, `deletedAt`).
  - `BlockType.java` — Enum: `TEXT`, `H1`–`H6`, `BULLETED_LIST`, `NUMBERED_LIST`, `TODO`, `QUOTE`, `CODE`, `DIVIDER`, `TABLE`, `IMAGE`, `CALLOUT`.
  - `dto/`
    - `HealthResponse.java`
    - `PageResponse.java` — Record (`id`, `parentId`, `title`, `sortOrder`, `description`, `createdAt`, `updatedAt`) with `fromEntity(Page)`.
    - `PageCreationRequest.java` — Record (`parentId`, `title`, `description`, `sortOrder`) with `toEntity()`.
    - `PageUpdateRequest.java` — Record (`title`, `description`, `sortOrder`) for partial `PATCH` updates.
    - `BlockResponse.java` — Record (`id`, `parentBlockId`, `type`, `content`, `sortOrder`, `createdAt`, `updatedAt`) with `fromEntity(Block)`.
    - `BlockCreationRequest.java` — Record (`parentId`, `type`, `content`, `sortOrder`) with `toEntity(pageId)`.
    - `BlockUpdateRequest.java` — Record (`type`, `content`, `parentBlockId`, `sortOrder`) for partial `PATCH` updates.
    - `TrashViewResponse.java` — Record (`id`, `parentId`, `title`, `deletedAt`) for Trash list responses.
    - `PageSearchResponse.java` — Record (`pageId`, `title`, `blockId`, `matchType`, `snippet`, `score`) for full-text keyword search responses.
  - `projection/`
    - `TrashViewProjection.java` — Native query projection (`getId`, `getParentId`, `getTitle`, `getDeletedAt`).
    - `PageSearchProjection.java` — Native query projection (`getPageId`, `getTitle`, `getBlockId`, `getMatchType`, `getSnippet`, `getScore`).
- `repository/`
  - `PageRepository.java` — JPQL `PageResponse` projections (`findRootPagesByUser`, `findAllChildPages`), `findByIdAndUserIdAndIsDeletedFalse`, `existsByIdAndUserIdAndIsDeletedFalse`, recursive CTEs (`findChildPageIds`, `findDeletedChildPageIds`), bulk `@Modifying` updates (`softDeleteByPageIds`, `restoreSoftDeletedPages`), native `findAllDeletedPages` trash-root query, and native `searchPages` `FULLTEXT` + `UNION ALL` + `ROW_NUMBER()` keyword search query.
  - `BlockRepository.java` — `findAllByPageId`, `findByIdAndPageIdAndIsDeletedFalse`, `existsByIdAndPageIdAndIsDeletedFalse`, recursive CTE `findAllChildBlockId`, and `softDeleteByBlockIds`.
- `service/`
  - `PageService.java` — `findAllRootPagesByUser`, `findAllChildPages`, `createPage`, `updatePageTitle`, `softDeletePage`, `getAllDeletedPages`, `restoreSoftDeletedPages` (with `validateUser(userId)`).
  - `BlockService.java` — `findAllBlocksByPage`, `createBlock`, `updateBlock`, `deleteBlocks` (scoped by `userId` & `pageId`).
- `exception/`
  - `GlobalExceptionHandler.java` — `@RestControllerAdvice` returning RFC 9457 `ProblemDetail` for `404`, `400` validation/type errors, and `500` catch-all.
  - `PageNotFoundException.java`
  - `BlockNotFoundException.java`
  - `UserNotFoundException.java`

### Resources (`src/main/resources/`)
- `application.yaml` — MariaDB + HikariCP + Flyway + Hibernate `ddl-auto: validate` config.
- `db/migration/V1__InitialSchema.sql` — Creates `pages` and `blocks` tables (`utf8mb4_unicode_ci`).
- `db/migration/V2__AddingDeleteAtColumn.sql` — Adds `deleted_at` column and live-record indexes to `pages` and `blocks`.
- `db/migration/V3__AddingTagTable.sql` — Creates `tags` and `page_tags` tables.
- `db/migration/V4__AddingInvertedIndexForFulltextSearch.sql` — Adds `FULLTEXT` indexes on `pages(title, description)` and `blocks(content)`.

### Tests (`src/test/java/sri/local/smart_notes/`)
  - `controller/HealthControllerTest.java`, `controller/PageControllerTest.java`, `controller/TagControllerTest.java`, `controller/SearchControllerTest.java` & `controller/TrashControllerTest.java` — `@WebMvcTest` controller & `ProblemDetail` error tests.
  - `service/PageServiceTest.java`, `service/BlockServiceTest.java`, `service/TagServiceTest.java` & `service/SearchServiceTest.java` — Mockito unit tests for service methods and failure paths.

---

## 3. Frontend (`frontend/`, Assistant-Authored)

### Core Entry & Styling
- `frontend/index.html` — Loads `Plus Jakarta Sans` & `JetBrains Mono` from Google Fonts and initializes `smartnotes-color-scheme` before first paint.
- `frontend/vite.config.ts` — Dev server on `:5173` proxying `/api` → `http://localhost:8080`.
- `frontend/src/main.ts` — Mounts `App.svelte`.
- `frontend/src/app.css` — Tailwind v4 `@theme` (`ink_black`, `prussian_blue`, `dusk_blue`, `dusty_denim`, `alabaster_grey`), `--sn-*` Light/Dark `light-dark()` tokens, JetBrains Islands `.sn-island`, `.sn-btn*` chip buttons, `.sn-tree-row`, and `.sn-emoji-popover` anchor positioning.
- `frontend/src/App.svelte` — Thin JetBrains Islands layout shell (`<Sidebar />`, `<PageBreadcrumbs />`, `<PageView />`, `Edited` timestamp + Refresh/Close/Theme controls, `Ctrl+\` & `Esc` shortcuts).

### State, API & Utilities (`frontend/src/lib/`)
- `stores/workspace.svelte.ts` — `workspaceStore` (Svelte 5 runes): manages `sidebarHoverOpen`, `privateNotesOpen`, `quickSearchOpen`, `quickSearchMode` (`'fulltext' | 'tags'`), `rootPages`, `nodeStates` (lazy-loaded tree), `selectedPage`, `breadcrumbs`, `blocks`, `pageTags`, `userTags`, `childPages`, `createPage()`, `updateTitle()`, `updateDescription()`, `deletePage()`, `createBlock()`, `createBlocks()`, `updateBlock()`, `reorderBlocks()`, `deleteBlock()`, `attachTagToPage()`, `createAndAttachTag()`, `detachTagFromPage()`, and `deleteUserTag()`.
- `theme.svelte.ts` — `themeStore` managing `light`/`dark` override + `prefers-color-scheme` sync.
- `api/health.ts` — `checkBackendHealth()`.
- `api/quote.ts` — `fetchRandomQuote()` (DummyJSON open quotes API with offline learning/education fallback).
- `api/pages.ts` — `WorkspaceGateway` interface + `httpWorkspaceGateway` adapter (`fetchRootPages`, `fetchChildPages`, `fetchPageBlocks`, `createPage`, `updatePage`, `updatePageTitle`, `deletePage`, `createBlock`, `updateBlock`, `deleteBlock`, `fetchUserTags`, `createTag`, `deleteUserTag`, `fetchPageTags`, `detachTagFromPage`) with RFC 9457 `ProblemDetail.detail` error parsing.
- `utils/pageTitle.ts` — `parsePageTitle()` & `composePageTitle()` (splits/combines leading emoji grapheme stored in `page.title`).
- `utils/inlineFormat.ts` — `parseInlineSegments()` (`**bold**`, `*italic*`, `~~strike~~`, `` `code` ``, `$formula$`), `applyInlineFormat()`, rich-text DOM/Markdown helpers (`markdownToEditorHtml()`, `editorDomToMarkdown()`, `toggleRichTextFormat()`), `parseCodeBlock()`, and `composeCodeBlock()`.
- `utils/codeHighlight.ts` — `highlightCode()` zero-dependency syntax tokenizer for `CODE` blocks (`typescript`, `javascript`, `java`, `python`, `sql`, `bash`, `json`, `html`, `css`, `yaml`).
- `utils/markdownBlocks.ts` — `parseMarkdownToBlocks()` (splits pasted multi-line Markdown / AI responses into `H1`–`H5`, `CODE`, `IMAGE`, and `TEXT` blocks).
- `utils/slashCommand.ts` — GitBook/Notion `/` slash-command definitions, query detection, filtering, and token stripping.
- `utils/searchHighlight.ts` — `splitHighlightSegments()` & `buildHighlightedSnippet()` (safe declarative snippet centering & keyword highlighting).

### Components (`frontend/src/lib/components/`)
- `sidebar/`
  - `Sidebar.svelte` — `68px` folded rail (`S` logo + `Private Notes` icon + bottom `Trash` icon) expanding to `272px` hover drawer with `+` (new root page) & refresh actions, the recursive page tree, and bottom `Trash` popover trigger.
  - `SidebarTreeItem.svelte` — Recursive lazy-expanding tree node with leading emoji (or `FileText`), title, and hover `+` (add subpage) & trash (delete page) actions.
  - `TrashPopover.svelte` — Compact top-layer `popover="auto"` anchored beside the sidebar bottom listing soft-deleted trash-root pages (`GET /api/{userId}/trash`) with pagination and a per-row `...` menu (`Restore` wired to `POST /api/{userId}/trash/{pageId}`).
- `pages/`
  - `PageView.svelte` — Document editor with clickable emoji icon, `<InlineTextField />` title & description, `<PageTags />`, dynamic viewport/scroll-filled empty ghost-block slots, and bottom collapsible `Pages` sub-page list.
  - `EmptyHomeQuote.svelte` — Empty-state home screen showing an educational/motivational quote, `New page`, and `New quote` actions.
  - `QuickSearchModal.svelte` — Unified global search native `<dialog>` toggled by **double-press `Shift`** or `Cmd/Ctrl + K` (and the sidebar Search button), with accessible `Full Text` (`GET /api/{userId}/search/keyword`) and `Tags` (`GET /api/{userId}/search/`) mode tabs, `250ms` debounce, highlighted title/snippet previews, keyboard navigation, and jump-to-block highlighting.
  - `InlineTextField.svelte` — Reusable inline click-to-edit text field (`Enter` to commit, `Escape` to cancel).
  - `PageTags.svelte` — Lazy-loaded page tag chips with inline search/create/attach/detach tag picker popover.
  - `PageBreadcrumbs.svelte` — Clickable ancestor breadcrumb trail in the editor top bar.
  - `EmojiPickerPopover.svelte` — Native `popover="auto"` wrapping `emoji-picker-element` + local `emoji-picker-element-data` dataset + **Remove** icon action.
  - `BlockRenderer.svelte` — Block list coordinator (rendered views, drag-and-drop reordering, `CODE` language selector & copy, paste-to-blocks).
  - `BlockEditor.svelte` — Unified block editor shared by existing-block editing and empty ghost-slot creation (`/` slash commands, rich-text formatting, paste splitting).
  - `SlashCommandMenu.svelte` — Keyboard-navigable `/` slash command popover for choosing block types.
  - `SelectionFormatMenu.svelte` — Floating Notion-style right-click toolbar for selected text (`Bold`, `Italic`, `Strikethrough`, `Inline code`, `Formula`).
