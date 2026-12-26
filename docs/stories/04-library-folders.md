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
