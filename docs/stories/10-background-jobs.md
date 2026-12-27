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
