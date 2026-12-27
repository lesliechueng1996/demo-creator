# 06. Library decks

- Order: 06
- Phase: P0
- Depends on: 05

## Description

Let a signed-in user create and manage decks from the library. A new deck opens in the editor. The list shows enough metadata to find a deck later. Deck reads stay in a Server Component. Create, rename, move, and delete use Server Actions, following story 05. Deck CRUD does not add Route Handlers.

## Acceptance criteria

1. The user can create a deck in the current folder or at the root. Creation also inserts one starter slide with a placeholder version.
2. The library list shows cover thumbnail or placeholder, title, updated time, and slide count.
3. The user can rename a deck.
4. The user can move a deck to another folder or to the root.
5. The user can delete a deck after confirmation. Related slide, version, and asset rows are removed.
6. Deck delete also deletes that deck's objects in RustFS. If object deletion fails, leftover keys are recorded for cleanup and the deck no longer appears in the library.
7. Opening a deck goes to its editor route.
8. Deck lists and editor routes show only the current user's decks.
9. Refresh keeps decks, titles, and folder placement.

## Plan

This story adds deck CRUD to the library. The full editor shell stays in story 07. This story adds a minimal `/decks/[deckId]` page that checks session and ownership, so create and open can land on the editor route.

### Scope

Do:

- Create a deck in the current folder or at the root, with one starter slide and a `placeholder` version
- Show folder cards and deck cards in the same library grid
- Rename, move, and delete a deck after confirmation
- On delete, remove slide, version, asset, and command rows, then delete RustFS objects; record leftover keys if object deletion fails
- Open a deck at `/decks/[deckId]`
- Return only the current user's decks from lists and editor routes

Leave to later stories:

- Editor layout, slide operations, generation, and template picking
- `/api/decks` Route Handlers
- A background worker that retries leftover object keys
- README and check scripts

### Data flow

- The library Server Component keeps reading folders and also lists decks in the current folder
- Create, rename, move, and delete use Server Actions and reuse `runWorkspaceAction`
- Deck actions live in `app/(app)/_actions/decks.ts` because the library and later editor both use them
- Reads and writes live in `domain/decks/`. `index.ts` is `server-only` and does not use `'use server'`
- No new `/api` routes. Cover images keep using `GET /api/assets/[assetId]`

### Schema

Keep `deck`, `slide`, `slide_version`, `asset`, and `command` unchanged. Story 01 allows placeholder versions to leave the three object keys empty, so create does not upload a placeholder image.

Add `storage_cleanup` for object keys whose RustFS delete failed:

- `id` text PK
- `user_id` text not null
- `object_key` text not null
- `created_at` timestamp not null

No foreign keys. Generate and apply a Drizzle migration. This story only records leftover keys.

Reserve an object-key helper that matches the high-level plan, for example `users/{userId}/decks/{deckId}/slides/{slideId}/v{version}/thumb.webp`. Starter placeholder versions still leave keys empty.

### Domain

Add `domain/decks/`, matching `domain/folders/`:

- `types.ts`: `DeckListItemDto` (`id`, `folderId`, `title`, `updatedAt`, `slideCount`, `coverAssetId`), `CreateDeckInput`, `UpdateDeckInput`
- `schema.ts`: trimmed non-empty title with the same length cap as folder names; `folderId` may be null
- `index.ts`:
  - `listUserDecks(userId, folderId)`: current user and current folder only; newest `updatedAt` first; include slide count and the first slide's current thumbnail asset id
  - `createUserDeck`: target folder must belong to the user; in a transaction insert the deck, order-1 slide, empty outline, and `placeholder` version, then set `currentVersionId`
  - `updateUserDeck`: rename and/or move; target folder must belong to the same user
  - `deleteUserDeck`: see delete order below
  - `getOwnedDeck`: editor page load; missing or another user's deck is treated as missing

Starter outline: `{ title: "", bullets: [], suggestedVisual: "", citations: [] }`. Default canvas 1920×1080, `status = drafting`, `templateId = null`.

Another user's deck or folder is treated as missing. Actions map `NotFoundException` to `找不到这个演示文稿。` or `找不到这个文件夹。`

### Delete order

The functional spec deletes database rows first, then RustFS objects:

1. `requireOwnedDeck`
2. Collect asset `objectKey` values and version content / composed / thumbnail keys, then dedupe
3. In a transaction delete commands, assets, slide versions, slides, and the deck
4. Call `deleteObject` for each key
5. If a key fails, insert it into `storage_cleanup` and log the error
6. Whether object deletion succeeds or fails, the deck is already gone from the library

A newly created deck usually has no objects, so step 4 is a no-op. The path still needs to exist for later generated images.

### Library UI

- Header actions: create folder and create deck
- Grid order: folders first, then decks
- Deck card: cover or placeholder, title, updated time, slide count; menu for rename, move, and delete; click opens `/decks/[deckId]`
- Create and rename use a title dialog; move reuses the folder tree; delete asks for confirmation
- Empty states cover folders and decks together, with Chinese library copy
- After create, `router.push('/decks/${id}')`. Other successful mutations rely on `refresh()` in the action. The current folder stays in `/?folder=`
- Rename, move, or delete also calls `revalidatePath('/decks/[deckId]')`

If `coverAssetId` is set, the cover uses `/api/assets/[assetId]`. Otherwise the card shows a placeholder.

### Editor stub route

Add `app/(app)/decks/[deckId]/page.tsx`:

- `getSession()`, redirect to `/login` when signed out
- Read `params.deckId` and call `getOwnedDeck`; missing decks call `notFound()`
- Show the deck title and a link back to the library
- Keep session and database reads inside `Suspense`; do not use `use cache`

Story 07 replaces this page with the full editor shell.

### Implementation steps

1. Write this plan into the story file.
2. Add the `storage_cleanup` schema and migration, then apply it locally.
3. Implement `domain/decks/`.
4. Implement `app/(app)/_actions/decks.ts`.
5. Load decks on the library page and add cards, dialogs, and empty states.
6. Add the editor stub route.
7. Verify in the browser: create at root and in a folder, list metadata, rename, move, delete, open, refresh, and cross-user isolation.

### Checks against acceptance

| Criterion | Plan |
| --- | --- |
| 1. Create at root or in the current folder, with a starter slide | Create dialog uses the current folder; domain inserts slide and placeholder version |
| 2. List shows cover or placeholder, title, updated time, slide count | `listUserDecks` returns those fields; the card renders them |
| 3. Rename a deck | Rename dialog updates the title |
| 4. Move to another folder or root | Move dialog; target folder must belong to the same user |
| 5. Delete after confirmation and remove related rows | Confirm dialog; transaction deletes slides, versions, assets, and commands |
| 6. Delete RustFS objects or record leftover keys | Delete objects after DB rows; failed keys go to `storage_cleanup` |
| 7. Opening a deck goes to the editor route | Card links to `/decks/[deckId]`; create navigates there |
| 8. Lists and editor routes show only the current user's decks | Queries and `getOwnedDeck` filter by session user |
| 9. Refresh keeps decks, titles, and folder placement | Rows persist in Postgres; library URL keeps the current folder |

### Risks

- Cache Components are enabled. Library and editor session, search params, params, and database reads stay inside `Suspense` and must not use `use cache`.
- A Server Action is a public POST. Every deck action checks session and ownership itself.
- `refresh()` updates the current route only. Mutations that change editor data also call `revalidatePath`.
- The database has no foreign keys. Create and delete must write in dependency order inside a transaction.
