# 07. Editor shell

- Order: 07
- Phase: P0
- Depends on: 06

## Description

Build the signed-in editor layout from the functional spec, using placeholder slide images. Later stories fill chat, generation, templates, undo, and export into this shell.

Layout: header on top; below it, left to right, collapsible menu, thumbnails, center stage with the slide image above the deck system prompt, and a right panel for chat or outline.

## Acceptance criteria

1. Opening a deck shows header, menu, thumbnail column, center stage, system-prompt area, and right panel.
2. Header shows back-to-library, editable deck title, save state, and placeholders or disabled controls for undo, redo, preview, and export until those stories land.
3. The menu collapses to icons and expands again. It includes library entry and slide actions.
4. Thumbnails list slides in order with page numbers. Clicking a thumbnail selects that slide.
5. The center stage shows the selected slide image through the authenticated asset route, or a placeholder if no image exists yet.
6. The system-prompt field is visible and loads the deck value. Saving it persists after refresh. Redraw-on-prompt-change is not required in this story.
7. The right panel can switch between chat and outline. Both may be empty placeholders in this story.
8. UI copy is Chinese.
9. Reloading the editor restores the same deck, selected slide, and layout state needed to continue editing.

## Plan

This story replaces the stub `/decks/[deckId]` page with the editor shell. Slides still use placeholders. Chat, generation, templates, undo, and export stay in later stories.

### Scope

Do:

- Replace the stub editor page with header, collapsible menu, thumbnails, center stage, system prompt, and right panel
- Header: back to library, editable title, save state, disabled undo / redo / preview / export, user email, and sign out
- Collapsible menu with a library entry and disabled slide actions
- Thumbnails in slide order with page numbers; click to select
- Center stage loads the slide image through `GET /api/assets/[assetId]`, or shows a placeholder
- Load, save, and restore the deck system prompt after refresh
- Right panel switches between empty chat and outline placeholders
- Restore the same deck, selected slide, collapsed menu, and right-panel tab after refresh
- Chinese UI copy

Leave to later stories:

- Add, delete, reorder, lock, and hide slides — story 08
- Preview, job progress, outline editing, generation, redraw after a prompt change, chat, templates, undo, and export

Do not change the schema, add `/api` routes, or update the README.

### Layout and shell

The current `(app)` layout puts a shared top bar on every signed-in page. The editor needs its own header.

- `(app)/layout.tsx` keeps the full-height shell and the signed-in check
- Move the existing library top bar onto the library page so the library looks the same
- The editor page renders its own header, including email and sign out

On narrow screens the menu and right panel can collapse so the center stage stays usable.

### URL state

Keep editor state in the URL, the same way the library uses `/?folder=`:

- `slide`: current slide id; missing or invalid values fall back to the first slide
- `menu=collapsed`: icon-only menu; default is expanded
- `panel=outline`: right panel shows outline; default is chat

Extend `deckHref` so it can include these params. Thumbnail clicks, menu collapse, and panel switches use `router.replace`. Refresh restores the same state.

### Data flow

- The editor Server Component reads the deck and slides from `domain/`
- Title edits reuse `renameDeckAction`
- System-prompt saves live in `app/(app)/decks/[deckId]/_actions/` because only the editor uses them
- Images keep using `GET /api/assets/[assetId]`
- `params`, `searchParams`, session, and database reads stay inside `Suspense`; do not use `use cache`

### Domain

Extend `domain/decks/`:

- Add `systemPrompt` and canvas size to the editor deck DTO
- Add `EditorSlideDto`: `id`, `order`, `locked`, `hidden`, `imageAssetId`, `thumbnailAssetId`
- `getOwnedDeckEditor(userId, deckId)` checks ownership and returns the deck plus slides ordered by `order`
- Stage image prefers `composedKey`, then `contentKey`; thumbnails use `thumbnailKey`; map those keys to the current user's `asset.id`
- Placeholder versions leave all three keys empty, so both asset ids are `null` and the UI shows a placeholder
- `updateDeckSystemPrompt` allows an empty string, trims the value, and enforces a length cap
- Title saves still go through `updateUserDeck`. Do not put system-prompt writes on the library rename / move path

### UI

Page components live in `app/(app)/decks/[deckId]/_components/`. Add missing shadcn components to `components/ui/`: `textarea` and `tabs`.

- Header: back link to `folderHref(deck.folderId)`; title input saves on blur or Enter; save state shows 已保存 / 保存中 / 保存失败; undo, redo, preview, and export are disabled
- Menu: expanded shows labels, collapsed shows icons; 资料库 is active; add / delete / lock / hide stay disabled in this story
- Thumbnails: `ScrollArea` list, page numbers start at 1, current slide is highlighted; missing thumbnails show a placeholder
- Stage: 16:9 area; when `imageAssetId` is set, use `next/image` with `unoptimized` and `src=/api/assets/${id}`
- System prompt: bottom `Textarea`, save on blur, no redraw
- Right panel: `Tabs` for 聊天 and 大纲, each with an empty placeholder

Successful title and system-prompt saves rely on `refresh()` in the action, and also `revalidatePath` the library and editor routes.

### Implementation steps

1. Write this plan into the story file.
2. Split the `(app)` shell so the library top bar returns to the library page.
3. Extend `domain/decks` with editor reads and system-prompt saves.
4. Add the editor Server Action.
5. Implement the editor layout, URL state, placeholders, and Chinese copy.
6. Verify in the browser: open a new deck, edit title, edit system prompt, select a slide, collapse the menu, switch the right panel, refresh, return to the library, and confirm cross-user 404.

### Checks against acceptance

| Criterion | Plan |
| --- | --- |
| 1. Opening a deck shows the six layout regions | Editor page renders header, menu, thumbnails, stage, system prompt, and right panel |
| 2. Header has back, editable title, save state, and disabled later controls | Header includes those controls; undo / redo / preview / export stay disabled |
| 3. Menu collapses and includes library and slide actions | Collapse toggles icon-only mode; library is active; slide actions are disabled |
| 4. Thumbnails list slides in order and select on click | Slides ordered by `order`; click updates `slide` in the URL |
| 5. Stage uses the authenticated asset route or a placeholder | Image uses `/api/assets/[assetId]`; missing keys show a placeholder |
| 6. System prompt loads, saves, and survives refresh | Field loads `systemPrompt`; blur save writes the deck row |
| 7. Right panel switches between chat and outline | Tabs update `panel` in the URL; both panes are empty placeholders |
| 8. UI copy is Chinese | All editor labels and empty states are Chinese |
| 9. Reload restores deck, selected slide, and layout state | Deck comes from the route; `slide`, `menu`, and `panel` come from the URL |

### Risks

- Cache Components are enabled. Editor session, params, search params, and database reads stay inside `Suspense` and must not use `use cache`.
- A Server Action is a public POST. Title and system-prompt saves check session and ownership themselves.
- Authenticated images must use `unoptimized`, otherwise Image Optimization cannot send the session cookie.
- Placeholder versions have empty object keys. The UI cannot assume every slide has an asset.
- Moving the library top bar must leave existing library interactions unchanged.
