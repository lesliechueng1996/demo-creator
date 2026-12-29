# Functional spec

This spec describes Demo Creator behavior. Architecture, phases, and storage topology live in [high-level-plan.md](./high-level-plan.md).

## 1. Account

- Unauthenticated visits to app pages redirect to `/login`. Existing proxy already covers pages.
- Business APIs require a valid session. Missing session returns 401.
- A user can read and write only their own folders, decks, images, jobs, and exports.
- Sign-up, share links, and team spaces are out of scope.

## 2. Library and folders

- After login, the user lands on the library of folders and decks.
- Folders can nest. A deck belongs to one folder or to the root.
- Supported actions: create, rename, move, and delete an empty folder; create, rename, move, and delete a deck.
- P0 deck delete is confirm-then-delete. Soft delete and trash can come later.
- The list shows cover (first-slide thumbnail), title, updated time, and slide count.
- Deleting a deck also deletes its objects in RustFS after the database rows are removed, or marks them for cleanup if deletion of objects fails.

## 3. Editor layout

```text
┌──────────────────────────────────────────────────────────────┐
│ Header: deck title, save state, undo/redo, preview, export,   │
│         user menu                                            │
├────────┬──────────┬─────────────────────────────┬────────────┤
│ Menu   │ Thumbnails│ Top: current slide image    │ Right panel│
│ collapse│ drag to  │ Bottom: deck system prompt  │ Chat /     │
│        │ reorder  │                             │ outline    │
└────────┴──────────┴─────────────────────────────┴────────────┘
```

- **Header:** back to library, title edit, job progress, undo / redo, preview, export.
- **Menu:** library entry, templates, slide actions (add, delete, lock, hide), deck settings. Collapsed state shows icons only.
- **Thumbnails:** page number, lock mark, hidden mark. Click to select. Drag to reorder.
- **Center top:** current slide image, with region selection.
- **Center bottom:** deck-wide system prompt. Changing it does not redraw existing slides until the user confirms "regenerate unlocked slides with the new prompt".
- **Right panel:** chat by default, switchable to the current slide outline. Chat input can cite slide numbers, for example "shorten the title on slide 3".

Images in the editor are loaded through authenticated app URLs. The browser does not talk to RustFS with application credentials.

## 4. Slide operations

| Action | Behavior |
| --- | --- |
| Add | Insert a blank slide or a chat-generated slide after the current one |
| Delete | Delete the current slide. At least one slide remains |
| Reorder | Drag thumbnails. Page numbers update |
| Lock | Freeze image, outline, and region edits. Reorder, hide, and export still work |
| Unlock | Restore editing |
| Hide | Still visible in the editor (thumbnail dimmed). Skipped by preview and export |
| Show | Clear hidden |

If chat asks to change a locked slide, the assistant explains that the slide is locked and skips it.

## 5. Fuzzy brief to draft

Main path:

1. User creates a deck and optionally picks a template. Skipping uses the default template.
2. User enters a fuzzy brief, for example "internal solid-state battery progress review, technical, about 10 slides".
3. The system may ask 1–3 gap questions (audience, duration, must-have conclusion). The user may also say "just draft it".
4. When facts are needed, search returns source notes and links.
5. The LLM produces a structured outline: per-slide title, bullets, suggested visual, citations.
6. The user edits order, deletes slides, and revises bullets in the outline panel.
7. After confirmation, the system generates slides and produces a draft.
8. Refinement follows: chat edits, region inpaint, or regenerate unlocked slides after a system-prompt change.

Draft completion: every slide has an image, or a failed slide shows a clear error and retry. Successful slides are kept when others fail.

## 6. Chat

- Each deck has one main thread.
- A user message may cite the current slide or slide N.
- The assistant may: revise the outline, search, generate or redraw named slides, inpaint a region, add / delete / hide slides, and explain a slide's sources.
- Replies stream. Tool activity is visible (what was searched, which slide is generating).
- Chat edits run only on unlocked slides. The assistant lists slides that will change. Batch redraw of more than 3 slides asks for confirmation first.

## 7. Web search

- Used to fill topic background, find literature or data, and check facts the user stated.
- Triggered when drafting an outline, when the user asks to look something up, and when chat contains facts that need checking.
- Each result stores title, URL, snippet, and retrieved-at time.
- Outline and chat show citations. Slide prompts absorb only facts relevant to that slide, so a page does not become a dense screenshot of sources.
- If search fails, the outline can still be generated and is marked as having no external sources.

