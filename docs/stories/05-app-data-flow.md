# 05. App data flow

- Order: 05
- Phase: P0
- Depends on: 04

## Description

Set the app-wide rule for reading data, mutating data, and exposing HTTP endpoints. Pages load signed-in data in Server Components. UI mutations use Server Actions. Route Handlers stay only where the caller needs a real HTTP response: auth, file bytes, streamed chat, job polling, uploads, and downloads.

This story also migrates the folder library from `/api/folders` to that rule. Later stories follow the same split and directory layout. Product behavior does not change.

## Acceptance criteria

1. The story records which reads use Server Components, which writes use Server Actions, and which endpoints stay Route Handlers.
2. The story records the directory layout for pages, actions, domain modules, and remaining APIs.
3. The story records how page, action, and Route Handler auth differ, and that no new data-fetching or RPC library is added.
4. `/` still shows the current user's folders. The page loads them in a Server Component and does not request `/api/folders`.
5. Folder create, rename, move, and delete run as Server Actions. Existing folder rules and Chinese errors stay the same as story 04.
6. Each folder action checks the session and folder ownership. A missing session fails. Another user's folder is treated as missing.
7. A successful folder mutation refreshes the library. The current folder stays in the URL.
8. `GET` / `POST /api/folders` and `PATCH` / `DELETE /api/folders/[folderId]` are removed. `GET /api/assets/[assetId]` and `/api/auth/*` stay.
9. Later stories use this split. They do not add Route Handlers for ordinary page reads or UI mutations.

## Plan

### Split

| Kind | Use | Examples |
| --- | --- | --- |
| Server Component read | First paint of a signed-in page | Library folders and decks, editor deck and slides, outline, chat history, current job, preview slides, template picker |
| Server Action | A signed-in user changes data from this app's UI | Folder and deck CRUD, slide add / delete / reorder / lock / hide, outline edits, system prompt save, template change, start / cancel / retry job, undo / redo, start export |
| Route Handler | The response is not a page mutation | Better Auth, private images and files, chat token stream, job progress polling, template file upload, export download |

Server Components call `domain/` directly. They do not `fetch` this app's own Route Handlers.

Server Actions are the only write path for the workspace UI. After a successful action, call `refresh()` from `next/cache` so the current route reloads in the same roundtrip. Do not follow an action with `router.refresh()` unless the client must navigate, for example after deleting the open folder.

Do not use Server Actions to poll or to stream. Next.js runs actions from one client one at a time, so polling through an action would stall other mutations.

### What stays a Route Handler

- `/api/auth/*` — Better Auth. Unchanged.
- `GET /api/assets/[assetId]` — private image and file bytes. The browser must not receive RustFS credentials.
- `POST /api/decks/[deckId]/chat` — streamed assistant reply. Added by the chat story.
- `GET /api/decks/[deckId]/jobs/current` — editor polls while a job is `queued` or `running`. Added by the job story. The first paint of job status still comes from the editor Server Component.
- `POST /api/templates/[templateId]/assets` — header, footer, logo, and preview uploads. Server Actions default to a 1MB body, and these files can be larger.
- `GET /api/decks/[deckId]/exports/[jobId]` — authenticated download of a finished PPTX or PDF.

No other `/api` routes. Folder and deck CRUD do not get Route Handlers.

### Auth

`proxy.ts` still only checks that a session cookie exists. It is not the authorization boundary.

| Caller | Session check | Missing session |
| --- | --- | --- |
| Page Server Component | `getSession()` from `next/headers` | Redirect to `/login` |
| Server Action | New `requireSession()` using the same `getSession()` | Return `{ ok: false, error }` |
| Route Handler | Existing `requireApiSession(request)` | `401` `{ error }` |

`requireSession()` lives in `lib/auth/session.ts`. Actions do not take a `Request`, so they cannot call `requireApiSession(request)`.

Ownership stays in `lib/access/`. A missing row and another user's row both look missing. Pages call `notFound()` or redirect. Actions return the same Chinese error the dialog already shows. Route Handlers keep throwing `NotFoundException`.

Login and logout stay on the Better Auth client. They do not become Server Actions.

Every action authenticates and checks ownership itself. Rendering a button only for a signed-in user is not a security check.

### Action results

