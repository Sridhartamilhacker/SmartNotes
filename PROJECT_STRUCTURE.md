# PROJECT_STRUCTURE.md — SmartNotes Live Codebase Map

> **For AI Assistants:** Read this file at the start of every new chat session (alongside `GEMINI.md`) to understand the current repository layout, implemented backend endpoints, and frontend architecture without having to re-scan the entire codebase.

---

## 1. Repository Root
- `GEMINI.md` — Persistent project rules, code ownership (`backend/` user-authored, `frontend/` assistant-authored), design system tokens, sub-agent orchestration rule, and 14-day progress tracker.
- `PRD.md` — Product requirements and Day 1–14 user stories.
- `SYSTEM_DESIGN.md` — Target architecture, Flyway blueprint, and REST/SSE contract.
- `PROJECT_STRUCTURE.md` — **This file** (live map of implemented files, endpoints, and frontend modules).
- `backend/smart-notes/` — Spring Boot 4.2.0 (Java 27, Gradle Kotlin DSL, MariaDB 12.3.4, Flyway `V1`–`V6`).
- `frontend/` — Svelte 5 + Vite + TypeScript + Tailwind CSS v4.
- **Current branch:** `feature/adding-block-property-validation` (next planned items include Markdown Import, child-page export, and Days 9–14 AI/Auth work).

---

## 2. Backend (`backend/smart-notes/`, User-Authored)

### Package Structure (`src/main/java/sri/local/smart_notes/`)
- `SmartNotesApplication.java` — Spring Boot entry point.
- `config/`
  - `DataLoader.java` — `@Profile("!test")` seeds initial sample pages/blocks on startup if `pages` table is empty.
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
    - `GET /api/{userId}/pages/{pageId}/tags` → `List<TagResponse>` (tags attached to a page)
    - `DELETE /api/{userId}/pages/{pageId}/tags/{tagId}` → `204 No Content` (detaches tag from page)
  - `TagController.java` — `/api/{userId}/tags` endpoints:
    - `GET /api/{userId}/tags` → `List<TagResponse>`
    - `POST /api/{userId}/tags` → `201 Created` (`Location` header + `TagResponse`)
    - `DELETE /api/{userId}/tags/{tagId}` → `204 No Content`
  - `TrashController.java` — `/api/{userId}/trash` endpoints:
    - `GET /api/{userId}/trash?page={page}&size={size}` → `Page<TrashViewResponse>` (top-level soft-deleted trash-root pages, ordered by `deleted_at DESC`)
    - `POST /api/{userId}/trash/{pageId}` → `204 No Content` (restores soft-deleted page and its deleted descendants)
  - `SearchController.java` — `/api/{userId}/search/` endpoints:
    - `GET /api/{userId}/search/?query={query}&page={page}&size={size}` → `Page<SearchResponse>` (tag name search)
    - `GET /api/{userId}/search/keyword?query={query}&mode=keyword&limit={limit}` → `List<PageSearchResponse>` (MariaDB `FULLTEXT` keyword search across `pages` and `blocks`, deduplicated by `pageId`)
  - `ImportExportController.java` — Markdown export endpoint (import pending):
    - `GET /api/{userId}/pages/{pageId}/export` → `200 OK` (`text/markdown; charset=UTF-8`, `Content-Disposition: attachment; filename*=UTF-8''...`, `Content-Length`, single page export)
- `converter/`
  - `JsonMapConverter.java` — JPA `AttributeConverter<Map<String, Object>, String>` serializing `blocks.properties` JSON (`null`/empty map ↔ SQL `NULL`).
- `utils/`
  - `MarkdownFormatter.java` — `@Component` formatting all `16` `BlockType` enum values (exhaustive `switch`, `listIndex` passed from caller, `TODO.checked`, `CODE.language` with double-fence guard, `IMAGE.alt`, `CALLOUT.title`, multi-line `QUOTE`).
