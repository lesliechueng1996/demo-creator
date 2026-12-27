# 08. Slide operations

- Order: 08
- Phase: P0
- Depends on: 07

## Description

Add the structural slide actions used throughout later generation and editing: add, delete, reorder, lock, unlock, hide, and show.

## Acceptance criteria

1. Add inserts a new slide after the current slide, with a placeholder version, and selects it.
2. Delete removes the current slide after confirmation. The deck always keeps at least one slide. Deleting the last remaining slide is rejected.
3. Dragging thumbnails changes slide order. Page numbers update immediately and persist after refresh.
4. Lock marks the slide. Locked slides still reorder, hide, show, preview, and later export.
5. Unlock restores editing on that slide.
6. Hide keeps the slide in the editor and dims its thumbnail. Show clears hidden.
7. Thumbnails show lock and hidden marks.
8. A deck cannot exceed 30 slides. Add is rejected at the cap with a clear error.
9. All of the above persist after refresh and apply only to the current user's deck.

## Plan

This story enables the editor's structural slide actions on top of the story 07 shell. Implementation and verification cover the widescreen desktop layout and mouse input only. Chat-generated slides, preview, export, outline locking, and undo stay in later stories.

### Scope

Do:

- Insert a placeholder slide after the current slide and select it
- Delete the current slide after confirmation, keeping at least one slide
- Reorder by dragging the widescreen vertical thumbnail column with the mouse; page numbers update immediately and persist
- Lock / unlock and hide / show; locked slides still reorder, hide, and show
- Show lock and hidden marks on thumbnails; dim hidden thumbnails
- Reject add at 30 slides with a clear Chinese error
- Persist every change after refresh, and apply it only to the current user's deck

Leave to later stories:

- Command rows and undo — story 24
- Preview and export skipping hidden slides — stories 09, 25, and 26
- Enforcing lock on outline, generation, and inpaint — later stories
- Chat-generated slides — story 16
- Mobile layout, horizontal thumbnail drag, and touch

Do not change the schema, add `/api` routes, update the README, or introduce Zustand or another client store.

Deleting a slide in this story removes that slide's versions, assets, and objects, matching deck delete. Story 24 will keep a restore snapshot.

### Architecture

Drag reorder uses `@dnd-kit/react` and `@dnd-kit/helpers`. The thumbnail list is a vertical column inside `ScrollArea`, click and drag share the same target, and page numbers must update while dragging. Use mouse sensors only.

Do not add Zustand. `EditorApp` already receives slides from the Server Component, selection lives in the URL, and menu / thumbnails / stage are direct children. Successful Server Actions already call `refresh()`. Keep optimistic drag order, the delete dialog, and pending / error state in `EditorApp`.

### Data flow

- The editor Server Component keeps reading `getOwnedDeckEditor`
- Slide writes live in `app/(app)/decks/[deckId]/_actions/slides.ts`
- Each action checks the session and ownership, then calls `domain/decks`
- Successful actions rely on `refresh()` in `runWorkspaceAction` and `revalidatePath` the editor route; add and delete also revalidate the library because the list shows slide count
- After add, the client `router.replace`s to the new slide id
- After deleting the current slide, select the next slide, or the previous one if it was last
- No new Route Handlers

### Domain

Extend `domain/decks/`. Reuse `requireOwnedDeck` and `requireOwnedSlide`.

- `addUserSlide(userId, deckId, afterSlideId)`: reject at 30 slides with `演示文稿最多 30 页。`; insert a slide, empty outline, and `placeholder` version after the current slide; shift later orders
- `deleteUserSlide(userId, deckId, slideId)`: reject the last remaining slide with `至少保留一张幻灯片。`; delete versions and the slide, renumber remaining orders, then delete assets and RustFS objects, recording leftover keys on failure
- `reorderUserSlides(userId, deckId, slideIds)`: `slideIds` must be a permutation of the deck's current slide ids; write `order` as 1..n
- `setUserSlideLocked` / `setUserSlideHidden`: update the boolean only

Add, delete, and reorder run in a transaction. New slides follow `createUserDeck`: insert the slide, insert the version, then set `currentVersionId`.

### UI

Keep Chinese copy. Page-only components stay in `app/(app)/decks/[deckId]/_components/`.

- Menu: enable add / delete / lock / hide; toggle lock and hide labels from the current slide; disable delete when one slide remains; disable add at 30 slides
- Thumbnails: mouse sortable on the widescreen column; update page numbers while dragging; show lock and hidden marks; dim hidden slides; short click still selects
- Delete confirmation uses the existing `AlertDialog`
- `EditorApp` owns actions, optimistic order, the confirm dialog, and selection changes
- The stage does not need new editing behavior in this story; lock marks live on thumbnails

The server still rejects add at the cap and delete of the last slide even if the buttons are disabled.

### Implementation steps

1. Write this plan into the story file.
2. Install `@dnd-kit/react` and `@dnd-kit/helpers`.
3. Add slide writes, Zod validation, and the 1–30 limits in `domain/decks`.
4. Add the editor slide Server Actions.
5. Enable menu actions, delete confirmation, thumbnail marks, and widescreen mouse reorder.
6. Verify in a widescreen desktop browser with the mouse: add and select, delete confirmation, last-slide rejection, reorder surviving refresh, lock / unlock, hide dimming, add at 30 slides, and cross-user 404. Do not test mobile or touch.

### Checks against acceptance

| Criterion | Plan |
| --- | --- |
| 1. Add inserts after the current slide and selects it | Domain inserts after `afterSlideId`; the client selects the returned id |
| 2. Delete confirms and keeps at least one slide | AlertDialog confirms; domain rejects the last slide |
| 3. Drag reorder updates page numbers and persists | Optimistic thumbnail order, then `reorderUserSlides` |
| 4. Lock marks the slide; locked slides still reorder and hide | `locked` flag plus thumbnail mark; reorder and hide stay allowed |
| 5. Unlock restores editing | Clearing `locked` removes the mark; later stories enforce edit freeze |
| 6. Hide dims the thumbnail; show clears hidden | `hidden` flag drives thumbnail opacity |
| 7. Thumbnails show lock and hidden marks | Thumbnail badges for both states |
| 8. Cap of 30 slides with a clear error | Domain and UI both reject add at 30 |
| 9. Persist after refresh; current user's deck only | Actions refresh the editor; ownership checks treat other users as missing |

### Risks

- Cache Components are enabled. Editor session, params, search params, and database reads stay inside `Suspense` and must not use `use cache`.
- A Server Action is a public POST. Each slide action checks session and ownership itself.
- Drag must not steal thumbnail clicks; confirm mouse auto-scroll inside the widescreen `ScrollArea`.
- This story deletes slide versions. Story 24 must change that path for delete undo.
- `@dnd-kit/react` is still 0.x. Follow the current official sortable example and do not add the legacy packages.
