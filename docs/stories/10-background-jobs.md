# 10. Background jobs

- Order: 10
- Phase: P1
- Depends on: 03, 07

## Description

Add the async job model used by outline, search, generation, inpaint, and export. The editor must stay usable while a job runs, and a refresh must restore progress.

## Acceptance criteria

1. A migration creates `job` with deck id, type, status, progress, error, and timestamps.
2. Supported types include `research`, `outline`, `generate_deck`, `generate_slide`, `inpaint`, and `export`.
3. Status moves `queued` → `running` → `succeeded` | `failed` | `cancelled`.
4. A deck can have only one content-mutating generation job in `queued` or `running` at a time. A second start is rejected or queued behind the first, and the UI explains why.
5. The editor header shows the current job and progress, for example `4/10 slides`.
6. Reloading the editor restores in-flight job status and progress.
7. A failed job stores an error message and can be retried.
8. Starting, cancelling, and retrying a job use Server Actions. Polling the current job uses `GET /api/decks/[deckId]/jobs/current`. Both check session and deck ownership.
9. The browser never talks to model providers or RustFS with server credentials while polling job status.

## Plan

This story adds the job model and a runnable stub. It does not call an LLM, image model, or RustFS. Stories 11 and 13 attach real `outline` and `generate_deck` handlers later.

### Scope

Do:

- Create the `job` table
- Support the six job types, five statuses, progress, stored errors, and retry
- Allow only one content-mutating job in `queued` or `running` per deck; reject a second start and explain why in the UI
- Start, cancel, and retry through Server Actions; poll with `GET /api/decks/[deckId]/jobs/current`
- Load the current job in the editor Server Component so refresh restores in-flight or failed jobs
- Show the current job and progress in the header, for example `4/10`
- Add temporary stub controls that can succeed, fail, cancel, and retry
- Delete a deck's job rows when the deck is deleted

Leave to later stories:

- Real outline, search, image generation, inpaint, and export
- Workflow SDK, Redis, React Query, or SWR
- Queueing a second start behind the first
- README changes

### Data model

Add `job` to `lib/db/schema/workspace-schema.ts` with no foreign keys. Update relations in `lib/db/schema/index.ts`.

| Column | Notes |
| --- | --- |
| `id` | text PK |
| `deck_id` | deck id, checked in application code |
| `type` | `research` \| `outline` \| `generate_deck` \| `generate_slide` \| `inpaint` \| `export` |
| `status` | `queued` \| `running` \| `succeeded` \| `failed` \| `cancelled` |
| `progress_current` / `progress_total` | integers, default 0; header renders `4/10` from these |
| `error` | nullable text |
| `payload` | jsonb, default `{}`; this story stores stub flags such as `{ stub: true, failAt: 5 }` |
| `created_at` / `updated_at` | timestamps |
| `started_at` / `finished_at` | nullable timestamps for worker recovery |

Indexes: `(deck_id, created_at)`, `(status, created_at)`, and a partial unique index so one deck can have only one in-flight content-mutating job. Application code still checks first and returns a Chinese error; the index is a concurrency backstop.

Generate and apply the migration with the existing Drizzle flow. `deleteUserDeck` also deletes that deck's job rows.

### Status and mutex

- Content-mutating types: `outline`, `generate_deck`, `generate_slide`, `inpaint`
- `research` and `export` do not take this lock
- A second mutating start is rejected with `当前演示文稿已有生成任务在进行，请等待完成或取消后再试。`
- Current job: newest `queued` or `running` row; otherwise newest `failed` row so refresh still shows retry; `succeeded` and `cancelled` leave the header

Retry is allowed only for `failed`. Reset the same row to `queued`, clear error, progress, and `finished_at`, and keep `payload`. Reject retry if a mutating job is already in flight.

Cancel marks `queued` or `running` as `cancelled`. The worker checks status on every step and updates only while the row is still `running`.

### Bun Worker

Run jobs on a Bun `Worker` thread, started from `instrumentation.ts` after the seed user. Keep the existing nodejs runtime and production-build guards.

