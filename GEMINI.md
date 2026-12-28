# GEMINI.md — SmartNotes Project Context & Rules

This file preserves persistent context across all chat sessions for the **SmartNotes** project.

> **New Chat Onboarding Rule:** At the start of every new chat session, **always read [`PROJECT_STRUCTURE.md`](./PROJECT_STRUCTURE.md)** to understand the live folder layout, implemented backend endpoints/DTOs, and frontend stores/components before proposing or writing code. Keep `PROJECT_STRUCTURE.md` updated whenever files, endpoints, or modules are added or reorganized.

---

## 1. Project Identity & Goal
- **Name:** SmartNotes
- **Concept:** A Notion-style block-based notes workspace featuring nested pages, `/` slash-command editing, Markdown import/export, and an AI assistant (RAG Q&A with citations, note summarization, and hybrid keyword + semantic search).
- **Purpose:** Personal resume/portfolio project built incrementally over a **14-day MVP plan** (1 user story per day) to showcase Full-Stack + AI Engineering skills.
- **Working Style:** Move **slowly and deliberately**, one day / one user story at a time.
- **Communication Language:** Always reply in **Tanglish** (Tamil written using the English alphabet), even when the user types in English. Keep technical terms, code snippets, file paths, and identifiers in English as usual.
- **Web Research Rule (Sub-Agent Delegation):** Whenever researching anything on the internet (web searches, online docs, external references), **always spawn a sub-agent** to perform the research and return the findings to the main agent rather than running internet searches directly in the main conversation.
- **Orchestrator & Sub-Agent Workflow Rule:** When syncing or building features across backend and frontend, **delegate to separate sub-agents** — one sub-agent strictly for **backend inspection** (read-only analysis of entities, enums, DTOs, controllers, formatters, and migrations) and a separate sub-agent for **frontend implementation** (editing `frontend/`, running checks/tests). The main agent coordinates both sub-agents, reviews their outputs, and communicates with the user.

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
- **[PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md):** Live codebase map of `backend/` and `frontend/` files, implemented REST endpoints, DTOs, Svelte stores, and components (**read at the start of every session**).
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
  - Palette Scales (`@theme` in `frontend/src/app.css`): `ink_black` (`#0d1b2a`), `prussian_blue` (`#1b263b`), `dusk_blue` (`#415a77`), `dusty_denim` (`#778da9`), `alabaster_grey` (`#e0e1dd`) (`100`–`900`).
  - Typography: `Plus Jakarta Sans` (`--font-sans`) and `JetBrains Mono` (`--font-mono`).
  - Surfaces & Text (Light / Dark, JetBrains Islands layout): `--sn-canvas` (`#c8d1dc` / `#030609`), `--sn-bg` (`#ffffff` / `#161f30`), `--sn-sidebar` (`#f9f9f8` / `#1b263b`), `--sn-surface` (`#f2f3f1` / `#1b263b`), `--sn-elevated` (`#ffffff` / `#161f30`), `--sn-hover` (`#e5e6e3` / `#273647`), `--sn-border` (`#778da9` / `#586f8d`), `--sn-ink` (`#0d1b2a` / `#e0e1dd`), `--sn-muted` (`#415a77` / `#acbacb`).
  - Actions & Status (Light / Dark): `--sn-accent` (`#234870` / `#74a3d4`), `--sn-accent-hover` (`#1b263b` / `#bad1ea`), `--sn-accent-ink` (`#f9f9f8` / `#08111a`), `--sn-chip-bg` (`#e3e8ee` / `#273647`), `--sn-chip-hover` (`#d5dee8` / `#34485f`), `--sn-chip-active-bg` (`#0d1b2a` / `#bad1ea`), `--sn-chip-active-ink` (`#f9f9f8` / `#08111a`), `--sn-success` (`#15803d` / `#4ade80`), `--sn-success-surface` (`#f0fdf4` / `#132a1f`), `--sn-danger` (`#b91c1c` / `#fca5a5`), `--sn-danger-ink` (`#ffffff` / `#08111a`), `--sn-danger-surface` (`#fef2f2` / `#2c1317`).
- **Button Consistency Rule:** **Every button** built in future features **must** use the shared button classes in `frontend/src/app.css` (`.sn-btn` + `.sn-btn-primary`, `.sn-btn-secondary`, `.sn-btn-ghost`, `.sn-btn-danger`) and `var(--sn-*)` tokens. **Never** invent new one-off color palettes, hardcoded hex colors, or mismatched Tailwind button colors.
- **Frontend Skill:** Always consult the `modern-web-guidance` skill before implementing new frontend UI components, layouts, dialogs, popovers, forms, or accessibility patterns.

---

## 7. 14-Day Progress Tracker
Update this checklist as each day's user story is completed:

- [x] **Pre-Work:** PRD (`PRD.md`), Tech Stack Lock, System Design & DB Schema (`SYSTEM_DESIGN.md`), `backend/` & `frontend/` folders, `GEMINI.md`
- [x] **Day 1:** Project Foundation & Health Check (`GET /api/health`, Svelte 5 + Tailwind shell)
- [x] **Day 2:** Private Notes & Nested Page Tree Management (create, rename, nest, soft-delete, trash view & restore)
- [x] **Day 3:** Page Header (`title`, `description`), Cover/Icon & Breadcrumb Navigation (`V6` `pages.cover`, `6` presets + validated URL with preview-before-save)
- [x] **Day 4:** Block-Based Rich Text Editor (all `16` backend `BlockType` values, `properties` JSON (`V5`), interactive `TABLE` with resize/add/delete, `TODO`, `CALLOUT`, `DIVIDER`, `parent_block_id`)
- [x] **Day 5:** Slash Command Menu (`/`) & Markdown Shortcuts (all `16` block types + paste-to-blocks + inline rich-text formatting)
- [ ] **Day 6:** Block Reordering, Auto-Save (`500ms`) & Light/Dark Theme *(done: drag-and-drop reorder, Light/Dark theme, `500ms` table auto-save; remaining: `Alt/Opt + Up/Down` keyboard block reorder & global editor save indicator)*
- [x] **Day 7:** Quick Switcher (`Cmd/Ctrl + K` / double-`Shift`) & Full-Text Keyword Search (`V4` `FULLTEXT` + Tags search + highlighted jump-to-block)
- [ ] **Day 8:** Markdown Export / Import & Seeded Portfolio Demo Notes *(done: single-page `.md` export backend + top-bar & sidebar `...` menu buttons, `BlockPropertiesValidation` backend + frontend sync; remaining: child-page/ZIP export, Markdown `.md` import, and `5+` interconnected demo seed pages)*
- [ ] **Day 9:** Note Chunking & Gemini Vector Embedding Pipeline
- [ ] **Day 10:** AI Semantic Search (MariaDB `VECTOR(768)` + Hybrid RRF)
- [ ] **Day 11:** AI Note Summarization & Inline Writing Actions (SSE)
- [ ] **Day 12:** "Ask My Notes" AI Chat (RAG Q&A with Clickable Citations)
- [ ] **Day 13:** Google Sign-In & JWT Session Persistence
- [ ] **Day 14:** Automated Tests, 30-Query RAG Evaluation, Rate Limiting & Deployment
