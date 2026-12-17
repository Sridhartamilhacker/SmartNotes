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
- `model/`
  - `Page.java` — Entity mapped to `pages` (`id`, `userId`, `parentId`, `title`, `description`, `sortOrder`, `isDeleted`, `createdAt`, `updatedAt`).
  - `Block.java` — Entity mapped to `blocks` (`id`, `pageId`, `parentBlockId`, `type`, `content`, `sortOrder`, `isDeleted`, `createdAt`, `updatedAt`).
  - `BlockType.java` — Enum: `H1`, `H2`, `H3`, `H4`, `H5`, `IMAGE`, `CODE`, `TEXT`.
  - `dto/`
    - `HealthResponse.java`
    - `PageResponse.java` — Record (`id`, `parent_id`, `title`, `sortOrder`, `description`, `createdAt`, `updatedAt`) with `fromEntity(Page)`.
    - `PageCreationRequest.java` — Record (`parentId`, `title`, `description`, `sortOrder`) with `toEntity()`.
    - `PageUpdateRequest.java` — Record (`title`, `description`, `sortOrder`) for partial `PATCH` updates.
    - `BlockResponse.java`
- `repository/`
  - `PageRepository.java` — JPQL `PageResponse` queries + `findByIdAndUserIdAndIsDeletedFalse` + `existsByIdAndUserIdAndIsDeletedFalse`.
  - `BlockRepository.java`
- `service/`
  - `PageService.java` — `findAllRootPagesByUser`, `findAllChildPages`, `createPage`, `updatePageTitle` (with `validateUser(userId)`).
  - `BlockService.java`
- `exception/`
  - `PageNotFoundException.java`
  - `UserNotFoundException.java`

### Resources (`src/main/resources/`)
- `application.yaml` — MariaDB + HikariCP + Flyway + Hibernate `ddl-auto: validate` config.
- `db/migration/V1__InitialSchema.sql` — Creates `pages` and `blocks` tables (`utf8mb4_unicode_ci`).

---

## 3. Frontend (`frontend/`, Assistant-Authored)

### Core Entry & Styling
- `frontend/index.html` — Loads `Plus Jakarta Sans` & `JetBrains Mono` from Google Fonts and initializes `smartnotes-color-scheme` before first paint.
- `frontend/vite.config.ts` — Dev server on `:5173` proxying `/api` → `http://localhost:8080`.
- `frontend/src/main.ts` — Mounts `App.svelte`.
- `frontend/src/app.css` — Tailwind v4 `@theme` (`ink_black`, `prussian_blue`, `dusk_blue`, `dusty_denim`, `alabaster_grey`), `--sn-*` Light/Dark `light-dark()` tokens, JetBrains Islands `.sn-island`, `.sn-btn*` chip buttons, `.sn-tree-row`, and `.sn-emoji-popover` anchor positioning.
- `frontend/src/App.svelte` — Thin JetBrains Islands layout shell (`<Sidebar />`, `<PageBreadcrumbs />`, `<PageView />`, `Edited` timestamp + Refresh/Close/Theme controls, `Ctrl+\` & `Esc` shortcuts).

### State, API & Utilities (`frontend/src/lib/`)
- `stores/workspace.svelte.ts` — `workspaceStore` (Svelte 5 runes): manages `sidebarHoverOpen`, `privateNotesOpen`, `rootPages`, `nodeStates` (lazy-loaded tree), `selectedPage`, `breadcrumbs`, `blocks`, `childPages`, `savingTitle`/`saveTitleError`, and `updateTitle()`.
- `theme.svelte.ts` — `themeStore` managing `light`/`dark` override + `prefers-color-scheme` sync.
- `api/health.ts` — `checkBackendHealth()`.
- `api/pages.ts` — `fetchRootPages`, `fetchChildPages`, `fetchPageBlocks`, `updatePageTitle` (`PATCH`).
- `utils/pageTitle.ts` — `parsePageTitle()` & `composePageTitle()` (splits/combines leading emoji grapheme stored in `page.title`).

### Components (`frontend/src/lib/components/`)
- `sidebar/`
  - `Sidebar.svelte` — `68px` folded rail (`S` logo + `Private Notes` icon) expanding to `272px` hover drawer with the recursive page tree.
  - `SidebarTreeItem.svelte` — Recursive lazy-expanding tree node rendering leading emoji (or `FileText`) + title.
- `pages/`
  - `PageView.svelte` — Single main-editor document view with clickable emoji icon, inline title editing (`Enter`/blur saves, `Escape` cancels), description, blocks, and bottom collapsible `Pages` sub-page list.
  - `PageBreadcrumbs.svelte` — Clickable ancestor breadcrumb trail in the editor top bar.
  - `EmojiPickerPopover.svelte` — Native `popover="auto"` wrapping `emoji-picker-element` + local `emoji-picker-element-data` dataset + **Remove** icon action.
  - `BlockRenderer.svelte` — Renders `H1`–`H5`, `CODE` (with copy button), `IMAGE`, and `TEXT` blocks.
