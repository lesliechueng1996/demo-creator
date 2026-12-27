# 11. Outline from a fuzzy brief

- Order: 11
- Phase: P1
- Depends on: 10

## Description

Let the user start a deck from a vague description. The server calls an LLM, optionally asks a few gap questions, and writes a structured outline. Search may stay stubbed or switched off in this story.

## Acceptance criteria

1. LLM calls run only on the server. Provider keys are not exposed to the browser.
2. From the editor, the user can submit a fuzzy brief for a new or empty draft deck.
3. The system may ask 1–3 follow-up questions about audience, duration, or must-have conclusion. The user can answer or choose to draft immediately.
4. An `outline` job produces per-slide title, bullets, and suggested visual. Slide count defaults to 8–12 when the brief does not specify a length, and never exceeds 30.
5. Generation language follows the brief.
6. If search is disabled or stubbed, the outline still completes and is marked as having no external sources.
7. Outline results are stored on the deck slides and shown in the right-hand outline panel.
8. A failed outline job shows the error and a retry action. The brief text is not lost.
9. Each LLM call is recorded with deck id, job id, and timestamp for later cost review.
