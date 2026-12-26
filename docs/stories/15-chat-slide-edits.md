# 15. Chat slide edits

- Order: 15
- Phase: P1
- Depends on: 12, 14

## Description

Let chat change the deck: revise outline, add or delete or hide slides, and redraw named slides. Locked slides are skipped. Large redraws ask for confirmation.

## Acceptance criteria

1. The user can cite slide numbers in chat, for example "shorten the title on slide 3", including when that slide is not the current selection.
2. The assistant can update outline fields on unlocked slides and persist those changes.
3. The assistant can add, delete, or hide slides, following the same limits as story 07.
4. The assistant can redraw one or more unlocked slides. Each redraw writes a new slide version and updates the editor image.
5. If chat targets a locked slide, the assistant says the slide is locked and does not change it.
6. Before applying a change, the assistant lists the slides that will change.
7. Redrawing more than 3 slides asks for confirmation first. Cancel leaves images unchanged.
8. Chat-triggered generation uses the job runner and header progress from story 09.
9. After the turn finishes, outline, thumbnails, and the stage match the applied changes, including after refresh.
