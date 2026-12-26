# 13. Deck system prompt

- Order: 13
- Phase: P1
- Depends on: 12

## Description

Make the deck-wide system prompt part of generation, and let the user apply a changed prompt to unlocked slides without silently redrawing the deck.

## Acceptance criteria

1. The center-bottom field edits the deck system prompt and saves it.
2. New slide generation includes the current system prompt.
3. Changing the prompt does not redraw existing slides by itself.
4. After a prompt change, the user can confirm "regenerate unlocked slides with the new prompt".
5. That action starts a generation job for unlocked slides only. Locked slides keep their current images.
6. Hidden unlocked slides are included in the redraw. Hidden is not the same as locked.
7. Cancel leaves existing images unchanged.
8. The new prompt and regenerated versions persist after refresh.
