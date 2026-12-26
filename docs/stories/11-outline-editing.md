# 11. Outline editing

- Order: 11
- Phase: P1
- Depends on: 07, 10

## Description

Let the user revise the generated outline before any slide image is rendered: edit copy, reorder, add, and delete slides, then confirm the outline.

## Acceptance criteria

1. The outline panel shows every slide's title, bullets, and suggested visual, and stays in sync with thumbnail order.
2. The user can edit title, bullets, and suggested visual for an unlocked slide. Changes persist after refresh.
3. Outline reorder, add, and delete use the same rules as story 07, including the 1–30 slide limits.
4. Locked slides show outline fields as read-only.
5. Confirming the outline is an explicit action. Image generation does not start until confirmation.
6. Confirm is blocked while an outline job is still running.
7. After confirm, the deck status reflects that the outline is ready for generation.
