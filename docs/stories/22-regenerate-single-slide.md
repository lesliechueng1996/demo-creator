# 22. Regenerate a single slide

- Order: 22
- Phase: P3
- Depends on: 13, 19

## Description

Let the user regenerate one unlocked slide without redrawing the rest of the deck. The previous version stays available for undo.

## Acceptance criteria

1. The editor offers regenerate on the current unlocked slide.
2. Regenerate starts a `generate_slide` job and shows progress in the header.
3. The new prompt includes system prompt, template style, slide outline, relevant citations, and the latest user instruction when one exists.
4. Success writes a new content / composed / thumbnail version to RustFS and points the slide at it.
5. The previous version row and objects remain in place.
6. Locked slides cannot be regenerated. The control is disabled and the Server Action rejects the call.
7. A failed regenerate leaves the current version on screen.
8. Thumbnails, stage, and preview show the new composed image after success, including after refresh.
