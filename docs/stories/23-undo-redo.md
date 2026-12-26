# 23. Undo and redo

- Order: 23
- Phase: P3
- Depends on: 07, 13, 15, 20, 22

## Description

Add per-deck undo and redo for structure changes, prompt and template changes, generation, and inpaint. Image undo restores the previous version. At least the current session is undoable after refresh; persisting the last N steps across sessions is included here.

## Acceptance criteria

1. Header undo and redo controls are enabled when the corresponding stack is non-empty.
2. `Cmd/Ctrl+Z` undoes. `Shift+Cmd/Ctrl+Z` redoes.
3. Undo covers add, delete, reorder, lock, hide, outline edits, system-prompt edits, template change, full-slide regenerate, region inpaint, and chat-triggered versions of those actions.
4. Image undo points the slide back at the previous version and shows that composed image. Older objects stay in RustFS.
5. A new edit after undo clears the redo stack.
6. Undo and redo apply only to the current deck.
7. After refresh, the last N commands for that deck can still be undone, with N at least covering the current session.
8. Undo of a delete restores the slide, its order, and its current version.
9. Commands are stored in the `command` table from story 01, using the frozen payload shape or a documented compatible extension.
