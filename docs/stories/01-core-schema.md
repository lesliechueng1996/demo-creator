# 01. Core schema

- Order: 01
- Phase: P0
- Depends on: existing Better Auth user tables

## Description

Add the Postgres tables that the workspace needs from the first editor build: folders, decks, slides, slide versions, assets, and undo commands. Freeze slide-version and command shapes now so generation, inpaint, and undo can attach later without a rewrite.

Binary files are not stored in Postgres. Asset rows only keep object keys and file metadata.

## Acceptance criteria

1. A Drizzle migration creates `folder`, `deck`, `slide`, `slide_version`, `asset`, and `command`, with foreign keys to `user` where ownership applies.
2. A folder belongs to one user and may point at a parent folder. A deck belongs to one user and may sit in a folder or at the library root.
3. A deck stores title, optional folder id, canvas size defaulting to 16:9, system prompt, and status.
4. A slide stores deck id, order, locked, hidden, outline JSON, and current version id.
5. A slide version stores content / composed / thumbnail object keys, prompt, and source (`generate` / `inpaint` / `restore` / `placeholder`).
6. An asset stores object key, MIME type, width, height, and byte size.
7. A command stores deck id, type, payload, inverse payload, and affected version ids.
8. `template_id` on deck is nullable so templates can land in a later story.
9. Existing auth tables and login still work after the migration.
