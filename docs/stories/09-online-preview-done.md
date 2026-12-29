# 09. Online preview

- Order: 09
- Phase: P0
- Depends on: 08

## Description

Add in-app playback of the current deck. Preview uses composed slide images, or placeholders before generation exists. Hidden slides are skipped. Playback is fullscreen and behaves like a slide show: click or right arrow advances, and the last visible slide stays until the user exits. There is no animation or transition.

## Acceptance criteria

1. Preview opens from the editor header, enters browser fullscreen, and starts at the current slide if it is visible, otherwise at the first visible slide.
2. Only non-hidden slides are shown, in deck order.
3. Left and right arrow keys move to the previous or next visible slide. Esc returns to the editor.
4. On-screen previous / next controls do the same as the arrow keys.
5. A left click on the slide advances to the next visible slide. Clicks on previous / next / exit controls do not advance.
6. On the last visible slide, click, right arrow, and next stay on that slide.
7. Preview shows the composed image when one exists, otherwise the placeholder.
8. Slide changes are immediate cuts, with no animation or transition.
9. If every slide is hidden, preview shows an empty state and a way back to the editor.
10. Preview image requests still require the signed-in owner.

## Plan

This story adds fullscreen online preview on top of the story 08 editor. Implementation and verification cover the widescreen desktop layout and mouse input only. Generation progress placeholders, animation, export, and undo stay in later stories.

### Scope

Do:

- Enable the editor header Preview control
- Open `/decks/[deckId]/preview` and request browser fullscreen from the Preview click
- Start at the current slide when it is visible, otherwise at the first visible slide
- Play only non-hidden slides, in deck order
- Advance with left click, right arrow, or the on-screen next control; go back with left arrow or the previous control
- Stay on the last visible slide instead of exiting
- Return to the editor with Esc, the exit control, or leaving fullscreen
- Show the composed image through the authenticated asset route, or the placeholder
- Cut immediately between slides
- Show a Chinese empty state when every slide is hidden
- Keep preview pages and image requests limited to the signed-in owner

Leave to later stories:

- Progress placeholders while a slide is still generating — story 13
- Export skipping hidden slides — stories 25 and 26
- Undo — story 24
- Mobile layout and touch

Do not change the schema, add `/api` routes, update the README, or introduce Zustand or another client store.

### Architecture

Preview is a dedicated route, matching the story 05 layout. The Preview click is a user gesture, so the header requests `document.documentElement.requestFullscreen()` and then navigates. Fullscreen belongs to the document, so it can survive the client-side route change.

A direct visit or refresh has no gesture. The preview page still fills the viewport with a black playback surface. If the document is not fullscreen, show `点击进入全屏`. That control only enters fullscreen.

Do not add Zustand. The preview Server Component reads the owned deck and slides. The current preview slide lives in `?slide=`. Keyboard, click, and fullscreen state stay in the preview client component.

React Strict Mode remounts effects in development, so preview must not exit fullscreen on unmount. The editor exits leftover fullscreen when it mounts.

### Data flow

- The preview Server Component reads `getOwnedDeckEditor`
- Visible slides are the editor slides with `hidden === false`, still ordered by `order`
- `previewHref` and preview start-slide resolution live in `domain/decks/keys.ts`
- The page redirects a missing or hidden `slide` query to the resolved start slide
- Slide changes `router.replace` the preview URL
- Exit returns to `deckHref` with the slide that was being previewed
- Images keep using `GET /api/assets/[assetId]`
- `params`, `searchParams`, session, and database reads stay inside `Suspense`; do not use `use cache`
- No new Route Handlers, Server Actions, or schema changes

### UI

Keep Chinese copy. Preview page components live in `app/(app)/decks/[deckId]/preview/_components/`.

- Header: enable 预览; pass the current deck id and selected slide id
- Playback: black surface, slide fitted to the canvas aspect ratio, previous / next / exit controls
- Control clicks call `stopPropagation` so they do not also advance
- Empty state uses `Empty` and a control back to the editor
- Placeholder copy matches the editor stage: `这一页还没有图片`
- Authenticated images use `next/image` with `unoptimized`

### Implementation steps

1. Write this plan into the story file and update the functional spec preview section.
2. Add preview href and start-slide helpers.
3. Add the preview page, playback client, fullscreen handling, and empty state.
4. Enable the editor header Preview button.
5. Verify in a widescreen desktop browser with the mouse: start slide, hidden-slide skip, click and arrow navigation, last-slide stay, Esc return, all-hidden empty state, preview URL refresh, leftover fullscreen cleanup, and cross-user 404. Do not test mobile or touch.

### Checks against acceptance

| Criterion | Plan |
| --- | --- |
| 1. Header opens fullscreen preview at the current visible slide | Preview click requests fullscreen, then opens the preview route with the resolved start slide |
| 2. Only non-hidden slides play in deck order | Preview filters `hidden` and keeps `order` |
| 3. Arrow keys move; Esc returns to the editor | Preview client handles ArrowLeft, ArrowRight, and Escape |
| 4. On-screen previous / next match the arrow keys | Controls call the same previous / next handlers |
| 5. Left click advances; control clicks do not | Slide surface advances; controls stop propagation |
| 6. Last visible slide stays | Next handlers no-op at the end of the visible list |
| 7. Composed image or placeholder | Reuse `imageAssetId` and `/api/assets/[assetId]` |
| 8. Immediate cuts | Replace the current image with no transition |
| 9. All-hidden empty state with a way back | Empty preview renders `Empty` and an editor return control |
| 10. Preview images require the signed-in owner | Preview page checks session and ownership; images stay on the asset route |

### Risks

- Cache Components are enabled. Preview session, params, search params, and database reads stay inside `Suspense` and must not use `use cache`.
- `requestFullscreen` needs a user gesture. Header click covers the normal path; refresh uses `点击进入全屏`.
- Esc both leaves browser fullscreen and must return to the editor. Handle Escape and `fullscreenchange` with a single exit guard.
- Authenticated images must use `unoptimized`, otherwise Image Optimization cannot send the session cookie.
- Placeholder versions have empty object keys. Preview cannot assume every slide has an asset.