- `domain/jobs/worker.ts` is the Worker entry. It must not import `server-only`.
- The Next.js main thread starts `new Worker(...)` and posts a wake message after enqueue or retry.
- Use a `globalThis` singleton so `next dev` reload does not spawn multiple workers.
- On worker start, mark leftover `running` jobs as `failed` with `任务中断，请重试。`
- Claim one `queued` job with `FOR UPDATE SKIP LOCKED`, set it `running`, then dispatch by type.
- Stub handler: `payload.stub === true`, 10 steps, about 400ms each, updates `progress_current`.
- A non-stub type with no real handler fails with `该任务类型尚未实现。`
- One job at a time in this story. Per-slide concurrency of 2–3 belongs to story 13.

`lib/` must not import `domain/`. Instrumentation may import domain.

### Domain, actions, polling

- `domain/jobs/types.ts`: client-safe `JobDto` and unions
- `domain/jobs/schema.ts`: Zod validation
- `domain/jobs/index.ts`: `server-only` reads and writes for pages, actions, and the poll route
- Worker runtime lives beside the Worker entry and talks to Postgres directly

Actions live in `app/(app)/decks/[deckId]/_actions/jobs.ts`:

- `startDeckJobAction`
- `cancelDeckJobAction`
- `retryDeckJobAction`

Each action uses `runWorkspaceAction`, then `refresh()` and `revalidatePath`. Mutex conflicts return the Chinese `ConflictException` message.

`GET /api/decks/[deckId]/jobs/current` uses `requireApiSession`, `requireOwnedDeck`, and `withApiHandler`. It returns `{ job: JobDto | null }` with `Cache-Control: private, no-store`. It does not call model providers or RustFS.

The editor page reads the current job inside the existing `Suspense` boundary and passes `initialJob` to the client. Do not use `use cache`.

### Editor UI

Header copy is Chinese:

- In flight: type label plus progress, for example `正在生成 4/10`
- Failed: show `error` and `重试`
- Queued or running: show `取消`
- Second start: show the mutex reason

Temporary stub controls for this story only:

- `试运行` starts a stub `generate_deck` job with total 10
- `模拟失败` starts the same job with `failAt = 5`
- Disable a second stub start while a job is in flight; the server still rejects it

Poll with `fetch` about once a second while the job is `queued` or `running`. Do not poll through a Server Action. Stop at a terminal status, then `router.refresh()`. Refresh restores from `initialJob`.

Title edits, slide selection, preview, and the system prompt stay usable while a job runs.

### Implementation steps

1. Write this plan into the story file.
2. Add the `job` schema, relations, and migration; delete job rows with the deck.
3. Implement `domain/jobs` reads, mutex, cancel, retry, and current-job lookup.
4. Start the Bun Worker from `instrumentation.ts`; stub handler updates progress, can fail, and honors cancel.
5. Add Server Actions and `GET /api/decks/[deckId]/jobs/current`.
6. Load the current job on first paint; add header progress, stub controls, cancel, retry, and polling.
7. Verify in the browser, including unauthenticated 401 and cross-user 404.
8. Run `bun run build` and confirm it succeeds.

### Checks against acceptance

| Criterion | Plan |
| --- | --- |
| 1. Migration creates `job` | Schema plus migration with the listed columns |
| 2. Six types | Stored and validated; stub uses `generate_deck` |
| 3. Status machine | Worker, cancel, and retry cover the five statuses |
| 4. One mutating job | Second stub start is rejected and the header explains why |
| 5. Header progress | Stub shows `n/10` |
| 6. Reload restores progress | Refresh mid-run still shows the in-flight job |
| 7. Failed jobs retry | Simulated failure stores error and retry runs again |
| 8. Actions and poll route check session and ownership | Actions use `requireSession`; GET uses `requireApiSession` and `requireOwnedDeck` |
| 9. Browser never uses server credentials | Polling hits only the app GET route |

### Risks

- Bun `Worker` is experimental, especially `terminate()`. Keep one long-lived worker and recover leftover `running` jobs on start.
- Next.js bundling can break a relative Worker path. Resolve `domain/jobs/worker.ts` from `process.cwd()`.
- `next dev` reload can call `register()` again; the singleton must reuse the existing worker.
- Partial unique index conflicts must map to the same Chinese mutex error.
- Job reads and the poll route must not use `use cache`.
- Stub controls are temporary; stories 11 and 13 replace them and keep the job model, polling, and header.
- A killed process fails the running job; this story does not auto-resume.
