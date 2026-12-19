# SmartNotes

A Notion-style, block-based notes workspace built with **Java 27 / Spring Boot 4**, **MariaDB 12**, and **Svelte 5 / Tailwind CSS v4**. SmartNotes organizes notes into nested pages with slash-command block editing, lazy-loaded tags, tag search, and a light/dark theme—designed as an open-source, self-hostable workspace you can fork and adapt for your own notes.

> **Status:** Active development (MVP built incrementally—see [Roadmap](#roadmap)). Core pages, blocks, tags, tag search, light/dark theme, and the quote home screen are implemented; AI RAG/embeddings and Google Sign-In/JWT are planned next.

---

## Project Intention

SmartNotes is built to be:
- **Simple and fork-friendly:** Clean separation between a Spring Boot backend (`backend/smart-notes/`) and a lightweight Svelte 5 frontend (`frontend/`).
- **Schema-owned by migrations:** Flyway manages all DDL (`V1`–`V3`) with Hibernate running in `ddl-auto: validate` mode.
- **Extensible for personal use:** Fork the repo, swap in your own database credentials, run locally, and customize page structure, tags, or future AI integrations.

---

## Features (Implemented)

- **Nested Pages:** Create root and sub-pages, rename pages inline, add page descriptions, pick leading emoji icons, navigate via breadcrumbs, and cascading soft-delete pages.
- **Block-Based Editor:** Rich text (`TEXT`), headings (`H1`–`H5`), `CODE` blocks (with fenced language metadata, syntax highlighting, and copy button), and `IMAGE` blocks.
- **Slash Commands & Formatting:** Type `/` to insert or switch block types; right-click or use `Ctrl/Cmd + B` / `Ctrl/Cmd + I` for inline formatting; paste multi-line Markdown to split into blocks.
- **Drag-and-Drop Reordering:** Reorder blocks within a page.
- **Tags (Lazy-Loaded):** Create, attach, detach, and delete tags per user/page without bloating page-tree list responses.
- **Tag Search (`Shift` × 2):** Double-press `Shift` anywhere to open the search modal, type a tag name (1-second debounce), and jump straight to any matching page.
- **Home Screen & Theme:** Shows an educational/motivational quote via the open DummyJSON Quotes API (refreshes every 5 minutes, with offline fallback) and supports persistent Light / Dark mode synced with `prefers-color-scheme`.
- **API Docs Built In:** Interactive Scalar UI at `/scalar` backed by SpringDoc OpenAPI (`/v3/api-docs`).

---

## Tech Stack & Exact Versions

### Backend (`backend/smart-notes/`)
| Component | Version / Artifact |
| --- | --- |
| Java | JDK `27` (configured via Gradle toolchain) |
| Spring Boot | `4.2.0` (`org.springframework.boot`) |
| Spring Dependency Management | `1.1.7` |
| Gradle Wrapper | `9.9.4` (`gradle-9.9.4-bin.zip`) |
| Database | MariaDB `12.3.4` (`utf8mb4_unicode_ci`) |
| JDBC Driver | `org.mariadb.jdbc:mariadb-java-client:4.0.0` |
| Migrations | Flyway (`spring-boot-starter-flyway` + `flyway-mysql`) |
| Web & Persistence | `spring-boot-starter-webmvc`, `spring-boot-starter-data-jpa`, `spring-boot-starter-validation`, `spring-boot-starter-actuator` |
| OpenAPI / Docs | `org.springdoc:springdoc-openapi-starter-webmvc-api:3.2.0`, `com.scalar.maven:scalar-webmvc:0.6.74` |
| Utilities | Lombok (`org.projectlombok:lombok`), Spring Boot DevTools (`developmentOnly`) |
| Testing | JUnit Platform + `spring-boot-starter-*-test` |

### Frontend (`frontend/`)
| Component | Version / Package |
| --- | --- |
| Runtime | Node.js `v22+` (`v22.23.4` used locally), npm `10+` |
| Framework | Svelte `^5.20.0` (runes) |
| Build Tool | Vite `^6.1.0` (`@sveltejs/vite-plugin-svelte: ^5.0.3`) |
| Styling | Tailwind CSS `^4.1.0` (`@tailwindcss/vite: ^4.1.0`) |
| Language & Check | TypeScript `^5.7.3`, `svelte-check: ^4.1.4` |
| Testing | Vitest `^5.1.2` |
| UI Dependencies | `@lucide/svelte: ^0.511.0`, `emoji-picker-element: ^1.30.2`, `emoji-picker-element-data: ^1.9.0` |

---

## Repository Structure

```text
SmartNotes/
├── backend/
│   └── smart-notes/                      # Spring Boot backend (Gradle Kotlin DSL)
│       ├── build.gradle.kts
│       ├── gradle/wrapper/gradle-wrapper.properties
│       └── src/
│           ├── main/java/sri/local/smart_notes/
│           │   ├── config/               # DataLoader, WebConfig
│           │   ├── controller/           # Health, Page, Tag, Search controllers
│           │   ├── exception/            # GlobalExceptionHandler (RFC 9457 ProblemDetail)
│           │   ├── model/                # Page, Block, BlockType, Tag, dto/
│           │   ├── projection/           # SearchProjection
│           │   ├── repository/           # Page, Block, Tag repositories
│           │   └── service/              # Page, Block, Tag, Search services
│           ├── main/resources/
│           │   ├── application.yaml      # Spring Boot & MariaDB config
│           │   └── db/migration/         # V1__InitialSchema.sql, V2__AddingDeleteAtColumn.sql, V3__AddingTagTable.sql
│           └── test/                     # JUnit / Mockito / WebMvcTest suites
├── frontend/                             # Svelte 5 + Vite + Tailwind CSS v4 frontend
│   ├── .env.example                      # Optional VITE_API_BASE_URL override
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts                    # Dev server :5173 proxying /api -> :8080
│   └── src/
│       ├── App.svelte
│       ├── app.css                       # Light/Dark color tokens & shared .sn-btn* styles
│       └── lib/
│           ├── api/                      # health.ts, pages.ts (WorkspaceGateway), quote.ts
│           ├── components/               # sidebar/ & pages/ components
│           ├── stores/                   # workspace.svelte.ts
│           ├── theme.svelte.ts
│           └── utils/                    # inlineFormat, codeHighlight, markdownBlocks, slashCommand, pageTitle
├── .env.example                          # Reference environment variables template
├── PRD.md                                # Product requirements & 14-day plan
├── PROJECT_STRUCTURE.md                  # Live codebase map
└── SYSTEM_DESIGN.md                      # Target architecture & schema design
```

---

## Configuration Files (`application.yaml` & `.env`)

> **Important:** This repository uses **`application.yaml`** (there is **no `application.json`** file in this project).

### 1. Backend: `backend/smart-notes/src/main/resources/application.yaml`
Spring Boot reads its runtime configuration from `backend/smart-notes/src/main/resources/application.yaml`:

```yaml
spring:
  threads:
    virtual:
      enabled: true
  application:
    name: smart-notes

  datasource:
    url: jdbc:mariadb://localhost:3306/smartnotes
    username: <your_db_username>
    password: <your_db_password>

  jpa:
    open-in-view: false
    hibernate:
      ddl-auto: validate

scalar:
  enabled: true
  url: /v3/api-docs

debug: true
```

**Before pushing your own fork to a public repository:**
- Replace any hardcoded database credentials in `application.yaml` with environment variable placeholders (e.g. `${DB_URL}`, `${DB_USER}`, `${DB_PASSWORD}`) or use a git-ignored `application-local.yaml` profile.
- Set `debug: false` for production deployments.

### 2. Root Reference Template: `.env.example`
Copy `.env.example` to `.env` as a reference for local and planned future environment variables:
- `DB_URL`, `DB_USER`, `DB_PASSWORD` — MariaDB connection values.
- `SERVER_PORT` — Backend port (default `8080`).
- `CORS_ALLOWED_ORIGIN` — Frontend dev origin (default `http://localhost:5173`).
- `GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`, `JWT_SECRET` — Reserved for upcoming AI & Auth milestones.

### 3. Frontend: `frontend/.env.example`
In development, Vite proxies `/api` requests from `http://localhost:5173` directly to `http://localhost:8080`, so **no `.env` file is required** to run locally. If your backend runs on a different host/port, copy `frontend/.env.example` to `frontend/.env` and set:

```env
VITE_API_BASE_URL=http://localhost:8080
```

---

## Getting Started (Fork & Run Locally)

### Prerequisites
1. **Java JDK 27** (`java -version`)
2. **MariaDB 12.3.4** running locally on port `3306`
3. **Node.js 22+** and **npm 10+** (`node -v && npm -v`)

*(You do not need to install Gradle globally—the repo includes `./gradlew` configured for Gradle `9.9.4`.)*

### Step 1: Fork & Clone
```bash
git clone https://github.com/<your-username>/SmartNotes.git
cd SmartNotes
```

### Step 2: Create the MariaDB Database
Log into MariaDB and create the `smartnotes` database:

```sql
CREATE DATABASE smartnotes
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

Flyway runs the schema migrations automatically on backend startup:
- `V1__InitialSchema.sql` — creates `pages` and `blocks`.
- `V2__AddingDeleteAtColumn.sql` — adds `deleted_at` and live-record indexes.
- `V3__AddingTagTable.sql` — creates `tags` and `page_tags`.

### Step 3: Update Backend Credentials
Edit `backend/smart-notes/src/main/resources/application.yaml` with your local MariaDB `username` and `password` (see [Configuration Files](#configuration-files-applicationyaml--env)).

### Step 4: Start the Backend
```bash
cd backend/smart-notes
./gradlew bootRun
```
- API base URL: `http://localhost:8080`
- Health check: `http://localhost:8080/api/health`
- Interactive API docs (Scalar): `http://localhost:8080/scalar`
- OpenAPI JSON: `http://localhost:8080/v3/api-docs`

### Step 5: Start the Frontend
In a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

> **Note on default user ID:** Authentication is deferred to a later milestone, so the backend currently scopes operations to `userId = 1` (`/api/1/...`).

---

## Implemented REST API

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service health check |
| `GET` | `/api/{userId}/pages` | List root pages for a user |
| `GET` | `/api/{userId}/pages?pageId={pageId}` | List direct child pages |
| `GET` | `/api/{userId}/pages/{pageId}` | List blocks in a page |
| `POST` | `/api/{userId}/pages` | Create a root or nested page |
| `PATCH` | `/api/{userId}/pages/{pageId}` | Update title, description, `sortOrder`, or attach `tagIds` |
| `DELETE` | `/api/{userId}/pages/{pageId}` | Cascading soft-delete of a page and its descendants |
| `POST` | `/api/{userId}/pages/{pageId}/blocks` | Create a block in a page |
| `PATCH` | `/api/{userId}/pages/{pageId}/blocks/{blockId}` | Update a block's type, content, parent, or `sortOrder` |
| `DELETE` | `/api/{userId}/pages/{pageId}/blocks/{blockId}` | Cascading soft-delete of a block and its child blocks |
| `GET` | `/api/{userId}/tags` | List all tags belonging to a user |
| `POST` | `/api/{userId}/tags` | Create a tag for a user |
| `DELETE` | `/api/{userId}/tags/{tagId}` | Delete a tag for a user |
| `GET` | `/api/{userId}/pages/{pageId}/tags` | Lazy-load tags attached to a page |
| `DELETE` | `/api/{userId}/pages/{pageId}/tags/{tagId}` | Detach a tag from a page |
| `GET` | `/api/{userId}/search/?query={q}&page=0&size=20` | Search pages by tag name (Spring `Page` response) |

Errors follow RFC 9457 `ProblemDetail` responses via `GlobalExceptionHandler`.

---

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl + \` / `Cmd + \` | Toggle Private Notes sidebar drawer |
| `Shift` (double-press) | Open / close tag search modal |
| `/` (inside editor) | Open block-type slash command menu |
| `Ctrl/Cmd + B` / `Ctrl/Cmd + I` | Bold / Italic selected text |
| `Enter` | Save/create block (`Shift + Enter` for newline; `Ctrl/Cmd + Enter` for `CODE` blocks) |
| `Esc` | Close active modal, menu, or open page |

---

## Testing & Building

### Backend
```bash
cd backend/smart-notes
./gradlew test
```

### Frontend
```bash
cd frontend
npm test        # Vitest unit tests
npm run check   # Svelte & TypeScript diagnostics
npm run build   # Production bundle (dist/)
```

---

## What to Customize When You Fork

1. **Database & Secrets:** Move `application.yaml` credentials into environment variables before deploying or pushing publicly.
2. **Default User:** Replace the hardcoded `userId != 1` validation checks in services (`PageService`, `TagService`, `SearchService`) when adding authentication or multi-user support.
3. **Theme & Branding:** Edit Light/Dark CSS tokens and `.sn-btn*` classes in `frontend/src/app.css` and the title/logo in `frontend/index.html` and `Sidebar.svelte`.
4. **Home Quotes:** Replace or disable `https://dummyjson.com/quotes/random` in `frontend/src/lib/api/quote.ts` if you want a strictly offline workspace.

---

## Roadmap

Planned features tracked in [`PRD.md`](./PRD.md) and [`SYSTEM_DESIGN.md`](./SYSTEM_DESIGN.md):
- Markdown export/import and seeded demo notes
- Note chunking and Gemini `768`-dimension vector embeddings (MariaDB `VECTOR(768)`)
- Hybrid keyword (`FULLTEXT`) + semantic vector search
- AI note summarization and RAG Q&A with citations (SSE streaming)
- Google Sign-In + JWT authentication & rate limiting
- Deployment & full automated test coverage