## 8. Slide generation

Inputs per slide:

- Deck system prompt
- Template style notes and safe area (keep content out of header/footer chrome)
- Slide outline
- Related search notes
- The user's latest edit instruction
- Optional current slide image, when the request is "change this slide"

Outputs per slide:

- Content image
- Composed image after chrome overlay (editor, preview, and export use the composed image)
- Thumbnail
- Prompt actually used
- Version number

All three image files are stored in RustFS. Postgres stores the object keys.

Single-slide regenerate is supported. Regeneration writes a new version. Previous versions remain for undo.

In-image text can be wrong. The product treats regenerate and region text fixes as the correction path. Header, footer, and page numbers are drawn by the chrome layer so those fixed elements do not depend on the image model.

## 9. Region edit

- On the current slide image, the user selects a rectangle. Freehand masks can come later.
- The user describes what that region should become.
- Only the selected region is sent to the image-edit model. Pixels outside the selection stay unchanged.
- Locked slides disable selection.
- If the selection overlaps header/footer safe area, the UI explains that the band belongs to template chrome. The user can edit the template, or confirm and still edit the content image. Chrome is reapplied afterwards.
- The result is stored as a new version in RustFS and can be undone.

## 10. Templates

Template fields:

- Name and preview image
- Canvas size
- Header: height, background color or image, left/right text rules such as deck title
- Footer: height, background color or image, page-number toggle
- Logo and position
- Style notes for the image model
- Content safe area

Behavior:

- A new deck picks a template and can change it later.
- Changing template reapplies chrome and does not redraw content by default. The user may choose "redraw unlocked slides in the new style".
- The product ships a small set of built-in templates. Users can upload header/footer images to make custom templates.
- Template preview images and uploaded chrome assets are stored in RustFS.

## 11. Online preview

- Preview starts from the editor, enters browser fullscreen, and plays visible slides in order.
- If the current slide is hidden, preview starts at the first visible slide.
- Left / right keys change slides. A left click on the slide advances. Esc exits.
- On-screen previous / next controls match the arrow keys.
- The last visible slide stays until the user exits.
- Preview uses composed images.
- No animation and no transitions.
- Slides still generating show a progress placeholder.
- If every slide is hidden, preview shows an empty state and a way back to the editor.

## 12. Export

- Formats: PPTX and PDF. HTML is later.
- Each slide is one image, filling the slide or page.
- Hidden slides are omitted. Locked slides export normally.
- Export is an async job. The finished file is stored in RustFS and downloaded through an authenticated app route.
- Default filename is the deck title.
- PPTX pages are images. Text inside a slide cannot be edited in PowerPoint. The UI states this before export.

## 13. Undo and redo

Commands on the stack:

- Add, delete, reorder, lock, hide
- Outline edits, system-prompt edits, template change
- Full-slide regenerate, region inpaint
- Chat-triggered versions of the actions above

Rules:

- Scope is the current deck.
- Shortcuts: `Cmd/Ctrl+Z` undo, `Shift+Cmd/Ctrl+Z` redo.
- Image undo restores the previous composed version. Object files for older versions stay in RustFS until a later retention policy removes them.
- A new edit clears the redo stack.
- After refresh, at least the current session can be undone. Cross-session history of the last N steps is a P3 item.

## 14. Jobs and status

Job types: `research` / `outline` / `generate_deck` / `generate_slide` / `inpaint` / `export`.

States: `queued` → `running` → `succeeded` | `failed` | `cancelled`.

- A deck runs only one content-mutating generation job at a time, so writes cannot overwrite each other.
- Failed jobs can retry. Successful slides are not regenerated.
- The header shows the current job and progress, for example `4/10 slides`.
- Reloading the editor restores in-flight job progress.

## 15. Object storage

- Backend protocol: S3. Planned server: self-hosted RustFS.
- The Next.js server is the only component that holds S3 credentials.
- Required operations: put, get, head, delete, and presign GET if the implementation uses short-lived URLs.
- Path-style addressing is required (`forcePathStyle`).
- Bucket is private. Public-read buckets are not used.
- Client configuration always sets the RustFS endpoint explicitly.
- Local health check: RustFS `GET /health` on the S3 port.
- Image responses from the app set cache headers that still require auth, or use short-lived signed URLs bound to the object key.

