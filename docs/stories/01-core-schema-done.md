# 01. Core schema

- Order: 01
- Phase: P0
- Depends on: existing Better Auth user tables

## Description

Add the Postgres tables that the workspace needs from the first editor build: folders, decks, slides, slide versions, assets, and undo commands. Freeze slide-version and command shapes now so generation, inpaint, and undo can attach later without a rewrite.

Binary files are not stored in Postgres. Asset rows only keep object keys and file metadata.

Better Auth tables keep their existing foreign keys. Every table created by this project stores related ids as plain columns. Postgres does not enforce those relationships. Application code checks existence, ownership, and delete order.

## Acceptance criteria

1. A Drizzle migration creates `folder`, `deck`, `slide`, `slide_version`, `asset`, and `command`. These tables have no foreign keys. Related ids are stored as columns and enforced in application code.
2. A folder belongs to one user and may point at a parent folder. A deck belongs to one user and may sit in a folder or at the library root.
3. A deck stores title, optional folder id, canvas size defaulting to 16:9, system prompt, and status.
4. A slide stores deck id, order, locked, hidden, outline JSON, and current version id.
5. A slide version stores content / composed / thumbnail object keys, prompt, and source (`generate` / `inpaint` / `restore` / `placeholder`).
6. An asset stores object key, MIME type, width, height, and byte size.
7. A command stores deck id, type, payload, inverse payload, and affected version ids.
8. `template_id` on deck is nullable so templates can land in a later story.
9. Existing auth tables and login still work after the migration.

## Plan

This story adds schema and a migration only. Library UI, editor UI, business APIs, RustFS, templates, jobs, chat, and search stay in later stories.

### Scope

Create these tables:

- `folder`
- `deck`
- `slide`
- `slide_version`
- `asset`
- `command`

Leave these tables to the stories that introduce them:

- `job` — story 10
- `chat_message` — story 15
- `research_source` — story 17
- `template` — story 19

### Constraint rule

- Keep the foreign keys already present on Better Auth tables: `session.user_id` and `account.user_id`.
- Do not add `FOREIGN KEY`, `REFERENCES`, `ON DELETE`, or `ON UPDATE` on any table this project creates.
- Do not call Drizzle `.references()` in workspace schema files.
- Store related ids as `text` columns. Add indexes for lookup. Keep uniqueness that is not a relationship, such as `asset.object_key` and `(slide_id, version)`.
- Drizzle `defineRelations` / `defineRelationsPart` may still describe logical joins for `db.query`. Those declarations are not database constraints.
- Later stories that add `job`, `chat_message`, `research_source`, and `template` follow the same rule.

Application code owns every relationship check:

- The referenced row exists.
- The row belongs to the signed-in user.
- A folder parent belongs to the same user, and a move cannot create a cycle.
- `deck.folder_id`, when set, points at a folder owned by the same user.
- `slide.current_version_id`, when set, points at a `slide_version` of that same slide.
- Deletes run in a transaction and remove dependent rows in code: deck delete removes slides, versions, assets, and commands; empty-folder delete is rejected while child folders or decks still point at it.
- User deletion, if added later, also removes that user's workspace rows in code. Auth tables continue to cascade among themselves.

### Shared column choices

- Primary keys are `text`, matching Better Auth `user.id`.
- Timestamps follow the existing auth tables: `created_at`, and `updated_at` where the row is edited.
- Canvas is stored as `canvas_width` and `canvas_height`, defaulting to `1920` and `1080`.
- Deck status is `drafting` or `ready`. A confirmed outline that has not finished generating stays `drafting`.
- `deck.brief` is optional in this story. Spec section 16 does not list it. Story 11 needs the original brief to survive a failed outline job; that story can add the column, or store the brief on the outline job / chat thread.

### `folder`

| Column | Notes |
| --- | --- |
| `id` | text PK |
| `user_id` | owner id, no FK |
| `parent_id` | nullable parent folder id, no FK; null means library root |
| `name` | required |
| `created_at` / `updated_at` | timestamps |

Indexes: `(user_id)`, `(user_id, parent_id)`.

### `deck`

| Column | Notes |
| --- | --- |
| `id` | text PK |
| `user_id` | owner id, no FK |
| `folder_id` | nullable folder id, no FK; null means library root |
| `title` | required |
| `template_id` | nullable text, no FK; template table arrives in story 19 |
| `canvas_width` / `canvas_height` | default 1920 / 1080 |
| `system_prompt` | text, default `''` |
| `status` | `drafting` \| `ready`, default `drafting` |
| `brief` | optional, see above |
| `created_at` / `updated_at` | library list uses updated time |

