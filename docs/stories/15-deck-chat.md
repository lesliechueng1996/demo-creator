# 15. Deck chat

- Order: 15
- Phase: P1
- Depends on: 07, 10

## Description

Add the per-deck chat thread in the right panel. Replies stream. This story covers conversation, persistence, and visible assistant activity. Tool-driven slide mutation lands in the next story.

## Acceptance criteria

1. A migration creates `chat_message` for a deck, including role, body, cited slide ids, and tool trace.
2. Each deck has one main thread. Opening the editor loads that thread.
3. The user can send a message from the right panel. The assistant reply streams into the thread.
4. Chat UI uses the project's shadcn message / bubble components.
5. The user can attach the current slide as a citation on a message.
6. Tool or job activity appears in the thread, for example that an outline or slide job is running.
7. Messages persist after refresh, in order.
8. Opening the editor loads chat history in a Server Component. Sending a message and streaming the reply use `POST /api/decks/[deckId]/chat`. Both check session and deck ownership.
9. Chat history for one deck is not visible on another deck.
