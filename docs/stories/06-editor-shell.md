# 06. Editor shell

- Order: 06
- Phase: P0
- Depends on: 05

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
