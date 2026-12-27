# 23. Region inpaint

- Order: 23
- Phase: P3
- Depends on: 19, 22

## Description

Let the user select a rectangle on the current slide and change only that region. The image-edit model receives the masked content image. Chrome is reapplied afterwards. Freehand masks stay out of scope.

## Acceptance criteria

1. On an unlocked slide with a content image, the user can drag a rectangular selection on the stage.
2. The user enters a text instruction for the selected region and submits.
3. The server loads the content image from RustFS, inpaints the selected region, pastes the result back, reapplies chrome, and stores a new version with source `inpaint`.
4. Pixels outside the selection on the content image stay unchanged, aside from normal encode differences.
5. Locked slides disable selection. The Server Action rejects inpaint on a locked slide.
6. If the selection overlaps header or footer safe area, the UI explains that the band belongs to template chrome. The user can cancel, edit the template, or confirm and continue. After a confirmed edit, chrome is reapplied.
7. Inpaint runs as an `inpaint` job. Failure leaves the current version unchanged.
8. The new composed image appears on the stage, thumbnail, and preview, and persists after refresh.
9. Region selection is unavailable while a content-mutating job is running on that deck.
