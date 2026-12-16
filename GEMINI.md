# GEMINI.md — SmartNotes Project Context & Rules

This file preserves persistent context across all chat sessions for the **SmartNotes** project.

---

## 1. Project Identity & Goal
- **Name:** SmartNotes
- **Concept:** A Notion-style block-based notes workspace featuring nested pages, `/` slash-command editing, Markdown import/export, and an AI assistant (RAG Q&A with citations, note summarization, and hybrid keyword + semantic search).
- **Purpose:** Personal resume/portfolio project built incrementally over a **14-day MVP plan** (1 user story per day) to showcase Full-Stack + AI Engineering skills.
- **Working Style:** Move **slowly and deliberately**, one day / one user story at a time.

---

## 2. Code Ownership & Boundaries (Strictly Enforce)
- **`backend/` (User-Authored):**
  - The user writes all backend Java/Spring Boot code themselves to build hands-on mastery.
  - **Do NOT write or generate backend implementation files for the user unless explicitly requested** (e.g., if they ask for code review, debugging help, or a specific snippet). Keep API contracts, Flyway SQL, and guidance clear so the user can implement them.
- **`frontend/` (Assistant-Authored):**
  - The assistant builds and maintains the frontend application step-by-step in sync with the user's backend progress.
  - **No React:** Never use React or React libraries.

---

## 3. Locked Tech Stack & Local Environment
- **Backend (`backend/`):**
  - **Language:** Java JDK 27 (installed locally: `java version "27"`)
  - **Framework:** Spring Boot (with Spring Web, Spring Security, Spring Data JPA, Validation)
  - **Database:** Local MariaDB `12.3.4` (supports native `VECTOR(768)`, `VECTOR INDEX ... DISTANCE=cosine`, and `FULLTEXT`)
  - **Migrations:** Flyway (`classpath:db/migration/V*.sql`; Hibernate `ddl-auto: validate`)
  - **Connection Pooling:** HikariCP
  - **Auth:** Google Sign-In (Google ID Token verified server-side) -> App JWT (`Authorization: Bearer <jwt>`)
- **Frontend (`frontend/`):**
  - **Framework:** Svelte 5 + Vite + TypeScript + Tailwind CSS (Node `v22.23.4`, npm `10.9.9` locally)
- **AI / Embeddings:**
  - **Provider:** Google Gemini API (`768`-dimension embeddings + streaming text generation)

---

## 4. Canonical Documents
- **[PRD.md](./PRD.md):** Executive summary, measurable KPIs, Non-Goals, and the **Day 1 – Day 14** user stories with Acceptance Criteria.
- **[SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md):** 3-tier architecture, Google Sign-In + JWT flow, MariaDB `12.3.4` Flyway schema (`V1`–`V3`), HikariCP configuration, and REST/SSE API contract.

---

## 5. Architecture & Database Guardrails
1. **Auth Deferred to Day 13:** Days 1–12 focus strictly on Notes & AI features with no login wall so testing stays fast. `V1` seeds a local default user (`id = 1`), and `pages.user_id` defaults to `1` until Google Sign-In + JWT is wired on Day 13.
2. **Normalized Ownership (`blocks` -> `page_id` only):** Only `pages` carries `user_id`; `blocks` links solely via `page_id` (`FK -> pages.id`) without a redundant `user_id` column.
3. **Strict Tenant Isolation:** All `pages`, `FULLTEXT`, and `VECTOR` queries scope by `user_id` (default `1` during Days 1–12; JWT `sub` from Day 13 onward).
4. **MariaDB Vector & JPA Separation:** Keep `spring.jpa.hibernate.ddl-auto=validate` and let Flyway own DDL. Query/insert `note_chunks` (`VECTOR(768)`) using `JdbcTemplate` / native SQL (`VEC_FromText`, `VEC_DISTANCE_COSINE`) rather than Hibernate entity mapping.
5. **MariaDB Multi-Tenant Vector Search:** Over-fetch vector candidates in an inner query or apply `user_id` + `is_deleted = FALSE` filtering safely so HNSW top-K does not return empty results across multiple users.
6. **Cost & Latency Guards:** Debounce editor auto-save at `500ms`, use SHA-256 `content_hash` on `pages` to skip unchanged Gemini embedding calls, and rate-limit AI endpoints.
7. **Note on JDK 27 + Spring Boot:** When initializing `backend/`, verify Spring Boot / ASM / ByteBuddy / Lombok compatibility with Java 27 bytecode (use latest Spring Boot 3.5+ / 4.x or configure `--release` / toolchain appropriately if a plugin lacks class-file version 71 support).