- `model/`
  - `Page.java` — Entity mapped to `pages` (`id`, `userId`, `parentId`, `title`, `description`, `cover` (`VARCHAR(512)`), `sortOrder`, `isDeleted`, `createdAt`, `updatedAt`, `deletedAt`).
  - `Block.java` — Entity mapped to `blocks` (`id`, `pageId`, `parentBlockId`, `type`, `content`, `properties` (`LONGTEXT` JSON via `JsonMapConverter`), `sortOrder`, `isDeleted`, `createdAt`, `updatedAt`, `deletedAt`).
  - `Tag.java` — Entity mapped to `tags`.
  - `BlockType.java` — Enum (`16` constants): `TEXT`, `H1`–`H6`, `BULLETED_LIST`, `NUMBERED_LIST`, `TODO`, `QUOTE`, `CODE`, `DIVIDER`, `TABLE`, `IMAGE`, `CALLOUT`.
  - `dto/`
    - `HealthResponse.java`
    - `PageResponse.java` — Record (`id`, `parentId`, `title`, `sortOrder`, `description`, `cover`, `createdAt`, `updatedAt`) with `fromEntity(Page)`.
    - `PageCreationRequest.java` — Record (`parentId`, `title`, `description`, `@Size(max = 512) cover`, `sortOrder`) with `toEntity()` (trims & normalizes blank `cover` → `null`).
    - `PageUpdateRequest.java` — Record (`title`, `description`, `@Size(max = 512) cover`, `sortOrder`, `tagIds`) for partial `PATCH` updates (`cover: ""` clears to `null`, `null` skips update).
    - `BlockResponse.java` — Record (`id`, `parentBlockId`, `type`, `content`, `properties`, `sortOrder`, `createdAt`, `updateAt`) with `fromEntity(Block)`. *(Note: field is spelled `updateAt`, not `updatedAt`.)*
    - `BlockCreationRequest.java` — Record (`parentId`, `type`, `@NotBlank content`, `properties`, `sortOrder`) with `toEntity(pageId)`. *(Note: `parentId` vs `BlockUpdateRequest.parentBlockId`; `@NotBlank` applies to all types including `DIVIDER`.)*
    - `BlockUpdateRequest.java` — Record (`type`, `content`, `properties`, `parentBlockId`, `sortOrder`) for partial `PATCH` updates (`properties: {}` clears to SQL `NULL`; `null` skips update).
    - `TagCreationRequest.java`, `TagResponse.java`, `SearchResponse.java`, `PageSearchResponse.java`, `TrashViewResponse.java`
    - `ExportResponse.java` — Record (`fileName`, `fileStream`).
- `projection/`
  - `TrashViewProjection.java`, `SearchProjection.java`, `PageSearchProjection.java`
- `repository/`
  - `PageRepository.java` — JPQL `PageResponse` projections (`findRootPagesByUser`, `findAllChildPages` including `p.cover`), `findByIdAndUserIdAndIsDeletedFalse`, `existsByIdAndUserIdAndIsDeletedFalse`, recursive CTEs (`findChildPageIds`, `findDeletedChildPageIds`), bulk `@Modifying` updates (`softDeleteByPageIds`, `restoreSoftDeletedPages`), native `findAllDeletedPages` trash-root query, and native `searchPages` `FULLTEXT` + `UNION ALL` + `ROW_NUMBER()` keyword search query.
  - `BlockRepository.java` — `findAllByPageIdAndIsDeletedFalseOrderBySortOrderAsc`, `findByIdAndPageIdAndIsDeletedFalse`, `existsByIdAndPageIdAndIsDeletedFalse`, recursive CTE `findAllChildBlockId`, and `softDeleteByBlockIds`.
  - `TagRepository.java` — User tag CRUD and page-tag join queries.
- `service/`
  - `PageService.java` — `findAllRootPagesByUser`, `findAllChildPages`, `createPage`, `updatePage` (validates `cover` against `COVER_PRESETS`: `preset:midnight`, `preset:ocean`, `preset:dusk`, `preset:mist`, `preset:forest`, `preset:sunset` OR `URI`-validated `http`/`https` URL with non-blank host), `softDeletePage`, `getAllDeletedPages`, `restoreSoftDeletedPages`.
  - `BlockService.java` — `findAllBlocksByPage`, `createBlock`, `updateBlock`, `deleteBlocks` (scoped by `userId` & `pageId`; validates `properties` and `TABLE` `content` via `BlockPropertiesValidation` using `effectiveType`/`effectiveContent`, rejecting incompatible stale properties on type-only `PATCH` unless cleared with `{}`).
  - `TagService.java` — User tag & page-tag management.
  - `SearchService.java` — Tag search & MariaDB `FULLTEXT` keyword search.
  - `ImportExportService.java` — Single-page Markdown export (`export(userId, pageId)`) with safe filename sanitization (`notes-<8-char UUID>.md` fallback) and dynamic `NUMBERED_LIST` numbering.
