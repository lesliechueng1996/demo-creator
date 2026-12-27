# 03. API auth and private assets

- Order: 03
- Phase: P0
- Depends on: 01, 02

## Description

Require a signed-in session on every business API, and serve stored files only after session and ownership checks. The browser never receives RustFS application credentials.

## Acceptance criteria

1. Unauthenticated requests to business APIs return 401.
2. Unauthenticated visits to app pages still redirect to `/login`.
3. A user cannot read or write another user's folder, deck, slide, asset, or job. Cross-user access returns 404 or 403.
4. `GET` for a slide image, thumbnail, template asset, or export file requires a valid session and deck or template ownership.
5. The image route either streams the RustFS object or redirects to a short-lived presigned GET issued only after those checks.
6. Guessing an object key without ownership does not return the file.
7. Sign-up remains disabled. Existing email login still works.

## Plan

This story adds API session checks, ownership helpers, and a private asset route. Folder and deck CRUD, library UI, editor UI, object-key layout, generation writes, and job APIs stay in later stories.

Image reads stream the RustFS object through the app. This story does not issue presigned GET URLs.

API failures throw HTTP exceptions. Route handlers and helpers do not hardcode 401 / 403 / 404. A shared wrapper maps those exceptions to responses. Next.js has no global API error handler that can rewrite Route Handler responses.

This story does not add a check script and does not change the README.

### Scope

Do:

- Require a real Better Auth session on business APIs
- Add shared ownership helpers for folder, deck, slide, and asset
- Stream private files from RustFS through `GET /api/assets/[assetId]`
- Keep S3 credentials on the server
- Leave page redirects, disabled sign-up, and email login unchanged

Leave to later stories:

- Folder APIs and library UI — story 04
- Deck APIs — story 06
- Editor image URLs — story 07
- Job table and job APIs — story 10
- Template table — story 19
- Export jobs — stories 25 and 26

The `job` table does not exist yet. Story 10 must reuse the same session helper, ownership helpers, and API wrapper.

### Error handling

- Add `HttpException` and subclasses: `UnauthorizedException`, `ForbiddenException`, `NotFoundException`, `InternalServerErrorException`.
- Status codes live on the exception classes and in `withApiHandler`.
- `withApiHandler` catches `HttpException`, returns `{ error: message }` with that status, rethrows Next.js interrupt errors, and maps unknown errors to a generic 500.
- `/api/auth/*` stays on the Better Auth handler and is not wrapped.
- Cross-user folder, deck, slide, and asset access throws `NotFoundException`, so a caller cannot tell whether the row exists.
- `ForbiddenException` is available for later cases that must return 403.

### Session and ownership

- `requireApiSession(request)` calls `auth.api.getSession({ headers: request.headers })`. A missing session throws `UnauthorizedException`. Cookie presence alone is not enough.
- `requireOwnedFolder`, `requireOwnedDeck`, `requireOwnedSlide`, and `requireOwnedAsset` load the row and throw `NotFoundException` when it is missing or belongs to another user.
- A slide has no `user_id`. Ownership goes through its deck.
- An asset checks `asset.user_id`. When `deck_id` is set, the deck must belong to the same user.
- Helpers are server-only. Later business Route Handlers use the same helpers and `withApiHandler`.

### Private assets

- Add `getObjectStream` to `lib/storage/`. Do not add presign.
- `GET /api/assets/[assetId]` requires a session and asset ownership, then streams the object.
- The route accepts an asset id. It does not accept an object key.
- Responses use the asset MIME type and `Cache-Control: private, no-store`.
- Slide images, thumbnails, template assets, and export files all go through this route once those files have `asset` rows.
- A guessed object key has no app route. Direct unauthenticated S3 GETs still fail because the bucket is private.

### Implementation steps

1. Write this plan into the story file.
2. Add HTTP exceptions and `withApiHandler`.
3. Add `requireApiSession` and the ownership helpers.
4. Add `getObjectStream` to the storage wrapper.
5. Add `app/api/assets/[assetId]/route.ts`.
6. Leave `proxy.ts`, Better Auth sign-up settings, and the README unchanged.

### Checks against acceptance

| Criterion | Plan |
| --- | --- |
| 1. Unauthenticated business APIs return 401 | `requireApiSession` throws `UnauthorizedException`; the wrapper maps it |
| 2. Unauthenticated pages still redirect to `/login` | `proxy.ts` and page session gates stay unchanged |
| 3. Cross-user folder / deck / slide / asset access returns 404 or 403 | Ownership helpers throw `NotFoundException` |
| 4. File GET requires session and ownership | `/api/assets/[assetId]` checks session, then `requireOwnedAsset` |
| 5. Stream or short-lived presign after checks | Stream the RustFS object after those checks |
| 6. Guessing an object key does not return the file | No key-based app route; bucket stays private |
| 7. Sign-up stays disabled; email login still works | Better Auth config stays unchanged |

### Risks

- `proxy.ts` only checks that a session cookie exists. API routes must call `getSession`.
- Cache Components are enabled. The asset GET reads cookies, the database, and storage, so it must not use `use cache`.
- Page code can keep using `getSession()` from `next/headers`. Route Handlers pass `request.headers`.
- `withApiHandler` must rethrow Next.js interrupts such as `notFound()` and `redirect()`.
- Built-in templates with an empty owner arrive in story 19. Until then, template-like files are private through `asset.user_id`.
