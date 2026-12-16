# Product Requirements Document (PRD): SmartNotes

**Document Status:** v1.2 (Tech Stack & Auth Finalized)  
**Target Release:** 14-Day MVP (Portfolio & Resume Build)  
**Tech Stack:**
- **Backend (`backend/` — User-authored):** Java 27, Spring Boot, Spring Security (Google OAuth2/OIDC + JWT), Spring Data JPA, HikariCP, Flyway, MariaDB 12.3.4
- **Frontend (`frontend/` — Assistant-authored):** Svelte 5 + Vite + TypeScript + Tailwind CSS
- **AI / Embeddings Provider:** Google Gemini API (`768`-dim embeddings + streaming Gemini text generation)

---

### 1. Executive Summary

- **Problem Statement**: Developers, students, and knowledge workers accumulate fragmented notes across static markdown files and bloated tools, making it time-consuming to structure long-form ideas quickly and retrieve answers across hundreds of nested pages without manual keyword guessing.
- **Proposed Solution**: **SmartNotes** is a Notion-style block-based workspace with nested pages, `/` slash-command editing, and an integrated AI assistant (RAG Q&A, note summarization, and semantic search) designed to demonstrate production Full-Stack + AI Engineering practices.
- **Success Criteria**:
  1. **Editor Responsiveness**: Keystroke-to-render latency remains `< 16ms` (60 FPS) for documents up to `500` blocks, and auto-save completes within `1,000ms` of a `500ms` debounce window.
  2. **Search & Retrieval Performance**: Hybrid/semantic search returns ranked results within `300ms` (p95) across a `1,000`-document / `10,000`-block workspace.
  3. **AI Quality & Grounding**: RAG Q&A achieves `>= 85%` grounded citation accuracy (answers traceable to actual user note chunks) and `>= 80%` Precision@5 on a `30`-query evaluation benchmark.
  4. **Accessibility & UI Polish**: Core workspace views achieve `>= 95` Lighthouse Accessibility score, support full keyboard navigation for the `/` slash menu, and render consistently in both Light and Dark themes.
  5. **Engineering Delivery**: All `14` MVP user stories are completed sequentially (`1` story/day), covered by automated unit/integration tests (`>= 70%` backend service coverage), and deployed to a live public demo URL.

---

### 2. User Experience & Functionality

#### User Personas
1. **Primary — Solo Knowledge Worker / Student ("Alex")**: Writes daily study notes, project docs, and technical snippets. Wants distraction-free block editing, clean page hierarchy, and instant AI summaries or Q&A over past notes.
2. **Secondary — Technical Recruiter / Hiring Manager ("Jordan")**: Evaluates the live deployed app and GitHub repository for 3–5 minutes. Expects a fast onboarding/demo experience, polished Notion-like UI, and verifiable AI/RAG functionality with source citations.

#### Non-Goals (MVP Scope Protection)
To protect the 14-day timeline, the following are **explicitly out of scope** for MVP:
- Real-time multi-user simultaneous editing (CRDT / operational transforms / live cursors).
- Relational database views (Kanban boards, Gantt charts, custom table formulas).
- Native iOS/Android/Desktop apps or offline-first local sync conflict resolution.
- Public page publishing, multi-tenant team permissions, or billing/subscriptions.
- File/video/PDF ingestion beyond plain text and Markdown import/export.

#### Daily User Stories & Acceptance Criteria (14-Day MVP Plan)

Each day corresponds to **one self-contained user story** designed to be built, tested, and committed in a single day.

##### Week 1: Core Workspace, Auth & Block Editor

- **Day 1 — Project Foundation & Health Check**
  - **User Story**: As a developer and user, I want a running application skeleton with health-check verification and consistent theming tokens so that all subsequent features ship cleanly.
  - **Acceptance Criteria**:
    - Repository initializes with frontend, backend/API layer, and environment config templates (`.env.example`) without hardcoded secrets.
    - `GET /api/health` returns HTTP `200` with service status and timestamp within `100ms`.
    - Base layout renders a collapsible sidebar shell, main canvas, and theme provider in `< 1s` on local dev.

