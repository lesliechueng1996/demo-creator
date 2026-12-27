# 26. Export PDF

- Order: 26
- Phase: P4
- Depends on: 25

## Description

Export the same visible composed slides as a PDF, using the export job and private download path already built for PPTX.

## Acceptance criteria

1. Export PDF is available from the editor header next to PPTX.
2. Export runs as an `export` job.
3. The PDF contains one page per non-hidden deck slide, in order, each filled with the composed image.
4. Hidden slides are omitted. Locked slides are included.
5. Pages use the deck canvas aspect ratio. Images fill the page.
6. The finished file is stored in RustFS and downloaded through an authenticated app route, with the deck title as the default filename.
7. Another user cannot download the file.
8. Export failure shows the job error and does not offer a partial download.
9. PPTX export from story 25 still works after PDF export is added.
