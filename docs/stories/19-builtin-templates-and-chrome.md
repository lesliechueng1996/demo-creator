# 19. Built-in templates and chrome

- Order: 19
- Phase: P2
- Depends on: 02, 13

## Description

Add built-in templates with a style layer and a chrome layer. New decks can pick a template. After generation, header, footer, logo, and page number are composited onto the content image so those elements stay consistent.

## Acceptance criteria

1. A migration creates `template` with name, preview asset, canvas, header, footer, logo, style notes, safe area, and nullable owner id. Empty owner id means built-in.
2. The product ships a small set of built-in templates with preview images stored in RustFS.
3. Creating a deck lets the user pick a template or skip to the default template.
4. Slide prompts include the template style notes and safe-area instruction.
5. After a slide image is generated, the server composites chrome onto the content image and stores the composed result.
6. Editor, preview, and thumbnails use the composed image.
7. Page numbers in the footer match visible slide order when the template enables page numbers.
8. Changing slide order updates composed page numbers for templates that show them.
9. Built-in templates are readable by every signed-in user and not editable by regular users.