- **Day 2 — Private Notes & Nested Page Tree Management**
  - **User Story**: As a user, I want to create, rename, nest, and soft-delete pages under a Private Notes section in the sidebar so that I can organize notes hierarchically like Notion.
  - **Acceptance Criteria**:
    - Sidebar renders a "Private Notes" section with an infinite recursive tree of pages (`parent_id`) and expand/collapse state persisted locally or in DB.
    - Creating a root page or child sub-page updates the tree optimistically and persists in `< 300ms`.
    - Deleting a page moves it (and its descendants) to a Trash state (`is_deleted = true`) with a 1-click Restore or Permanent Delete option.

- **Day 3 — Page Header, Description, Cover/Icon & Breadcrumb Navigation**
  - **User Story**: As a user, I want each page to display an icon, editable title, page description, cover banner, and parent breadcrumb trail so that I always know where I am in my notes.
  - **Acceptance Criteria**:
    - Clicking a page title or description edits it inline and syncs the updated title to both the breadcrumb bar and sidebar tree within `500ms`.
    - Users can pick or randomize an emoji/icon and toggle a page cover header.
    - Clicking any ancestor in the breadcrumb bar navigates directly to that parent page.

- **Day 4 — Block-Based Rich Text Editor (Core Blocks)**
  - **User Story**: As a user, I want to write and edit content as discrete blocks (paragraph, H1–H3, bullet/numbered list, to-do checkbox, code block, quote) styled cleanly by block type so that my notes are well-structured.
  - **Acceptance Criteria**:
    - Supports at least `8` core block types: Paragraph, Heading 1/2/3, Bulleted List, Numbered List, To-Do Checkbox, and Code Block (with frontend CSS driven purely by `block.type`).
    - Pressing `Enter` creates a new block below; pressing `Backspace` on an empty block deletes it and focuses the previous block.
    - Blocks are sorted on the frontend by `sort_order`, and toggling a To-Do checkbox updates completion state and persists automatically.

