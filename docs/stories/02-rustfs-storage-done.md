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

## Plan

This story adds local RustFS, S3 environment variables, and a server-side storage wrapper. Library UI, editor UI, authenticated asset routes, object-key layout, generation writes, and presigned downloads stay in later stories.

The runtime is Bun. Storage uses `Bun.S3Client`, which speaks S3 and defaults to path-style addressing. Do not add the AWS SDK.

### Scope

Do:

- Run RustFS next to Postgres in Compose, with data under `docker-data/`
- Read the six `S3_*` variables on the server
- Put, get, head, and delete objects in a private bucket
- Keep credentials off the browser bundle
- Document bucket creation and non-default RustFS credentials

Leave to later stories:

- Session checks and private image routes — story 03
- Deck object cleanup — story 06
- Placeholder and generated object keys — stories 06 and 13
- Presigned GET — story 03, if that story chooses redirect over streaming

### Storage client

- Place the wrapper in `lib/storage/`, matching the high-level plan.
- Construct `S3Client` with explicit endpoint, region, bucket, and credentials from config. Do not rely on Bun silently falling back to AWS when a variable is missing.
- Map `S3_FORCE_PATH_STYLE=true` to `virtualHostedStyle: false`. Path-style is required for RustFS.
- Expose `putObject`, `getObject`, `headObject`, and `deleteObject` only.
- Do not set object ACLs. RustFS ACL support is incomplete; buckets stay private through the absence of a public policy.
- `putObject` writes the target key in one call. Do not delete the previous object first. A failed write throws to the caller and leaves any existing object in place.
- Next.js must run on the Bun runtime (`bun --bun next …`) so server code can import `bun`.
- Bun `S3Client` has no create-bucket call. Local setup creates the bucket through the console or an S3 CLI.

### Compose

- Keep the existing Postgres service.
- Add a single-node RustFS service on ports `9000` (S3) and `9001` (console).
- Bind-mount `./docker-data/rustfs` to `/data`.
- Set `RUSTFS_ACCESS_KEY` and `RUSTFS_SECRET_KEY` from the same non-default values as `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`.
- The image runs as UID `10001`. Add a one-shot permission helper so the bind mount is writable.
- Pin the RustFS image tag.

### Environment and docs

- Add the six `S3_*` variables to local `.env`. Do not prefix them with `NEXT_PUBLIC_`.
- Access keys must not contain `/`, because SigV4 treats `/` as a separator.
- Extend `lib/config` with the S3 settings. Validate them when the storage client is first used, so existing seed and login flows still load.
- Replace the placeholder README with local setup notes: Compose, health check, non-default credentials, bucket creation, and a storage check script.

### Implementation steps

1. Write this plan, then add RustFS to `compose.yaml` with persistence, credentials, health check, and the permission helper.
2. Add S3 fields to `lib/config` and local `.env`.
3. Implement `lib/storage/` on `Bun.S3Client` with put, get, head, and delete.
4. Point Next.js `dev` / `build` / `start` at the Bun runtime, and add `bun-types` so TypeScript can import `bun`.
5. Add `scripts/ensure-bucket.ts` and `scripts/check-storage.ts`.
6. Document local setup in `README.md`.
7. Start Compose, create the private bucket, and run the storage check against put / get / head / delete, unauthenticated GET, and failed put.

### Checks against acceptance

| Criterion | Plan |
| --- | --- |
| 1. Compose starts Postgres and RustFS; data under `docker-data/` | New `rustfs` service, bind mount `./docker-data/rustfs` |
| 2. `GET /health` | `curl --fail http://localhost:9000/health` |
| 3. App reads the six `S3_*` variables | `lib/config` plus storage client validation |
| 4. put / get / head / delete with path-style | `lib/storage` on Bun `S3Client`, `virtualHostedStyle` false |
| 5. Bucket is not public-read | No public policy; unauthenticated GET fails |
| 6. Credentials stay on the server | No `NEXT_PUBLIC_S3_*`; storage imported only from server code and scripts |
| 7. Failed put keeps the previous object | Overwrite in place; errors propagate; check script asserts the old bytes remain |
| 8. Local setup notes | README covers credentials, Compose, health, and bucket creation |

### Risks

- Next.js started without `--bun` runs on Node, and `import { S3Client } from "bun"` fails. Scripts must force the Bun runtime.
- Bind-mounted RustFS data fails with permission denied unless the directory is writable by UID `10001`.
- `S3_FORCE_PATH_STYLE` must stay true. Virtual-hosted style needs extra RustFS domain config this project does not use.
- A missing `S3_ENDPOINT` makes Bun fall back to AWS. The storage client must refuse empty required variables.
