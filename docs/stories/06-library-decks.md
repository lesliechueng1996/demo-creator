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
