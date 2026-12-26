# 24. Export PPTX

- Order: 24
- Phase: P4
- Depends on: 08, 09, 18

## Description

Export the deck as a PPTX file. Each visible slide is one full-bleed image. The file is written to RustFS and downloaded through the app.

## Acceptance criteria

1. Export PPTX is available from the editor header.
2. Before export starts, the UI states that slide text is part of the image and cannot be edited as PowerPoint text.
3. Export runs as an `export` job.
4. The PPTX contains one slide per non-hidden deck slide, in order, each filled with the composed image.
5. Hidden slides are omitted. Locked slides are included.
6. Canvas is 16:9. Images fill the slide.
7. The finished file is stored in RustFS under the deck export prefix.
8. Download goes through an authenticated app route and uses the deck title as the default filename.
9. Another user cannot download the file.
10. Export failure shows the job error and does not offer a partial download.
11. There is no animation or transition in the exported deck.