Indexes: `(user_id, updated_at)`, `(folder_id)`.

`title` is the library and editor name. `system_prompt` is the deck-wide image instruction. `brief` is the original fuzzy request used to draft the outline.

### `slide`

| Column | Notes |
| --- | --- |
| `id` | text PK |
| `deck_id` | deck id, no FK |
| `order` | integer, starting at 1 |
| `locked` / `hidden` | boolean, default false |
| `outline` | jsonb, shape below |
| `current_version_id` | nullable version id, no FK |
| `created_at` / `updated_at` | timestamps |

Index: `(deck_id, order)`. Do not unique `(deck_id, order)` yet, so story 08 can reorder without a temporary numbering pass.

`slide.outline` is the per-slide content plan, not the rendered image. The outline panel edits this JSON. Image generation reads it when writing the slide prompt. Editing the outline does not rewrite `slide_version`.

```ts
type SlideOutline = {
  title: string;
  bullets: string[];
  suggestedVisual: string;
  citations: Array<{
    title: string;
    url: string | null;
    snippet: string;
    sourceId?: string;
  }>;
};
```

| Field | Meaning |
| --- | --- |
| `title` | Intended slide title. It goes into the image prompt. In-slide text is painted by the image model. |
| `bullets` | Short points for this slide. |
| `suggestedVisual` | Layout or visual hint for the image model, such as a comparison or a chart. It is not printed as body copy. |
| `citations` | Sources that belong on this slide. Search rows themselves land later in `research_source`. |
| `citations[].title` | Source title shown in outline and chat. |
| `citations[].url` | Source URL. Null is allowed; title and snippet still show. |
| `citations[].snippet` | Retrieved excerpt. Prompts use a truncated, deduped subset. |
| `citations[].sourceId` | Optional id of a later `research_source` row. |

A P0 starter slide uses `{ title: "", bullets: [], suggestedVisual: "", citations: [] }`. Locked slides keep outline read-only.

Because `slide.current_version_id` and `slide_version.slide_id` point at each other only in code, insert order is free of circular FK errors: insert the slide, insert the version, then set `current_version_id`.

### `slide_version`

A `slide` is the page slot. A `slide_version` is one snapshot of that page's images and prompt. Regeneration and inpaint insert a new row and leave older rows for undo. `slide.current_version_id` selects the snapshot currently shown.

| Column | Notes |
| --- | --- |
| `id` | text PK |
| `slide_id` | slide id, no FK |
| `version` | integer, starts at 1 per slide |
| `content_key` | nullable object key for the content image, before chrome |
| `composed_key` | nullable object key for the chrome-composited image used by editor, preview, and export |
| `thumbnail_key` | nullable object key for the small image |
| `prompt` | prompt actually sent to the image model; nullable for placeholders |
| `source` | `generate` \| `inpaint` \| `restore` \| `placeholder` |
| `created_at` | timestamp |

Unique: `(slide_id, version)`.

Placeholder rows may leave the three keys empty. Until templates land, `composed_key` may equal `content_key`.

Successful versions are insert-only. Undo of an image change usually rewrites `slide.current_version_id` and leaves old version rows in place. `source = restore` stays available if a later undo implementation writes a restore snapshot.

Writes that insert or delete `slide_version` rows:

- Create deck: one starter slide with a `placeholder` version.
- Add slide: one `placeholder` version.
- Confirm outline and generate the draft: each successful slide inserts `generate` and becomes current. A failed slide or failed object write leaves the previous version current.
- Regenerate unlocked slides after a system-prompt change, regenerate one slide, or chat redraw: insert `generate`.
- Region inpaint: insert `inpaint`.
- Change template and recomposite chrome: insert a new version so undo can restore the previous composed image. Content key may be reused; composed and thumbnail keys change.
- Delete slide or deck: application code deletes the version rows. Undo of delete must still be able to restore the slide and its current version, so version rows stay until the command can no longer restore them.

These actions do not write `slide_version`: rename, outline edit, lock, hide, reorder, and saving a system prompt without confirming redraw.

### `asset`