## 16. Data model (logical)

```mermaid
erDiagram
  user ||--o{ folder : owns
  user ||--o{ deck : owns
  folder ||--o{ folder : parent
  folder ||--o{ deck : contains
  deck ||--o{ slide : has
  deck ||--o{ chat_message : has
  deck ||--o{ job : has
  deck ||--o{ research_source : has
  deck }o--|| template : uses
  slide ||--o{ slide_version : versions
  slide_version ||--o{ asset : images
```

- `deck`: title, folder, template, system prompt, canvas, status (`drafting` / `ready`).
- `slide`: order, locked, hidden, outline JSON, current version id.
- `slide_version`: content image key, composed image key, thumbnail key, prompt, source (`generate` / `inpaint` / `restore`).
- `template`: chrome and style fields. Empty `owner_id` means built-in.
- `research_source`: search hits, optionally linked to slides.
- `chat_message`: role, body, cited slide ids, tool trace.
- `job`: type, progress, error.
- `command`: inverse operation and affected version ids.
- `asset`: object key, MIME type, width, height, byte size. Binary data is not stored in Postgres.

## 17. Key flows

### 17.1 Drafting

```mermaid
sequenceDiagram
  actor User
  participant Editor
  participant API
  participant LLM
  participant Search
  participant Image
  participant RustFS

  User->>Editor: Enter a fuzzy brief
  Editor->>API: Create deck and submit brief
  API->>LLM: Decide whether to ask follow-ups
  LLM-->>Editor: Optional questions
  User->>Editor: Answer or request a draft now
  API->>Search: Look up topic and literature
  Search-->>API: Notes and links
  API->>LLM: Produce slide outline
  LLM-->>Editor: Editable outline
  User->>Editor: Revise and confirm
  loop Each slide
    API->>LLM: Write the slide image prompt
    API->>Image: Generate content image
    API->>API: Composite template chrome
    API->>RustFS: Store content, composed, thumbnail
  end
  API-->>Editor: Draft ready to preview
```

### 17.2 Region edit

1. User selects a rectangle on an unlocked slide.
2. User describes the change.
3. Server loads the current content image from RustFS, masks the region, and calls the image-edit model.
4. Server pastes the result back, reapplies chrome, writes a new version to RustFS, and records an undo command.

### 17.3 Image read

1. Browser requests a slide image from the app.
2. App checks session and deck ownership.
3. App streams the object from RustFS, or redirects to a short-lived presigned GET.
4. Unauthorized or cross-user requests return 401 or 404.

## 18. Non-functional requirements

- **Security:** model keys and S3 keys stay on the server. Image URLs require login. Deck ownership is checked on every read and write.
- **Performance:** thumbnails use small images. Full images load on demand. Slide-generation concurrency is capped at 2–3 to protect provider quotas.
- **Cost:** record each LLM, image, and search call. A per-user daily cap can be added early.
- **Reliability:** jobs retry. Refreshing during generation restores progress. Failed RustFS writes fail the job and leave the previous slide version current.
- **Audit:** keep per-slide prompts and search citations so a slide's sources can be inspected later.
- **Storage ops:** local Compose persists RustFS data on disk. Production uses unique RustFS credentials, TLS on the S3 endpoint, and backups of the RustFS data volume.

## 19. Risks

- **In-image text:** long Chinese lines and small type are often wrong. Mitigation: keep per-slide copy short in the outline; draw header, footer, and page numbers in chrome; offer region text fixes.
- **Style drift across slides:** mitigate with template style notes, the deck system prompt, and optional reference to a neighboring slide or the first slide.
- **Search quality:** truncate and dedupe notes before they enter the model, so unrelated pages are not painted into slides.
- **Long jobs:** generation must be async. The editor cannot block on a full-deck render.
- **S3 compatibility:** RustFS covers the common data plane, with documented gaps versus AWS S3. Implementation should stick to put / get / head / delete / presign and verify those calls against the chosen RustFS release.

## 20. Out of scope for the current plan

- Slide animation and transitions
- Editable vector text boxes inside a slide
- Multi-user collaboration and public share links
- HTML export (planned later)
- Freehand inpaint masks (rectangle first)
- Cross-session undo history beyond the P3 persistence item