Actions return a plain result. They do not use `withApiHandler`, and they do not return HTTP status codes.

```ts
type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };
```

Expected failures, such as an empty name, a cyclic move, or a non-empty folder, return `{ ok: false, error }` with the existing Chinese message. Unexpected failures are logged on the server and return a generic Chinese error. Domain functions may keep throwing. The action catches and maps the message.

`domain/` stays free of `'use server'`. Each action file is a thin `'use server'` wrapper: session, call domain, `refresh()`, return `ActionResult`.

### Libraries

Do not add React Query, SWR, or tRPC in this story. Page data comes from Server Components. Client polling, when a later story needs it, can use `fetch` against the one job Route Handler.

Keep Better Auth and Drizzle. Action signatures keep concrete types. Domain validates those inputs at runtime with Zod schemas in `domain/folders/`. The chat story may add the AI SDK for streaming. That dependency does not belong here.

### Directory layout

```text
app/
  (app)/
    layout.tsx
    page.tsx                         # library Server Component
    _actions/
      result.ts                      # ActionResult
      folders.ts                     # 'use server'
    _components/                     # library UI only
    decks/[deckId]/
      page.tsx                       # editor Server Component
      preview/page.tsx
      _components/
  api/
    auth/[...all]/route.ts
    assets/[assetId]/route.ts
    decks/[deckId]/chat/route.ts
    decks/[deckId]/jobs/current/route.ts
    decks/[deckId]/exports/[jobId]/route.ts
    templates/[templateId]/assets/route.ts
  login/

domain/
  folders/
    index.ts                         # server-only reads and writes
    tree.ts
    types.ts
  decks/
  slides/
  jobs/
  chat/
  templates/
  exports/

lib/
  auth/
    session.ts                       # getSession, requireSession
    api.ts                           # requireApiSession
  access/
  db/
  storage/
  http/                              # Route Handlers only
```

Rules:

- Page-only UI stays in that route's `_components/`.
- Server Actions live in `_actions/`, using the same placement as `_components/`: keep them next to the route that uses them, and lift shared actions to the nearest common ancestor. Folder actions stay in `app/(app)/_actions/` because only the library uses them. Deck actions used by both the library and the editor also lift to `app/(app)/_actions/`. Slide actions used only by the editor go in `app/(app)/decks/[deckId]/_actions/`.
- `result.ts` and `run.ts` follow the same sharing rule.
- `domain/<name>/index.ts` is `server-only`. Client Components import actions from `_actions/`, and import `types.ts` and pure helpers such as `tree.ts` from `domain/`.
- A later story adds its `domain/` folder and `_actions` file when that feature lands. This story creates `app/(app)/_actions/folders.ts` and does not scaffold empty deck, job, or chat folders.
- `lib/http/` remains for Route Handlers. Actions do not import `withApiHandler`.
- Remove `app/api/folders/` and `app/(app)/_components/folder-api.ts` when folder actions land.

### This story implements

1. Write this plan into the story file.
2. Add `requireSession()` and the shared `ActionResult` type.
3. Add folder Server Actions in `app/(app)/_actions/folders.ts` and switch the library dialogs to them.
4. Keep the library page reading folders in the Server Component.
5. Delete the folder Route Handlers and the client `fetch` helper.
6. Leave deck, editor, job, chat, upload, and export routes to their own stories. Those stories follow this plan.

### Checks

| Criterion | Plan |
| --- | --- |
| App-wide split, directories, auth, libraries | Recorded in this plan |
| Library still loads folders | Server Component calls `listUserFolders` |
| Folder writes | `app/(app)/_actions/folders.ts` |
| Session and ownership | `requireSession()` and `requireOwnedFolder` |
| Refresh keeps the open folder | Action calls `refresh()`; URL stays `/?folder=<id>` |
| Folder APIs removed | Delete `app/api/folders/` |
| Later stories | Decks, slides, jobs, and chat follow the split above |

### Risks

- Cache Components are enabled. Session, search params, and database reads stay inside `Suspense` and must not use `use cache`.
- An action is a public POST endpoint. Check session and ownership inside every action.
- `refresh()` updates the current route only. A mutation that changes another route's data also calls `revalidatePath` for that route.
- Job polling must not go through a Server Action.
