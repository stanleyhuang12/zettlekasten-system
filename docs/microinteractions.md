# Roam interaction audit

This audit used Roam's public help content through the [Roam documentation mirror](https://roamdocs.fyi/). Direct public Roam graph URLs exposed only an app shell to the research tools. This is a broad inventory, not a claim of exhaustive live-product testing.

## Implemented minimal pass

| Area | Local behavior |
| --- | --- |
| Page completion | Type `[[` for a filtered page list, paired closing brackets, arrow selection, Enter/Tab acceptance, Escape dismissal, and explicit page creation. Exact titles rank first. |
| Slash menu | Type `/` for TODO, today's page, or current time. Commands replace only the current token. |
| Search | Cmd/Ctrl+K; title matches rank before body mentions; arrows select; Enter opens; Shift+Enter opens alongside; Escape restores editor selection. Typing updates only the results. |
| Tasks | Cmd/Ctrl+Enter cycles plain text → TODO → DOING → DONE → plain text. Click a rendered checkbox to toggle. |
| Editor continuity | Caret and selection survive indentation. Enter splits at the caret; an empty indented block outdents. Shift+Enter adds a soft line break. |
| Block navigation | Up at the beginning / Down at the end moves to the adjacent visible block. Backspace at the start outdents, then merges when at the top level. |
| Multi-block selection | Drag through block text (including from an active editor), Shift+Up/Down at block boundaries, pane-scoped select-all, and Delete/Backspace. Single-block highlighting enters the rich editor with the same text selected. Includes collapsed descendants, supports undo, and Escape cancels. |
| Markdown | Headings, emphasis, highlights, and inline code render as you type in a rich editor; stored Markdown preserves Athens links. Logseq highlights, labeled page links, plain task markers, and formatting shortcuts are supported. Rendered raw HTML stays escaped; pasted HTML is parsed through the rich editor schema. |
| Clipboard | Native rich text copy/cut/paste, structured block clipboard with fresh IDs, nested list/Markdown/HTML paste, and selection replacement with undo. |
| Block movement | Alt+Shift+Up/Down moves an entire subtree among siblings. |
| Undo | Cmd/Ctrl+Z and Cmd/Ctrl+Shift+Z undo/redo text and structural changes in this session, up to 100 snapshots. |
| Feedback | Focus and selected rows, compact keyboard hints, viewport-clamped completion, preserved page scroll, reduced-motion support, pane-aware editor focus. |

Boundary navigation and visual treatments are local design choices; these are not claims of exact Roam behavior.

## Broader inventory deferred

- `#` tags, `((` block reference completion, `::` attributes, inline previews: [Search](https://roamdocs.fyi/help/search).
- More date/formatting commands and a full command palette: [Commands](https://roamdocs.fyi/help/commands), [Command palette](https://roamdocs.fyi/help/command-palette).
- Bullet zoom, breadcrumbs, richer daily-note navigation: [Navigation](https://roamdocs.fyi/help/navigation). Local bullets still collapse a subtree or edit a leaf.
- Drag/drop, context menus, copy references: [Blocks](https://roamdocs.fyi/help/blocks).
- Live block references, aliases, embeds: [Block references](https://roamdocs.fyi/help/block-references).
- Multiple pinned, resizable sidebar windows: [Right sidebar](https://roamdocs.fyi/help/right-sidebar).
- Grouped/filterable backlinks and converting unlinked mentions: [Linked references](https://roamdocs.fyi/help/linked-references).

Additional source behaviors: [Page references](https://roamdocs.fyi/help/page-references), [TODO/DONE](https://roamdocs.fyi/help/todo-done), [Key commands](https://roamdocs.fyi/help/key-commands), [Soft line breaks](https://roamdocs.fyi/help/adding-soft-line-breaks-in-a-block).

## Validation

Automated tests cover token boundaries, preserving surrounding prose, completion choices, subtree movement, links/backlinks, indentation, and backup validation. Safari checks exercised paired brackets and completion acceptance, slash insertion, task rendering, search/editor focus restoration, and structural undo. Temporary note edits were undone.

The rich editor browser regression check (`npm run test:browser`) uses an isolated browser profile and temporary local server. It covers live formatting, inline copy/cut/paste, collapsed subtree copies, nested HTML paste, undo, autocomplete, and selecting text for formatting. It does not modify the user’s browser notes or system clipboard.
