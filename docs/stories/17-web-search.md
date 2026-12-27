# 17. Web search

- Order: 17
- Phase: P2
- Depends on: 11, 15

## Description

Add a server-side web search integration for topic background, literature, and fact checks. Search runs during outline drafting, when the user asks to look something up, and when chat needs to verify a fact.

## Acceptance criteria

1. A migration creates `research_source` with deck id, optional slide id, title, URL, snippet, and retrieved-at time.
2. Search calls run only on the server. Provider keys stay off the browser.
3. Drafting an outline can start a `research` job before or as part of outline generation.
4. The user can ask chat to search a topic. Results are stored on the deck.
5. Chat that contains checkable facts can trigger search before the assistant answers.
6. Search notes passed into later prompts are truncated and deduplicated.
7. If search fails, outline or chat still continues and the UI states that no external sources were retrieved.
8. Search can be switched off in configuration. With search off, drafting still works as in story 11.
9. Each search call is recorded with deck id, job or message id, and timestamp.
10. Research sources are visible only to the deck owner.
