# System Design & Database Schema: SmartNotes

**Tech Stack Locked:**
- **Backend (`backend/` — User-authored):** Java 27, Spring Boot 3.x / 4.x, Spring Security (Google Sign-In ID Token verification + JWT), Spring Data JPA, HikariCP, Flyway, MariaDB 12.3.4
- **Frontend (`frontend/` — Assistant-authored):** Svelte 5, Vite, TypeScript, Tailwind CSS
- **AI & Embeddings:** Google Gemini API (`gemini-2.5-flash` / `gemini-2.0-flash` + `768`-dim embeddings)

---

## 1. High-Level Architecture

```text
+-----------------------------------+        HTTPS / JSON & SSE         +----------------------------------------+
|  frontend/ (Svelte 5 + Vite + TS) | <-------------------------------> |  backend/ (Spring Boot / Java 27)      |
|                                   |   Authorization: Bearer <JWT>     |                                        |
|  - Google Sign-In Button (GSI)    |                                   |  - Security: Google ID Token -> JWT    |
|  - Private Notes Tree (Sidebar)   |                                   |  - Controllers: Pages, Blocks, Search  |
|  - Block Editor (CSS by type,     |                                   |  - Markdown Import / Export Service    |
|    JS-sorted by sort_order)       |                                   |  - @Async Chunking & Embedding Worker  |
|  - Cmd+K Search Palette           |                                   |  - AI Service (SSE Streaming)          |
|  - AI Summary & RAG Chat Drawer   |                                   |                                        |
+-----------------------------------+                                   +-------------------+--------------------+
                                                                                            |
                                                                       HikariCP Pool        |   Spring Data JPA +
                                                                       (Flyway Migrations)  |   JdbcTemplate (VECTOR)
                                                                                            v
                                                                        +----------------------------------------+
                                                                        |  MariaDB 12.3.4 (Local / Docker)       |
                                                                        |                                        |
                                                                        |  - users, pages, blocks                |
                                                                        |  - note_chunks (FULLTEXT + VECTOR(768))|
                                                                        |  - ai_messages                         |
                                                                        +----------------------------------------+
                                                                                            ^
                                                                                            | REST (API Key server-side)
                                                                                            v
                                                                        +----------------------------------------+
                                                                        |  Google Gemini API                     |
                                                                        |  - Embeddings (768 dims)               |
                                                                        |  - Streaming Chat Completions          |
                                                                        +----------------------------------------+
```

---

## 2. Authentication Plan (Deferred to Day 13 for Frictionless Testing)

To keep early development and testing fast (`Days 1–12`), **authentication is intentionally deferred until Day 13** after the core notes and AI features are working:

- **During Days 1–12 (Local Single-User Mode):**
  - `V1__init_core_schema.sql` seeds a default local user (`id = 1`, `email = 'local@smartnotes.dev'`).
  - Spring Boot does **not** enforce login/JWT gates yet; a simple helper (e.g., `CurrentUser.DEFAULT_USER_ID = 1L`) supplies `user_id` when reading/writing `pages`.
  - Every `page` still stores `user_id = 1`, so **no schema rewrite is needed** when Google Sign-In is enabled on Day 13.
- **On Day 13 (Google Sign-In + JWT Activation):**
  1. **Client (`frontend/`)**: Loads Google Identity Services (GSI) button; Google returns a signed `id_token`.
  2. **Exchange (`POST /api/auth/google`)**: Frontend sends `{ "idToken": "<google_id_token>" }` to Spring Boot.
  3. **Server Verification (`backend/`)**: Verifies Google `id_token` signature, expiration, issuer (`accounts.google.com`), and audience (`GOOGLE_CLIENT_ID`), upserts `users` by `google_sub`, and mints a SmartNotes App JWT (`sub = user.id`).
  4. **Authenticated Requests**: Frontend attaches `Authorization: Bearer <app_jwt>`, and Spring Security's `JwtAuthFilter` replaces `DEFAULT_USER_ID` with the authenticated `user_id`.
  5. **Portfolio Demo Mode (Optional Dev Profile)**: `POST /api/auth/demo` (when `app.demo.enabled=true`) lets recruiters explore seeded notes in 1 click.

---

## 3. MariaDB 12.3.4 Database Schema & Flyway Plan

