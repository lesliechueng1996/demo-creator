# 04. Library folders

- Order: 04
- Phase: P0
- Depends on: 03

## Description

Let a signed-in user organize work in nested folders. After login, the library is the home surface. Folder APIs and UI cover create, rename, move, and delete.

## Acceptance criteria

1. After login, `/` shows the current user's library instead of the empty placeholder page.
2. The user can create a folder at the root and inside another folder.
3. The user can rename a folder.
4. The user can move a folder to another parent or to the root. A folder cannot be moved into itself or one of its descendants.
5. The user can delete an empty folder after confirmation.
6. Deleting a folder that still contains child folders or decks is rejected with a clear error.
7. Folder lists show only the current user's folders.
8. Refresh keeps the folder tree.

## Plan

This story adds folder CRUD APIs and the signed-in library home. Deck CRUD, editor UI, object-key layout, generation writes, and job APIs stay in later stories.

The library uses a two-pane workspace. The left pane is a folder tree for navigation. The right pane shows the current folder's children as a grid of cards. Story 06 adds deck cards to the same grid.

This story does not add a check script and does not change the README.

### Library page

After login, `/` is the current user's library.

- Top bar: product name, current user email, and sign out.
- Left pane: expandable folder tree. Clicking the library root or a folder opens that location. The current folder is highlighted and its ancestors stay expanded.
- Right pane: breadcrumb, a create-folder button, and a grid of the current folder's direct children. Each folder is a card with an icon, a name, and a menu for rename, move, and delete. Clicking a folder card opens it.
- The grid uses multiple columns on desktop and at least two columns on narrow screens. Long names truncate.
- Empty root: "还没有文件夹" with a create action. Empty nested folder: "这个文件夹是空的" with a create action.
- Narrow screens collapse the tree into a sidebar sheet.
- Current location lives in the URL: `/` for the root, `/?folder=<id>` for a folder. Refresh keeps the tree and the current folder. An unknown or unowned `folder` id returns to `/`.

Create, rename, and move use dialogs. Delete asks for confirmation. A non-empty folder shows a clear error. Names are trimmed and cannot be empty. Duplicate names are allowed.

### Scope

Do:

- Add folder list, create, rename, move, and delete APIs
- Reuse `requireApiSession`, `requireOwnedFolder`, and `withApiHandler`
- Replace the empty `/` page with the library
- Keep schema unchanged

Leave to later stories:

- Deck APIs and deck cards — story 06
- Editor shell — story 07

### Error handling

- Add `BadRequestException` (400) and `ConflictException` (409).
- Invalid names, missing parents, and cyclic moves throw `BadRequestException`.
- Deleting a folder that still has child folders or decks throws `ConflictException` with a clear message.
- Cross-user folder access continues to throw `NotFoundException`.

### Folder rules

- `parentId` null means the library root.
- A parent folder must belong to the same user.
- A folder cannot move into itself or one of its descendants.
- Delete is rejected while any child folder or deck still points at the folder.

### Implementation steps

1. Write this plan into the story file.
2. Add HTTP exceptions and `domain/folders/` helpers.
3. Add `GET` / `POST /api/folders` and `PATCH` / `DELETE /api/folders/[folderId]`.
4. Move `/` into `app/(app)/` and build the library shell, folder tree, and card grid.
5. Wire create, rename, move, and delete dialogs.
6. Leave deck CRUD, editor routes, and the README unchanged.

### Checks against acceptance

| Criterion | Plan |
| --- | --- |
| 1. After login, `/` shows the library | Replace the empty home page with the library shell |
| 2. Create at root and inside a folder | Create dialog uses the current folder as `parentId` |
| 3. Rename a folder | Rename dialog patches the folder name |
| 4. Move without cycles | Move dialog; API rejects self and descendants |
| 5. Delete an empty folder after confirmation | Confirm dialog, then delete |
| 6. Non-empty delete is rejected with a clear error | API returns 409; dialog shows the message |
| 7. Folder lists show only the current user's folders | Queries filter by session user id |
| 8. Refresh keeps the folder tree | Folders persist in Postgres; current folder stays in the URL |

### Risks

- Cache Components are enabled. The library page reads the session, search params, and the database, so those reads stay inside `Suspense` and must not use `use cache`.
- `proxy.ts` only checks that a session cookie exists. Folder APIs must call `requireApiSession`.
- Story 06 will add decks to the same grid, so the card layout should accept a folder or a file.
