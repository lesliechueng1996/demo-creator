# 13. Draft slide generation

- Order: 13
- Phase: P1
- Depends on: 02, 10, 12

## Description

After the user confirms the outline, generate one image per slide. Each slide gets a content image, a composed image, and a thumbnail in RustFS. Until templates land, composed may equal content. Partial failure keeps successful slides.

## Acceptance criteria

1. Confirming the outline starts a `generate_deck` job. The editor stays usable and shows progress.
2. Image-model calls run only on the server.
3. Each slide prompt includes the deck system prompt, that slide's outline, and any available search notes. Search notes may be empty in this story.
4. A successful slide writes content, composed, and thumbnail objects to RustFS under the planned key layout, and stores keys on a new `slide_version` with source `generate`.
5. Editor, thumbnails, and preview show the composed image through the authenticated asset route.
6. Generation concurrency is capped at 2–3 slides.
7. If some slides fail, successful slides keep their images. Failed slides show the error and can be retried without regenerating successful slides.
8. A failed RustFS write fails that slide and leaves the previous version current.
9. Refresh during generation restores progress and already finished slides.
10. When every slide has an image or a terminal failure, the job ends and the deck can be previewed.
11. Each image call is recorded with deck id, slide id, job id, and timestamp.