- `validation/`
  - `BlockPropertiesValidation.java` — `@Component` validating `blocks.properties` across all `16` `BlockType` values (`TODO.checked`, `CODE.language <= 30`, `IMAGE.alt <= 255`, `CALLOUT.title <= 50`, `TABLE.columnWidths` max `20` in `80..800`, `TABLE.rowHeights` max `20` in `36..400`, `TABLE.hasHeaderRow` boolean; null-key safe allow-list) plus `validateTableContent()` (GFM unescaped-`|` column & visual row cap at `20×20`).
- `exception/`
  - `GlobalExceptionHandler.java` — `@RestControllerAdvice` returning RFC 9457 `ProblemDetail` (`404`, `400` validation/type/bad-request incl. `InvalidPagePresetException`, `InvalidBlockPropertyException`, `InvalidPropertyValueException`, `409` conflict, `500` catch-all).
  - `InvalidPagePresetException.java`, `InvalidBlockPropertyException.java`, `InvalidPropertyValueException.java`, `PageNotFoundException.java`, `BlockNotFoundException.java`, `TagNotFoundException.java`, `UserNotFoundException.java`.

### Resources (`src/main/resources/`)
- `application.yaml` — MariaDB + HikariCP + Flyway + Hibernate `ddl-auto: validate` config.
- `db/migration/V1__InitialSchema.sql` — Creates `pages` and `blocks` tables (`utf8mb4_unicode_ci`).
- `db/migration/V2__AddingDeleteAtColumn.sql` — Adds `deleted_at` column and live-record indexes to `pages` and `blocks`.
- `db/migration/V3__AddingTagTable.sql` — Creates `tags` and `page_tags` tables.
- `db/migration/V4__AddingInvertedIndexForFulltextSearch.sql` — Adds `FULLTEXT` indexes on `pages(title, description)` and `blocks(content)`.
- `db/migration/V5__AddingPropertiesColumnToBlocks.sql` — Adds `properties LONGTEXT NULL CHECK (properties IS NULL OR JSON_VALID(properties))` to `blocks`.
- `db/migration/V6__AddingCoverToPageTable.sql` — Adds `cover VARCHAR(512) NULL` to `pages`.

### Tests (`src/test/java/sri/local/smart_notes/` — `122` tests passing)
- `SmartNotesApplicationTests.java`
- `controller/` — `HealthControllerTest.java`, `PageControllerTest.java` (incl. `cover` `200`/`400` `ProblemDetail` & max-length tests), `SearchControllerTest.java`, `TagControllerTest.java`, `TrashControllerTest.java`.
- `service/` — `BlockServiceTest.java`, `PageServiceTest.java` (incl. `cover` preset/trim/blank/unsafe-URL tests), `SearchServiceTest.java`, `TagServiceTest.java`.

---

## 3. Frontend (`frontend/`, Assistant-Authored)

