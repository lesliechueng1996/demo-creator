# 02. RustFS and S3 storage

- Order: 02
- Phase: P0
- Depends on: 01

## Description

Run self-hosted RustFS next to Postgres for local development, and add a server-side S3 client used by the rest of the app. The app talks only to the S3 API: custom endpoint, path-style addressing, private bucket.

## Acceptance criteria

1. `docker compose up` starts Postgres and RustFS. RustFS data persists under `docker-data/`.
2. RustFS S3 API answers `GET /health` on the configured port.
3. The app reads `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_FORCE_PATH_STYLE`.
4. Server code can put, get, head, and delete an object in the private bucket using path-style requests.
5. The bucket is not public-read. Unauthenticated S3 GETs fail.
6. S3 credentials are server-only and never shipped to the browser.
7. A failed put surfaces as an error to the caller. The previous object, if any, stays intact.
8. Local setup notes describe how to create the bucket and set non-default RustFS credentials.
