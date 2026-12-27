# 09. Online preview

- Order: 09
- Phase: P0
- Depends on: 08

## Description

Add in-app playback of the current deck. Preview uses composed slide images, or placeholders before generation exists. Hidden slides are skipped. There is no animation or transition.

## Acceptance criteria

1. Preview opens from the editor header and starts at the current slide if it is visible, otherwise at the first visible slide.
2. Only non-hidden slides are shown, in deck order.
3. Left and right arrow keys move to the previous or next visible slide. Esc returns to the editor.
4. On-screen previous / next controls do the same as the arrow keys.
5. Preview shows the composed image when one exists, otherwise the placeholder.
6. Slide changes are immediate cuts, with no animation or transition.
7. If every slide is hidden, preview shows an empty state and a way back to the editor.
8. Preview image requests still require the signed-in owner.