### Core Entry & Styling
- `frontend/index.html` — Loads `Plus Jakarta Sans` & `JetBrains Mono` from Google Fonts and initializes `smartnotes-color-scheme` before first paint.
- `frontend/vite.config.ts` — Dev server on `:5173` proxying `/api` → `http://localhost:8080`.
- `frontend/src/main.ts` — Mounts `App.svelte`.
- `frontend/src/app.css` — Light/Dark `--sn-*` tokens, JetBrains Islands `.sn-island`, `.sn-btn*` chip buttons, `.sn-tree-row`, `.sn-emoji-popover`, `.sn-trash-popover`, `.sn-action-popover`, `.sn-cover-<preset>` Light/Dark gradients + `.sn-cover-popover`, and interactive `.sn-table*` styles.
- `frontend/src/App.svelte` — Thin JetBrains Islands layout shell (`<Sidebar />`, `<PageBreadcrumbs />`, `<PageView />`, `Edited` timestamp + **Export** + Refresh + Close + Theme controls, `Ctrl+\` & `Esc` shortcuts).

### State, API & Utilities (`frontend/src/lib/`)
- `stores/workspace.svelte.ts` — `workspaceStore` (Svelte 5 runes): manages sidebar hover/open popover state (`openPageMenuId`, `trashOpen`), `quickSearchOpen` / `quickSearchMode`, `rootPages`, `nodeStates`, `selectedPage`, `breadcrumbs`, `blocks`, `pageTags`, `userTags`, `childPages`, `savingCover` / `saveCoverError`, `exportingPageId`, `createPage()`, `updateTitle()`, `updateDescription()`, `updateCover()`, `deletePage()`, `exportPage()`, `createBlock()`, `createBlocks()`, `updateBlock()`, `reorderBlocks()`, `deleteBlock()`, and tag actions.
- `theme.svelte.ts` — `themeStore` managing `light`/`dark` override + `prefers-color-scheme` sync.
- `api/health.ts` — `checkBackendHealth()`.
- `api/quote.ts` — `fetchRandomQuote()` (DummyJSON open quotes API with offline fallback).
- `api/pages.ts` — `BlockType` (all `16` backend values), `BlockProperties`, `PageResponse` (incl. `cover`), `ExportedFile`, `parseContentDispositionFileName()`, `WorkspaceGateway`, and `httpWorkspaceGateway` (all pages/blocks/tags/search/trash + `exportPageMarkdown`).
- `utils/pageTitle.ts` — `parsePageTitle()` & `composePageTitle()` (leading emoji grapheme).
- `utils/pageCover.ts` — Exact `6` `COVER_PRESETS`, `isCoverPreset()`, `getCoverPreset()`, `validateCoverUrl()`, `classifyCover()`.
- `utils/inlineFormat.ts` — Inline Markdown parsing/DOM serialization (`**bold**`, `*italic*`, `~~strike~~`, `` `code` ``, `$formula$`), typed block `properties` helpers (`language <= 30`, `alt <= 255`, `title <= 50`, `checked`), `ALLOWED_BLOCK_PROPERTY_KEYS`, `sanitizeBlockPropertiesForType()`, `resolveBlockPropertiesForCommit()`, and `parseCodeBlock(content, properties)` (prefers `properties.language`, unwraps legacy fenced content).
- `utils/codeHighlight.ts` — Zero-dependency syntax tokenizer for `CODE` blocks.
- `utils/tableModel.ts` — Pure GFM table parser/serializer (`|` ↔ `\|`, `\n` ↔ `<br>`), `TableProperties` (`columnWidths`, `rowHeights`, `hasHeaderRow`), `MAX_TABLE_COLUMNS = 20`, `MAX_TABLE_ROWS = 20`, `clampTableModel()`, and aligned/capped add/remove row/col mutations.
- `utils/markdownBlocks.ts` — `parseMarkdownToBlocks()` (maps pasted Markdown to all native block types: `H1`–`H6`, `TODO`, `BULLETED_LIST`, `NUMBERED_LIST`, `QUOTE`, `CODE` with clamped `properties.language`, `DIVIDER`, `TABLE` reusing `tableModel.ts` with `20×20` clamping, `IMAGE` with clamped `properties.alt`, `TEXT`).
- `utils/slashCommand.ts` — All `16` `BLOCK_TYPE_LABELS` / `SLASH_COMMANDS` with descriptions & search keywords, plus shared `isRichTextBlockType()`.
- `utils/commitGuard.ts` — Synchronous commit lifecycle guard preventing `Enter` + unmount `onblur` duplicate block creation.
- `utils/searchHighlight.ts` — Safe declarative snippet centering & keyword highlighting.

### Components (`frontend/src/lib/components/`)
- `sidebar/`
  - `Sidebar.svelte` — `68px` folded rail expanding to `272px` hover drawer (stays open while `trashOpen` or `openPageMenuId !== null`), Search button, `+` / refresh, recursive page tree, and bottom `Trash` popover trigger.
  - `SidebarTreeItem.svelte` — Recursive lazy-expanding tree node with leading emoji/`FileText`, title, hover `+` (add subpage), and **`...` (`MoreHorizontal`)** native `popover="auto"` action menu (**Export** + **Delete**, ready for future **Import**).
  - `TrashPopover.svelte` — Compact top-layer `popover="auto"` listing soft-deleted trash-root pages with pagination and `Restore` action.
- `pages/`
  - `PageView.svelte` — Full-width cover banner (`preset:*` gradient or `http(s)` `<img>` with `onerror` fallback) + `Add cover` / `Change cover` / `Remove` (`<CoverPickerPopover />`), clickable emoji icon, `<InlineTextField />` title & description, `<PageTags />`, block editor/list, dynamic empty ghost-block slots, and bottom collapsible `Pages` sub-page list.
  - `CoverPickerPopover.svelte` — Native `popover="auto"` dropdown with `6` preset swatches, custom URL **Preview-Before-Save** (`Apply cover` enabled only after `<img>` `onload`; editing resets preview), and `Remove`.
  - `EmptyHomeQuote.svelte` — Empty-state home screen with quote, `New page`, and `New quote` actions.
  - `QuickSearchModal.svelte` — Unified global search native `<dialog>` (double-press `Shift` or `Cmd/Ctrl + K`) with `Full Text` and `Tags` tabs, debounce, highlighted previews, keyboard nav, and jump-to-block highlight.
  - `InlineTextField.svelte` — Reusable click-to-edit inline text field.
  - `PageTags.svelte` — Lazy-loaded page tag chips + tag picker popover.
  - `PageBreadcrumbs.svelte` — Clickable ancestor breadcrumb trail.
  - `EmojiPickerPopover.svelte` — Native `popover="auto"` wrapping `emoji-picker-element` + `Remove` action.
  - `BlockRenderer.svelte` — Renders all `16` block types (`H1`–`H6`, `TEXT`, `BULLETED_LIST`, dynamic `NUMBERED_LIST`, interactive `TODO` checkbox, `QUOTE`, `CALLOUT` with `title`, `CODE` with `properties.language` selector & copy, `DIVIDER`, interactive `<TableBlock />`, `IMAGE` with `properties.alt`), drag-and-drop reorder, sanitized property updates, and paste-to-blocks.
  - `TableBlock.svelte` — Notion-style interactive table with inline `<textarea>` cells, `500ms` debounced save + blur flush, drag-to-resize column widths & row heights (`setPointerCapture`, single `PATCH` on `pointerup`, keyboard `role="separator"` support), add/delete rows & columns (capped at `20×20` with disabled state, `isSaving` guard, snapshot rollback on API error, oversized table warning banner, and live announcements), and `hasHeaderRow` toggle.
  - `BlockEditor.svelte` — Unified block editor with `commitGuard` (no duplicate submit), `/` slash menu, specialized inputs for `CODE` (`language`, `maxlength=30`), `IMAGE` (`alt`, `maxlength=255`), `CALLOUT` (`title`, `maxlength=50`) with accessible character-count hints, `DIVIDER` (`content: '---'`), instant `3×3` `TABLE` creation, cross-type stale property clearing via `resolveBlockPropertiesForCommit()`, and paste splitting.
  - `SlashCommandMenu.svelte` — Keyboard-navigable `/` slash command popover for all `16` block types with Lucide icons.
  - `SelectionFormatMenu.svelte` — Floating right-click inline formatting toolbar (`Bold`, `Italic`, `Strikethrough`, `Inline code`, `Formula`).

### Tests (`frontend/src/` — `10` files, `52` tests passing)
- `lib/api/export.test.ts`, `lib/api/quote.test.ts`, `lib/api/search.test.ts`, `lib/api/trash.test.ts`
- `lib/stores/workspace.test.ts`
- `lib/utils/commitGuard.test.ts`, `lib/utils/pageCover.test.ts`, `lib/utils/richText.test.ts`, `lib/utils/searchHighlight.test.ts`, `lib/utils/tableModel.test.ts`