| Column | Notes |
| --- | --- |
| `id` | text PK |
| `user_id` | owner id, no FK |
| `deck_id` | nullable deck id, no FK |
| `slide_version_id` | nullable version id, no FK |
| `object_key` | required, unique |
| `mime_type` | required |
| `width` / `height` | nullable integers |
| `byte_size` | required integer |
| `created_at` | timestamp |

Indexes: `(user_id)`, `(deck_id)`, `(slide_version_id)`.

`slide_version` keeps the three object keys for the current read path. `asset` keeps file metadata, ownership lookup, and later cleanup. Template previews and export files can reuse this table before those stories add their own tables. Binary data stays in RustFS.

### `command`

Story 24 stores undo history here, so the row shape is frozen now.

| Column | Notes |
| --- | --- |
| `id` | text PK |
| `deck_id` | deck id, no FK |
| `seq` | integer, increasing per deck |
| `type` | command type, see below |
| `payload` | jsonb, forward operation |
| `inverse_payload` | jsonb, undo operation |
| `affected_version_ids` | jsonb string array, default `[]` |
| `undone_at` | nullable timestamp |
| `created_at` | timestamp |

Unique: `(deck_id, seq)`. Index: `(deck_id, seq)`.

A new edit after undo deletes rows with `undone_at` set, which clears the redo stack.

| Type | Payload | Inverse |
| --- | --- | --- |
| `slide.add` | `slideId`, `order`, initial outline | remove that slide |
| `slide.delete` | `slideId` | snapshot of order, locked, hidden, outline, current version id |
| `slide.reorder` | new `slideIds` order | previous order |
| `slide.lock` | `slideId`, `locked` | opposite boolean |
| `slide.hide` | `slideId`, `hidden` | opposite boolean |
| `slide.outline` | `slideId`, new outline | previous outline |
| `deck.system_prompt` | new prompt | previous prompt |
| `deck.template` | new `templateId` | previous `templateId` |
| `slide.regenerate` | `slideId`, `fromVersionId`, `toVersionId` | point current back to `fromVersionId` |
| `slide.inpaint` | same as regenerate, plus the selection rectangle | point current back to `fromVersionId` |

Image commands fill `affected_version_ids` with the old and new version ids. Undo changes pointers. Older objects stay in RustFS.

### Implementation steps

1. Add workspace schema under `lib/db/schema/`, matching the existing `pgTable` and `defineRelationsPart` style. Re-export from `lib/db/schema/index.ts`. Do not add `.references()`.
2. Merge workspace relations into the Drizzle client in `lib/db/index.ts`. The client currently loads only `authRelations`.
3. Leave Better Auth schema generation alone. Do not run `auth:generate` as part of this story. New tables must not change `user`, `session`, `account`, or `verification`.
4. Generate a migration with the existing Drizzle flow (`bun db:generate`, then `bun db:migrate`). Review the SQL: new tables, indexes, and unique constraints only. No `FOREIGN KEY` on the new tables. No `DROP` or `ALTER` on auth tables.
5. Apply the migration on a database that already has the auth tables. Confirm login, session, and seed user still work.
6. Insert a sample folder, deck, slide, placeholder version, and command through application-style writes. Confirm the circular slide/version ids can be stored without database FKs.
7. Do not change the post-login home page in this story.

### Checks against acceptance

| Criterion | Plan |
| --- | --- |
| 1. Six tables, no foreign keys | Migration creates the tables with id columns and indexes only |
| 2. Nested folders; deck in folder or root | nullable `parent_id` and `folder_id`, checked in code |
| 3. Deck fields and 16:9 default | title, folder id, canvas width/height, system prompt, status |
| 4. Slide fields | order, locked, hidden, outline JSON, current version id |
| 5. Version keys, prompt, source | includes `placeholder` |
| 6. Asset metadata | object key, MIME type, width, height, byte size |
| 7. Command fields | type, payload, inverse payload, affected version ids, plus `seq` |
| 8. Nullable `template_id` | text column, no template table, no FK |
| 9. Login still works | auth tables unchanged |

### Risks

- Application code must enforce every relationship the database no longer checks. Later API stories need shared helpers for ownership and existence, and deletes must run in transactions.
- Placeholder versions need nullable image keys, or story 06 cannot insert a starter slide.
- `(deck_id, order)` uniqueness would complicate thumbnail drag-reorder in story 08.
- Command payloads stay jsonb, with TypeScript types beside the schema. Story 24 may extend them only in a compatible way.