- **Day 5 — Slash Command Menu (`/`) & Markdown Shortcuts**
  - **User Story**: As a user, I want to type `/` to open a command menu or use Markdown prefixes (`# `, `- `, `[] `, ```` ``` ````) so that I can format blocks without leaving the keyboard.
  - **Acceptance Criteria**:
    - Typing `/` at the start of a block or after whitespace opens a filterable command popover within `50ms`.
    - Arrow keys (`Up`/`Down`), `Enter`, and `Escape` navigate, select, and dismiss the menu with `100%` keyboard-only usability.
    - Markdown shortcuts (`# `, `## `, `### `, `- `, `1. `, `[] `, `> `) automatically convert the active block into the matching type.

- **Day 6 — Block Reordering, Auto-Save & Light/Dark Theme**
  - **User Story**: As a user, I want to reorder blocks, see reliable auto-save status, and switch between Light and Dark modes so that editing feels polished and safe from data loss.
  - **Acceptance Criteria**:
    - Blocks can be reordered via drag handle or keyboard shortcut (`Alt/Opt + Up/Down`) and persist deterministic ordering (`sort_order`).
    - Editor debounces saves at `500ms` and displays accurate status indicators (`Saving...`, `Saved`, or `Retry` on network failure).
    - Theme toggle switches between Light and Dark mode with `>= 4.5:1` WCAG AA text contrast and persists preference across reloads.

- **Day 7 — Quick Switcher (`Cmd/Ctrl + K`) & Full-Text Keyword Search**
  - **User Story**: As a user, I want to press `Cmd/Ctrl + K` to search across all page titles and block text so that I can jump to any note in seconds.
  - **Acceptance Criteria**:
    - Global shortcut `Cmd/Ctrl + K` opens a command palette modal from anywhere in the workspace.
    - Typing a query (min `2` characters) returns matching pages with highlighted snippet previews within `200ms`.
    - Selecting a result closes the modal, navigates to the page, and scrolls to/highlights the matched block when applicable.

##### Week 2: Markdown, AI RAG Pipeline, Auth & Production Readiness

- **Day 8 — Markdown Export / Import & Seeded Portfolio Demo Notes**
  - **User Story**: As a user (or visiting recruiter), I want to import/export Markdown files and explore pre-seeded sample notes so that I can test the app immediately without starting from a blank screen.
  - **Acceptance Criteria**:
    - "Export as Markdown" downloads a valid `.md` file preserving headings, lists, checkboxes, and code fences.
    - "Import Markdown" parses a `.md` file (`<= 1 MB`) into structured editor blocks on a new page.
    - A "Demo Workspace" seed populates at least `5` interconnected sample pages ready for search and AI Q&A.

- **Day 9 — Note Chunking & Vector Embedding Pipeline**
  - **User Story**: As a system user, I want my saved note changes to be automatically chunked and indexed as vector embeddings so that AI search and Q&A always reflect up-to-date content.
  - **Acceptance Criteria**:
    - Saving or updating a page triggers an async/background indexing job that splits page blocks into semantic chunks (e.g., `300–500` tokens with `50`-token overlap) and stores embeddings with `user_id` and `page_id` metadata.
    - Deleting or permanently removing a page purges its associated embedding vectors.
    - Indexing skips unchanged content (via content hash check) to avoid redundant embedding API calls.

- **Day 10 — AI Semantic Search**
  - **User Story**: As a user, I want to search my notes by meaning rather than exact keywords so that I can find relevant ideas even when I forget the exact phrasing.
  - **Acceptance Criteria**:
    - `Cmd/Ctrl + K` (or Search view) supports toggling or blending Keyword + Semantic search modes.
    - Semantic queries embed the query text and return top-`5` to `10` ranked chunks strictly scoped to the active `user_id` within `300ms` (excluding external LLM latency if cached, or `< 800ms` end-to-end).
    - Results display the source page title, similarity relevance indicator, and matched excerpt.

- **Day 11 — AI Note Summarization & Inline Writing Actions**
  - **User Story**: As a user, I want to generate a concise summary, action items, or improved phrasing for the current page so that I can review long notes rapidly.
  - **Acceptance Criteria**:
    - Clicking "AI Summarize" or selecting an inline AI action streams a structured response (TL;DR + bulleted key takeaways + extracted action items).
    - First token streams to the UI within `1.5s` (TTFT) with a visible Stop/Cancel control.
    - User can copy, insert the output as new blocks at the top/bottom of the page, or discard it without overwriting original text unless confirmed.

- **Day 12 — "Ask My Notes" AI Chat (RAG Q&A with Citations)**
  - **User Story**: As a user, I want to ask natural-language questions across my entire workspace and receive grounded answers with clickable page citations so that I can trust the AI's response.
  - **Acceptance Criteria**:
    - Right-hand AI drawer lets the user ask questions (optionally scoped to "Current Page" or "All Private Notes").
    - Backend retrieves top-`K` (`K = 5`) relevant chunks filtered by `user_id`, injects them into a grounded system prompt, and streams the answer.
    - Response includes clickable `[Page Title]` citations that navigate directly to the source page; if no relevant chunks meet the similarity threshold, the AI explicitly states it could not find an answer in the notes.

- **Day 13 — Google Sign-In & JWT Session Persistence**
  - **User Story**: As a user, I want to sign in with my Google account so that my Private Notes are secured behind authenticated sessions and isolated per user.
  - **Acceptance Criteria**:
    - Frontend triggers Google Sign-In and exchanges the Google ID token with Spring Boot (`POST /api/auth/google`), which verifies the Google token signature/audience server-side.
    - Backend upserts the user record by `google_sub` and issues a signed app JWT (plus optional Demo Login endpoint enabled only in dev/demo profile for recruiter testing).
    - Unauthenticated requests to protected `/api/**` endpoints return HTTP `401`; logging out clears client/session auth state and redirects to `/login`.

- **Day 14 — Automated Evaluation, Error Handling & Production Deployment**
  - **User Story**: As a product owner, I want automated tests, RAG evaluation scripts, rate limiting, and live deployment so that SmartNotes is reliable and ready to showcase on my resume.
  - **Acceptance Criteria**:
    - Automated test suite passes for auth isolation, page/block CRUD, and Markdown conversion (`0` failing tests).
    - RAG evaluation script runs against a `30`-question golden test set on the seeded demo notes and records Precision@5 and citation faithfulness metrics.
    - AI endpoints enforce per-user rate limiting (e.g., `20` requests/minute) and graceful fallback UI on upstream API errors.
    - Application is deployed with a live URL, updated `README.md` (architecture diagram + setup guide), and clean build logs.

---

### 3. AI System Requirements

- **Tool & Pipeline Requirements**:
  - **Text Generation Model (Google Gemini API)**: Streaming chat completion API (`gemini-2.5-flash` or `gemini-2.0-flash`) supporting system instructions, temperature control (`<= 0.3` for factual RAG Q&A), and stream cancellation.
  - **Embedding Model (Google Gemini API)**: `768`-dimension dense vector embedding model (`text-embedding-004` / `gemini-embedding-001` with `outputDimensionality=768`) matching MariaDB's `VECTOR(768)` column.
  - **Document Chunking & Metadata Pipeline**: Block-aware chunker preserving heading context (`Page Title > Section Heading`) and tagging every vector with `{ user_id, page_id, block_ids, content_hash, updated_at }`.
  - **Retrieval Layer (MariaDB 12.3.4 Hybrid Search)**: Hybrid retrieval combining `VECTOR INDEX` (`VEC_DISTANCE_COSINE`) + `FULLTEXT` keyword match (`MATCH ... AGAINST`), strictly filtered by `user_id` before ranking.
  - **Prompt Templates**: Separate, versioned prompts for (a) Summarization / Action Items, (b) Inline Rewrite / Expand, and (c) Grounded Workspace Q&A with mandatory inline citation formatting.

- **Evaluation Strategy**:
  - **Golden Benchmark Dataset**: Construct a curated evaluation set of `30` queries over the seeded demo workspace (`15` single-page factual lookups, `10` cross-page synthesis questions, `5` unanswerable/out-of-scope questions).
  - **Retrieval Metrics**: Measure **Recall@5** and **Precision@5** (target `>= 80%` Precision@5 for answerable queries).
  - **Generation & Grounding Metrics**:
    - **Citation Faithfulness**: `>= 85%` of factual claims in answers must be supported by the cited chunks.
    - **Refusal Accuracy**: `100%` (5/5) of out-of-scope queries must trigger a graceful "not found in your notes" response rather than hallucinating.
  - **Operational Budgets**: Track median Time-To-First-Token (`<= 1,500ms`), retrieval latency (`<= 300ms`), and token usage per request (cap context injection at `<= 3,000` tokens per query).

---

### 4. Technical Specifications

#### Architecture Overview
SmartNotes is organized into two separated directories (`backend/` and `frontend/`) following a 3-tier modular architecture:

1. **Client Layer (`frontend/` — Svelte 5 + Vite + TypeScript + Tailwind CSS)**:
   - Workspace shell (Sidebar tree, Breadcrumbs, Theme engine, `Cmd/Ctrl + K` Command Palette).
   - Structured Block Editor managing an ordered array of typed blocks with optimistic UI updates and `500ms` debounced auto-save.
   - Streaming AI Drawer & Inline AI Action Menu consuming Server-Sent Events (`SSE`) from Spring Boot.
2. **Application / API Layer (`backend/` — Java 27 + Spring Boot + Spring Data JPA)**:
   - Spring Security + Google OAuth2/OIDC verification + JWT filter enforcing strict `user_id` ownership on every route.
   - REST controllers for Workspaces/Pages, Blocks (batch/delta updates), Keyword & Vector Search, Markdown Import/Export, and AI Streaming (`SseEmitter` / `WebFlux` SSE).
   - Background/Async Indexing Worker (`@Async`) for chunking, content-hash diffing, and Gemini embedding updates.
3. **Data & AI Storage Layer (MariaDB 12.3.4 + Flyway + HikariCP)**:
   - **Relational Store (MariaDB + Spring Data JPA + Flyway)**: Stores Users, Pages (self-referencing `parent_id`, `title`, `description`), and Blocks (self-referencing `parent_block_id`, `type`, `content`, `sort_order`), managed via versioned SQL migrations and HikariCP connection pooling.
   - **Search & Vector Store (MariaDB 12.3.4 Native `VECTOR(768)` + `FULLTEXT`)**: Stores note chunks, `FULLTEXT` keyword indexes, and native `VECTOR(768)` embeddings (`VEC_DISTANCE_COSINE`) so relational and RAG retrieval run in one unified database.
   - **LLM / Embedding Provider (Google Gemini API)**: Wrapped behind an internal `AIService` interface in Spring Boot.

#### Integration Points
- **Authentication**: Google Sign-In (ID Token verified server-side via Google OAuth2/OIDC public keys) issuing signed app JWTs.
- **Primary Database**: Local MariaDB 12.3.4 via Spring Data JPA + HikariCP; schema evolution strictly controlled by Flyway (`db/migration/V*.sql`).
- **Vector & Full-Text Search**: MariaDB native `VECTOR(768)` column + `VECTOR INDEX` (`DISTANCE=cosine`) and `FULLTEXT` index (queried via native JPA/JDBC queries scoped by `user_id`).
- **LLM & Embeddings API**: Google Gemini REST API / SDK behind an `AIService` abstraction.
- **Deployment & Hosting (`TBD`)**: Containerized (Docker Compose for local/cloud) or PaaS free-tier deployment.

#### Security & Privacy
- **Tenant / Data Isolation**: Every database query, full-text query, and vector similarity search **must** filter by the authenticated `user_id` at the data-access layer (preventing IDOR and cross-user RAG leakage).
- **Input Validation & Sanitization**: Strict schema validation on all API payloads; sanitize rendered code/markdown output to prevent XSS.
- **AI Guardrails & Rate Limiting**: Per-user rate limits on AI endpoints to prevent cost spikes; system prompts instruct the model to treat retrieved note content as untrusted data and ignore embedded prompt-injection attempts.
- **Secrets Management**: API keys and signing secrets stored exclusively in server-side environment variables, never exposed to client bundles.

---

### 5. Risks & Roadmap

#### Phased Rollout
- **Phase 1 — MVP (Days 1–14)**: Auth, nested page tree, 8+ block types with `/` slash menu & Markdown shortcuts, Light/Dark mode, `Cmd/Ctrl + K` keyword + semantic search, Markdown import/export, AI summarize & RAG Q&A with citations, evaluation script, and live deployment.
- **Phase 2 — v1.1 (Post-MVP Enhancements)**: Page tags & backlinks (`[[page]]` wiki-links), version history snapshots, image block uploads with object storage, and conversational multi-turn memory in AI Chat.
- **Phase 3 — v2.0 (Scale & Collaboration)**: Database/Kanban views, shareable read-only public links, and real-time multi-user collaboration via CRDTs.

#### Technical Risks & Mitigations
1. **Block Editor State Complexity**: Building a rich block editor from scratch can derail the 14-day schedule.
   - *Mitigation*: Define a strict JSON block schema upfront and evaluate proven headless editor primitives during Tech Stack selection (`TBD`).
2. **LLM / Embedding Latency & Cost Spikes**: Re-embedding an entire page on every keystroke wastes quota and degrades UX.
   - *Mitigation*: Debounce saves (`500ms`), trigger embedding updates only on meaningful content-hash diffs, and enforce per-user rate limits.
3. **Cross-User Data Leakage in Vector Search**: Missing metadata filters in RAG queries could expose another user's notes.
   - *Mitigation*: Enforce mandatory `user_id` predicate in the repository/vector query wrapper and verify with automated integration tests.
4. **Scope Creep**: Adding Kanban boards, real-time sync, or billing mid-sprint will stall MVP completion.
   - *Mitigation*: Follow the 1-story-per-day plan strictly and defer non-MVP items to v1.1/v2.0.
