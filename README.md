# Demo Creator

Signed-in workspace that turns a brief into an image-based slide deck.

## Local setup

1. Copy `.env.example` to `.env` and replace the placeholder secrets. Use non-default RustFS credentials. The access key must not contain `/`.

```bash
cp .env.example .env
```

Compose reads `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY` from `.env` and starts RustFS with those values. Do not leave the public RustFS defaults `rustfsadmin` / `rustfsadmin`.

2. Start Postgres and RustFS. Data persists under `docker-data/`.

```bash
docker compose up -d
```

3. Confirm the S3 API is healthy.

```bash
curl --fail http://localhost:9000/health
```

The console is at [http://localhost:9001](http://localhost:9001). Sign in with `S3_ACCESS_KEY_ID` and `S3_SECRET_ACCESS_KEY`.

4. Create the private bucket `demo-creator`.

Console: open [http://localhost:9001](http://localhost:9001), create a bucket named `demo-creator`, and leave it private.

Or run:

```bash
bun run storage:ensure-bucket
```

5. Apply the database schema, seed the local user, and check storage.

```bash
bun run db:migrate
bun run db:seed
bun run storage:check
```

`storage:check` puts, heads, gets, and deletes a private object, confirms unauthenticated S3 GETs fail, and confirms a failed put leaves the previous object intact.

6. Start the app on the Bun runtime so server code can use `Bun.S3Client`.

```bash
bun run dev
```

S3 credentials stay in server environment variables. Do not prefix them with `NEXT_PUBLIC_`.