### Entity Relationship Overview

```text
users (1) ──────< pages (N) ──< self-ref parent_id (infinite Private Notes nesting)
  │                   │
  │                   ├───< blocks (N) ──< self-ref parent_block_id (linked via page_id only)
  │                   │
  │                   ▼ (async chunking)
  ├──────────────< note_chunks (N)  [VECTOR(768) + FULLTEXT]
  │
  └──────────────< ai_messages (N)
```

### Finalized Schema Decisions
- **`BIGINT AUTO_INCREMENT` Primary Keys**: Fast, compact InnoDB clustered primary keys across `users`, `pages`, `blocks`, `note_chunks`, and `ai_messages`.
- **"Private Notes" via `pages` Self-Referencing Tree**: Root pages (`parent_id IS NULL`) belonging to `user_id` appear directly under **Private Notes** in the sidebar, and any page can nest infinite child pages (`parent_id = parent.id`).
- **Normalized Ownership (`blocks` links only via `page_id`)**: Only `pages` carries `user_id`. `blocks` belongs strictly to a `page_id` (no redundant `user_id` column on `blocks`), because accessing blocks always resolves through a page owned by the user.
- **Page Metadata**: `pages` stores `title` (single canonical title for sidebar & header), `description` (shown at the top of the page), plus optional `icon`, `cover_url`, `is_deleted`, and `content_hash`.
- **Frontend-Owned Styling (No Backend `styles` Column)**: `blocks` stores only the semantic `type` (`paragraph`, `heading_1`, `heading_2`, `heading_3`, `bulleted_list`, `numbered_list`, `todo`, `code`, `quote`, `divider`) and `content` (plus optional non-CSS `properties` JSON like `{"checked": true}` or `{"language": "java"}`). The Svelte + Tailwind frontend applies all CSS styling based on `block.type`.
- **Nested Blocks (`parent_block_id`)**: `blocks` supports self-referencing `parent_block_id` for indented/nested blocks (e.g., nested bullet items or toggle children).
- **Frontend-Driven Ordering (`sort_order INT`)**: Each block persists an integer `sort_order` in MariaDB; the backend returns the page's blocks as stored, and JavaScript/TypeScript on the frontend sorts blocks by `sort_order` before rendering.

---

### Flyway Migration Blueprint

#### `V1__init_core_schema.sql` (Days 1–3: Users & Private Notes Pages)