---

## 6. Frontend Design System & Single Color Scheme (Strictly Enforce)
- **Single Source of Truth:** All Light and Dark mode colors live in [`frontend/src/app.css`](./frontend/src/app.css) using `color-scheme: light dark`, `light-dark()`, and `prefers-color-scheme` fallbacks.
- **Canonical Color Tokens:**
  - Surfaces & Text: `--sn-bg` (`#ffffff` / `#191919`), `--sn-sidebar` (`#fbfbfa` / `#202020`), `--sn-surface` (`#f7f7f5` / `#252525`), `--sn-hover` (`#efefef` / `#2c2c2c`), `--sn-border` (`#e0e0de` / `#383838`), `--sn-ink` (`#37352f` / `#ebebea`), `--sn-muted` (`#5f5e5b` / `#a6a6a3`).
  - Actions & Status: `--sn-accent` (`#1b6ec2` / `#63a9db`), `--sn-accent-hover` (`#155aa0` / `#7bb8e3`), `--sn-accent-ink` (`#ffffff` / `#0f1720`), `--sn-success` (`#15803d` / `#4ade80`), `--sn-success-surface` (`#f0fdf4` / `#18291f`), `--sn-danger` (`#c9372c` / `#f87171`), `--sn-danger-ink` (`#ffffff` / `#191919`), `--sn-danger-surface` (`#fef2f2` / `#2f1b1b`).
- **Button Consistency Rule:** **Every button** built in future features **must** use the shared button classes in `frontend/src/app.css` (`.sn-btn` + `.sn-btn-primary`, `.sn-btn-secondary`, `.sn-btn-ghost`, `.sn-btn-danger`) and `var(--sn-*)` tokens. **Never** invent new one-off color palettes, hardcoded hex colors, or mismatched Tailwind button colors.
- **Frontend Skill:** Always consult the `modern-web-guidance` skill before implementing new frontend UI components, layouts, dialogs, popovers, forms, or accessibility patterns.

---

## 7. 14-Day Progress Tracker
Update this checklist as each day's user story is completed:

- [x] **Pre-Work:** PRD (`PRD.md`), Tech Stack Lock, System Design & DB Schema (`SYSTEM_DESIGN.md`), `backend/` & `frontend/` folders, `GEMINI.md`
- [x] **Day 1:** Project Foundation & Health Check (`GET /api/health`, Svelte 5 + Tailwind shell)
- [ ] **Day 2:** Private Notes & Nested Page Tree Management (create, rename, nest, soft-delete/restore)
- [ ] **Day 3:** Page Header (`title`, `description`), Cover/Icon & Breadcrumb Navigation
- [ ] **Day 4:** Block-Based Rich Text Editor (8+ core block types, `parent_block_id`, JS `sort_order`)
- [ ] **Day 5:** Slash Command Menu (`/`) & Markdown Shortcuts
- [ ] **Day 6:** Block Reordering, Auto-Save (`500ms`) & Light/Dark Theme
- [ ] **Day 7:** Quick Switcher (`Cmd/Ctrl + K`) & Full-Text Keyword Search
- [ ] **Day 8:** Markdown Export / Import & Seeded Portfolio Demo Notes
- [ ] **Day 9:** Note Chunking & Gemini Vector Embedding Pipeline
- [ ] **Day 10:** AI Semantic Search (MariaDB `VECTOR(768)` + Hybrid RRF)
- [ ] **Day 11:** AI Note Summarization & Inline Writing Actions (SSE)
- [ ] **Day 12:** "Ask My Notes" AI Chat (RAG Q&A with Clickable Citations)
- [ ] **Day 13:** Google Sign-In & JWT Session Persistence
- [ ] **Day 14:** Automated Tests, 30-Query RAG Evaluation, Rate Limiting & Deployment
