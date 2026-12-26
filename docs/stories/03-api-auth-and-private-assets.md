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
