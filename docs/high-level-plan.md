# High-level plan

Demo Creator is a signed-in web workspace that turns a natural-language brief into a slide deck. An LLM plans the deck, optional web search gathers sources, and an image model renders **one image per slide**. Editing, preview, and export all treat a page as an image.

## Current baseline

Already in the repo:

- Better Auth email/password login (self-service sign-up disabled, seeded admin user)
- Postgres + Drizzle
- Next.js App Router, shadcn, Liquid Glass login page

Still missing: library, editor, generation, templates, preview, export, and object storage.

## Product constraints

- The final visual of each slide is a raster image. In-slide text is drawn by the image model.
- Animation, transitions, and editable PowerPoint text boxes are out of scope.
- Locked slides cannot be overwritten by generation or region edits.
- Hidden slides stay in the editor and are skipped by preview and export.
- Users only access their own folders, decks, images, and jobs.

## Default decisions

These defaults are accepted unless later changed.

| Topic | Decision |
| --- | --- |
| Canvas | 16:9, 1920×1080 for generation and export |
| Deck length | Drafts default to 8–12 slides, hard cap 30 |
| Templates | Built-in plus user-defined. Header/footer/logo/page numbers are real overlay layers so every slide stays consistent |
| Language | UI in Chinese. Generation language follows the user's brief |
| Collaboration | Private per user. No sharing or multiplayer editing |
| Model access | Server-side wrappers for LLM, image, and search. Keys never reach the browser |
| Object storage | S3-compatible API. Planned self-hosted backend: **RustFS** |
| Jobs | Outline, search, generation, inpaint, and export run as async jobs with visible progress |

### Why templates have two layers

If the image model draws headers and footers, the same template drifts from slide to slide. Templates therefore split into:

1. **Style layer** — palette, typography mood, and layout notes injected into each slide prompt.
2. **Chrome layer** — header, footer, logo, and page number composited onto the generated image.

Region edits change the content image only. Chrome is reapplied after the edit.

## Object storage: S3 + RustFS

The app talks to storage only through the S3 API. The planned deployment is a self-hosted, lightweight RustFS instance.

- Local and production both use the same S3 client: custom endpoint, access key, secret key, region, path-style addressing.
- Default RustFS ports: S3 API `9000`, console `9001`. Default region `us-east-1`.
- Postgres stores object keys, MIME type, and dimensions. Binary files live in RustFS.
- Buckets stay private. The browser never receives long-lived storage credentials.
- Image reads go through an authenticated app route, or a short-lived presigned GET issued after the session and deck ownership checks.
- Uploads (template assets, generated slides, export files) are written by the server.
- Local Compose should run RustFS next to Postgres, with data under `docker-data/` (already gitignored).
- Application credentials should be a dedicated key with bucket-scoped permissions, not the RustFS root key, once IAM users are available.
- Do not depend on S3 ACLs. RustFS documents ACL support as incomplete; use IAM and bucket policies.

Suggested object key layout:

```text
users/{userId}/decks/{deckId}/slides/{slideId}/v{version}/content.webp
users/{userId}/decks/{deckId}/slides/{slideId}/v{version}/composed.webp
users/{userId}/decks/{deckId}/slides/{slideId}/v{version}/thumb.webp
users/{userId}/templates/{templateId}/...
users/{userId}/decks/{deckId}/exports/{jobId}.{pptx|pdf}
```

Environment variables (names may be adjusted at implementation time):

```text
S3_ENDPOINT=http://localhost:9000
S3_REGION=us-east-1
S3_BUCKET=demo-creator
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
S3_FORCE_PATH_STYLE=true
```

## Architecture

