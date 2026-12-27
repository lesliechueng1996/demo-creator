# 20. Custom templates

- Order: 20
- Phase: P2
- Depends on: 19

## Description

Let a user create a private template by setting chrome fields and uploading header, footer, or logo images.

## Acceptance criteria

1. The user can create a custom template with name, header, footer, page-number toggle, logo position, style notes, and safe area.
2. The user can upload header, footer, logo, and preview images. Files are stored in RustFS and served through authenticated asset routes.
3. The user can edit and delete their own custom templates.
4. Custom templates appear in that user's template picker and are hidden from other users.
5. A deck can be created with a custom template. Generation and chrome compositing use that template.
6. Deleting a custom template that is still used by a deck is rejected, or the deck is switched to the default template after confirmation. The chosen rule is implemented consistently and stated in the UI.
7. Invalid uploads (wrong type or oversized file) are rejected with a clear error.
