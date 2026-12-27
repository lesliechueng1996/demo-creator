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