```mermaid
flowchart TB
  subgraph client [Web workspace]
    Library[Library / folders]
    Editor[Editor]
    Preview[Online preview]
  end

  subgraph app [Next.js server]
    API[Route Handlers]
    Auth[Better Auth session]
    Jobs[Job runner]
    Orchestrator[Generation orchestrator]
    Storage[S3 client]
  end

  subgraph providers [External capabilities]
    LLM[LLM]
    Image[Image generate / inpaint]
    Search[Web Search]
  end

  subgraph data [Data]
    PG[(Postgres)]
    RustFS[(RustFS S3)]
  end

  Library --> API
  Editor --> API
  Preview --> API
  API --> Auth
  API --> PG
  API --> Jobs
  API --> Storage
  Jobs --> Orchestrator
  Orchestrator --> LLM
  Orchestrator --> Image
  Orchestrator --> Search
  Orchestrator --> Storage
  Orchestrator --> PG
  Storage --> RustFS
```

The orchestrator turns brief + system prompt + template + search notes + slide outline into a per-slide image prompt, calls the image model, then composites the chrome layer and writes both content and composed images to RustFS.

## Modules

1. **Auth and access** — reuse existing login. Every business API checks the session and resource ownership.
2. **Library** — nested folders, deck list, create / move / delete.
3. **Editor shell** — header, collapsible menu, thumbnails, slide stage, deck system prompt, chat / outline panel.
4. **Deck and slides** — add, delete, reorder, lock, hide, outline, system prompt.
5. **Chat and orchestration** — LLM chat, cite slide N, fuzzy brief to draft, then refine.
6. **Search** — topic and literature lookup. Results feed outline and slide context, with stored citations.
7. **Generation and inpaint** — full-slide render, rectangular region edit, version history.
8. **Templates** — header, footer, background, style notes, chrome overlay.
9. **Preview and export** — in-app playback. PPTX and PDF now. HTML later.
10. **Undo / redo** — per-deck command stack covering structure changes and image changes.
11. **Object storage** — S3 client pointed at RustFS for slides, thumbnails, template assets, and export files.

## Phases

### P0 — Workspace skeleton

Library, folders, deck CRUD, editor layout, thumbnails, single-slide stage, lock / hide / add / delete / reorder, online preview with placeholder images. After login, land on the library.

P0 also introduces the S3 client and RustFS in local Compose, even if slides are still placeholders. Image keys and version records should exist from the start.

### P1 — Draft generation loop

Fuzzy brief → LLM outline → user edits outline → per-slide image generation. Deck system prompt, chat edits for a named slide, job progress. Search may be a switchable stub in this phase.

Generated images, composed slides, and thumbnails are stored in RustFS.

### P2 — Search and templates

Web Search integration. Search notes written into the outline. Template picker and header/footer overlay. Citations shown in chat and per-slide outline. Template assets stored in RustFS.

### P3 — Refinement

Rectangular region inpaint, single-slide regenerate, chat citations of slide numbers, undo / redo covering generation and structure operations.

### P4 — Export

PPTX and PDF. Hidden slides omitted. Export artifacts stored in RustFS and downloaded through the app. HTML export is a later project.

P0 must freeze the slide-version and command shapes so undo and inpaint can attach later without a rewrite.

## Suggested code placement

Stay on the current stack. Do not add a separate backend service.

- Pages: `app/(app)/...`. Page-only components live in that page's `_components/`.
- APIs: `app/api/...` Route Handlers. Model calls stay on the server.
- Schema: extend `lib/db/schema/`, migrate with the existing Drizzle flow.
- LLM chat: Route Handler + AI SDK streaming. Chat UI uses shadcn message / bubble components.
- Image and search: `lib/ai/`, `lib/search/`.
- Storage: `lib/storage/` wrapping an S3 client configured for RustFS.

## First-phase acceptance (P0 + P1)

1. After login, the user can create folders and decks and open the editor.
2. Editor layout matches the functional spec. Slides can be added, deleted, reordered, locked, and hidden.
3. A fuzzy brief produces an editable outline. Confirming it generates slides one by one.
4. The user can edit the deck system prompt and regenerate unlocked slides.
5. Online preview plays visible slides.
6. Refresh keeps deck, outline, and images. Images are read back from RustFS through the app.
7. Local development can start Postgres and RustFS together and complete a generate-and-reload cycle.