```sql
CREATE TABLE users (
    id               BIGINT       NOT NULL AUTO_INCREMENT,
    google_sub       VARCHAR(255) NOT NULL,
    email            VARCHAR(255) NOT NULL,
    display_name     VARCHAR(150) NOT NULL,
    avatar_url       VARCHAR(512) NULL,
    theme_preference VARCHAR(16)  NOT NULL DEFAULT 'system',
    created_at       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    UNIQUE KEY uk_users_google_sub (google_sub),
    UNIQUE KEY uk_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed default local user (id = 1) for frictionless testing during Days 1-12 before Google Auth (Day 13)
INSERT INTO users (id, google_sub, email, display_name)
VALUES (1, 'local-dev-user', 'local@smartnotes.dev', 'Local User');

CREATE TABLE pages (
    id           BIGINT       NOT NULL AUTO_INCREMENT,
    user_id      BIGINT       NOT NULL DEFAULT 1,
    parent_id    BIGINT       NULL,
    title        VARCHAR(255) NOT NULL DEFAULT 'Untitled',
    description  TEXT         NULL,
    icon         VARCHAR(32)  NULL,
    cover_url    VARCHAR(512) NULL,
    sort_order   INT          NOT NULL DEFAULT 1000,
    is_favorite  BOOLEAN      NOT NULL DEFAULT FALSE,
    is_deleted   BOOLEAN      NOT NULL DEFAULT FALSE,
    deleted_at   TIMESTAMP(3) NULL,
    content_hash CHAR(64)     NULL,
    created_at   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_pages_tree (user_id, is_deleted, parent_id, sort_order),
    KEY idx_pages_parent (parent_id),
    CONSTRAINT fk_pages_user   FOREIGN KEY (user_id)   REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_pages_parent FOREIGN KEY (parent_id) REFERENCES pages (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

#### `V2__create_blocks_table.sql` (Days 4–7: Block Editor & Full-Text Keyword Search)

```sql
CREATE TABLE blocks (
    id              BIGINT      NOT NULL AUTO_INCREMENT,
    page_id         BIGINT      NOT NULL,
    parent_block_id BIGINT      NULL,
    type            VARCHAR(32) NOT NULL,
    content         TEXT        NOT NULL,
    properties      LONGTEXT    NULL CHECK (properties IS NULL OR JSON_VALID(properties)),
    sort_order      INT         NOT NULL DEFAULT 1000,
    created_at      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    updated_at      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_blocks_page (page_id, sort_order),
    KEY idx_blocks_parent (parent_block_id),
    FULLTEXT KEY ft_blocks_content (content),
    CONSTRAINT fk_blocks_page   FOREIGN KEY (page_id)         REFERENCES pages (id)  ON DELETE CASCADE,
    CONSTRAINT fk_blocks_parent FOREIGN KEY (parent_block_id) REFERENCES blocks (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Supported `blocks.type` values (MVP):**
`paragraph`, `heading_1`, `heading_2`, `heading_3`, `bulleted_list`, `numbered_list`, `todo`, `code`, `quote`, `divider`

**Example `blocks.properties` JSON payloads (state only — never CSS):**
- `todo`: `{"checked": true}`
- `code`: `{"language": "java"}`

#### `V3__create_note_chunks_and_ai_messages.sql` (Days 10–13: Vector Embeddings & RAG Chat)

```sql
CREATE TABLE note_chunks (
    id              BIGINT       NOT NULL AUTO_INCREMENT,
    page_id         BIGINT       NOT NULL,
    user_id         BIGINT       NOT NULL,
    chunk_index     INT          NOT NULL,
    heading_context VARCHAR(255) NULL,
    chunk_text      TEXT         NOT NULL,
    block_ids       LONGTEXT     NULL CHECK (block_ids IS NULL OR JSON_VALID(block_ids)),
    content_hash    CHAR(64)     NOT NULL,
    embedding       VECTOR(768)  NOT NULL,
    created_at      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_chunks_user_page (user_id, page_id),
    FULLTEXT KEY ft_chunks_text (heading_context, chunk_text),
    VECTOR INDEX vec_chunks_embedding (embedding) M=8 DISTANCE=cosine,
    CONSTRAINT fk_chunks_page FOREIGN KEY (page_id) REFERENCES pages (id) ON DELETE CASCADE,
    CONSTRAINT fk_chunks_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE ai_messages (
    id             BIGINT       NOT NULL AUTO_INCREMENT,
    user_id        BIGINT       NOT NULL,
    scope_page_id  BIGINT       NULL,
    role           VARCHAR(16)  NOT NULL, -- 'user' | 'assistant'
    content        TEXT         NOT NULL,
    citations_json LONGTEXT     NULL CHECK (citations_json IS NULL OR JSON_VALID(citations_json)),
    created_at     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (id),
    KEY idx_ai_messages_user_time (user_id, created_at),
    CONSTRAINT fk_ai_messages_user FOREIGN KEY (user_id)       REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_ai_messages_page FOREIGN KEY (scope_page_id) REFERENCES pages (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

> **JPA + Flyway + `VECTOR(768)` Compatibility:**
> - Set `spring.jpa.hibernate.ddl-auto=validate` so Flyway owns all DDL.
> - Map `users`, `pages`, `blocks`, and `ai_messages` as JPA `@Entity` classes (`@GeneratedValue(strategy = GenerationType.IDENTITY)`).
> - Query/insert `note_chunks` via `JdbcTemplate` / `NamedParameterJdbcTemplate` (`VEC_FromText`, `VEC_DISTANCE_COSINE`) so Hibernate's DDL validator does not choke on MariaDB's `VECTOR(768)` type.
> - **Multi-Tenant Vector Note:** Over-fetch vector candidates in an inner query (e.g., `LIMIT 50`) or apply explicit filtering + RRF scoped by `user_id` and `pages.is_deleted = FALSE` so HNSW top-K does not return empty results across multiple users.

---

## 4. HikariCP, JPA & Flyway Settings (`backend/`)

Recommended `application.yml` baseline for local MariaDB 12.3.4:

```yaml
spring:
  datasource:
    url: jdbc:mariadb://localhost:3306/smartnotes?useUnicode=true&characterEncoding=utf8mb4
    username: ${DB_USER:smartnotes}
    password: ${DB_PASSWORD:smartnotes}
    driver-class-name: org.mariadb.jdbc.Driver
    hikari:
      pool-name: SmartNotesHikariPool
      maximum-pool-size: 10
      minimum-idle: 2
      connection-timeout: 30000
      idle-timeout: 600000
      max-lifetime: 1800000
  jpa:
    open-in-view: false
    hibernate:
      ddl-auto: validate
  flyway:
    enabled: true
    locations: classpath:db/migration
```

---

## 5. REST & SSE API Contract (`backend/` <-> `frontend/`)

| Feature | Method & Endpoint | Request / Query | Response |
| :--- | :--- | :--- | :--- |
| **Health** | `GET /api/health` | — | `{ status: "UP", db: "UP", timestamp }` |
| **Google Auth** | `POST /api/auth/google` | `{ idToken }` | `{ accessToken, user }` |
| **Demo Auth** | `POST /api/auth/demo` | — (dev/demo profile only) | `{ accessToken, user }` |
| **Current User** | `GET /api/me` | — | `{ id, email, displayName, avatarUrl, themePreference }` |
| **Preferences** | `PATCH /api/me/preferences` | `{ themePreference }` | `{ themePreference }` |
| **Private Notes Tree** | `GET /api/pages` | `?includeDeleted=false` | `PageSummary[]` |
| **Create Page** | `POST /api/pages` | `{ parentId?, title?, description?, icon? }` | `PageDetail` |
| **Get Page + Blocks** | `GET /api/pages/{id}` | — | `{ page, breadcrumbs[], childPages[], blocks[] }` |
| **Update Page Meta** | `PATCH /api/pages/{id}` | `{ title?, description?, icon?, coverUrl?, parentId?, sortOrder?, isFavorite? }` | `PageSummary` |
| **Soft Delete / Restore** | `DELETE /api/pages/{id}` / `POST .../restore` | — | `204` / `PageSummary` |
| **Permanent Delete** | `DELETE /api/pages/{id}/permanent` | — | `204` |
| **Sync Page Blocks** | `PUT /api/pages/{pageId}/blocks/sync` | `{ upsert: BlockDto[], deleteIds: number[] }` | `{ savedBlocks: BlockDto[], savedAt }` |
| **Keyword / Semantic Search** | `GET /api/search` | `?q=...&mode=keyword\|semantic\|hybrid` | `{ results: SearchHit[] }` |
| **Export Markdown** | `GET /api/pages/{id}/export` | — | `text/markdown` download |
| **Import Markdown** | `POST /api/pages/import` | `multipart/form-data` (`.md` `<= 1MB`) | `PageDetail` |
| **AI Summarize / Inline** | `POST /api/ai/transform` | `{ pageId, action: "summarize"\|"rewrite"\|"actions", text? }` | `text/event-stream` (SSE chunks) |
| **AI RAG Chat** | `POST /api/ai/chat` | `{ question, scopePageId? }` | `text/event-stream` (tokens + final `citations[]` event) |

---

## 6. Suggested `backend/` Package Structure (Java 27 + Spring Boot)

```text
backend/
├── pom.xml (or build.gradle)   # Java 27, Spring Boot, MariaDB driver, Flyway, Security, Jackson
└── src/main/
    ├── java/com/smartnotes/
    │   ├── config/             # SecurityConfig, JwtFilter, CorsConfig, AsyncConfig, WebClient/GeminiConfig
    │   ├── auth/               # AuthController, GoogleTokenVerifierService, JwtService
    │   ├── user/               # User, UserRepository
    │   ├── page/               # Page, PageController, PageService, PageRepository
    │   ├── block/              # Block, BlockController, BlockService, BlockRepository, MarkdownService
    │   ├── search/             # SearchController, SearchService (FULLTEXT + VECTOR RRF)
    │   └── ai/                 # AIService, GeminiClient, ChunkingService, AiController, RateLimitFilter
    └── resources/
        ├── application.yml
        └── db/migration/
            ├── V1__init_core_schema.sql
            ├── V2__create_blocks_table.sql
            └── V3__create_note_chunks_and_ai_messages.sql
```
