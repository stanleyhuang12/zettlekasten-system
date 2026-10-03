# Athens: end-to-end experience review and improvement proposals

Reviewed October 3, 2026. Scope: this local prototype, from opening the app through writing, connecting ideas, searching papers, reading and annotating, revisiting work, importing, and recovery. A dedicated review agent independently examined the experience; its findings were reconciled with source inspection and isolated browser checks.

The strongest opportunity is to make Athens a dependable place to develop an argument over time. It already connects writing, references, and source reading unusually closely. First make that loop consistently responsive and recoverable; then help users turn collected material into questions, claims, competing explanations, and useful next actions.

## 1. Evidence and limitations

This is an implementation review with synthetic browser checks, not a user study or a production performance audit. “Observed” below means verified in code or the isolated checks; proposed benefits still need validation. Performance targets are suggested engineering budgets, not measured guarantees.

- Inspected the application, editor, search, graph, reader, persistence, integration code, README, and existing interaction audit.
- Ran `npm test`: **86 passed, 0 failed**.
- Ran `node scripts/check-editor.mjs`, `check-shortcuts.mjs`, `check-reader.mjs`, and `check-resize.mjs`: all passed in Chromium, using the existing bundle.
- Used a separate Chromium context with synthetic notes and intercepted `/api/logseq-import` with a 404. No personal notes, staged imports, browser profile, or real integration account was used for these checks.
- Inspected a 390 × 844 mobile screenshot and confirmed the main search button is hidden.
- Did not test live Google/GitHub authorization, real upstream paper latency, a physical mobile device, screen readers, or WebKit during this review. Existing integration/unit checks are not a substitute for those exercises.

### Small scaling probe

Each synthetic page contained 20 short blocks with one outgoing wiki link per block. After startup, 30 insertions were performed through the active editor command API, separated by 20 ms. Search timing covered synchronous dispatch and result generation for a body term matching every page. Values are milliseconds, from a single local run, without CPU throttling.

| Workspace | Serialized characters after editing | Editor transaction median / p95 | Search handler | Result rows rendered |
| --- | ---: | ---: | ---: | ---: |
| 100 pages / 2,000 blocks | 201,804 | 1.9 / 2.8 | 6.7 | 100 |
| 1,000 pages / 20,000 blocks | 2,078,309 | 8.1 / 9.2 | 79.1 | 1,000 |

The transaction measurement includes synchronous editor work and its save callback, but excludes later storage timers and subsequent paint. Search timing also excludes paint. These are diagnostic samples, not end-to-end input latency, INP, or reliable capacity limits. They support investigating corpus-wide work and unbounded result rendering; they do not establish typing problems for every user.

## 2. Preserve these strengths

- Markdown storage and an immediately editable outline keep capture lightweight.
- Editable backlinks and synchronized main/side views let people work in context.
- PDF quotations retain source location and highlight geometry; quoted source text is protected from accidental edits.
- Search preserves editor selection, and the reader is retained across appropriate UI updates.
- Paper typeahead already has shared caching, stale-response protection, cancellation, and bounded active requests. Preserve these guarantees.
- Graph controls include neighborhood filtering, keyboard operation, and reduced-motion behavior.
- Structural undo, clipboard round trips, reader continuity, and resizing have meaningful regression coverage.
- GitHub backup already stages bounded batches and publishes selected notes together. Improve discoverability and recovery without losing that transaction boundary.

## 3. The end-to-end journey

| Stage | Current experience / friction | Recommended next experience |
| --- | --- | --- |
| Arrive | Demo prose appears in today's page; startup always returns to today. | A clean capture surface, optional example workspace, and a choice between “Resume” and “Today.” |
| Capture | Rich formatting and outline shortcuts work; many capabilities depend on knowing syntax. | Contextual command discovery, a visible new-thought action, and short optional practice prompts. |
| Connect | Wiki links, people, backlinks, and graph exist, but identity rules differ. | Consistent page identity, aliases, block references, and useful explanations of relationships. |
| Retrieve | Search matches page title/body but renders every match and shows the beginning of the page. | Ranked block-level results with the matching passage, context, and direct navigation. |
| Find a paper | Strong exact-title workflow, several sequential remote fallbacks. | Immediate local/cached results, explicit source progress, and direct identifier routes. |
| Read | PDF is beside notes; navigation is previous/next. | Page jump, find-in-document, remembered position, and a deliberate annotate action. |
| Interpret | Selection creates a quote and child block; adding meaning remains entirely manual. | A small choice of “Explain,” “Supports,” “Challenges,” or “Question,” linked to the source. |
| Synthesize | Links show associations; the graph does not distinguish evidence from disagreement. | A question workspace with claims, evidence, alternatives, and unresolved gaps. |
| Return | Pins help, but active page/pane/reader state is not durably restored. | Resume the exact reading/writing context; optionally revisit one unresolved question. |
| Protect / move | Local browser storage, manual exports, fixed-repository backup, snapshot imports. | Clear storage location, recovery states, verified restore, and portable Markdown plus metadata. |

## 4. Prioritized engineering and UX backlog

P0 = protect work and basic access; P1 = improve the core loop; P2 = expand capability after the foundation. Effort is relative: S = contained change, M = coordinated feature, L = architecture or migration. It is not a delivery estimate.

| ID | Priority / effort | Proposal | Why first | Acceptance criterion |
| --- | --- | --- | --- | --- |
| R1 | P0 / M | Preserve invalid stored data and provide recovery | Startup can replace unreadable data | Malformed, unsupported-version, and invalid-shape workspaces remain recoverable without overwriting their original bytes |
| R2 | P0 / S–M | Immediate actionable save-failure state | Known failures remain silent for a minute | First failed persistence attempt produces visible, accessible retry/export actions |
| R3 | P0 / M | Detect conflicting tabs | Whole-workspace snapshots can overwrite newer work | Two-tab edits cannot silently replace each other; conflict copies survive reload |
| U1 | P0 / S | Always-visible search on compact layouts | Main search is hidden on mobile | Touch user opens search from every main view in one action |
| P1 | P1 / M | Incremental indexes and targeted view updates | Corpus-wide work runs on each text edit | Ordinary typing updates only changed blocks and dependent references |
| P2 | P1 / M | Bound and improve search results | 1,000 matches rendered synchronously | First 30–50 useful results appear within budget; more results remain accessible |
| P3 | P1 / M | Separate shell rendering from document updates | Structural actions reconstruct the app | Enter, indent, collapse, and task changes preserve unrelated DOM, focus, and reader state |
| P4 | P1 / M | Lazy-load PDF code and defer staged import | Reading code/import work is on startup path | First editable block appears before reader code or staged-import processing is needed |
| U2 | P1 / M | Separate selecting, copying, highlighting, and annotating | PDF selection currently creates persistent content | Ordinary selection is copyable; explicit annotation creates exactly one source/comment pair |
| U3 | P1 / M | Consistent page identity and lifecycle | Navigation/backlinks/graph can disagree | Case/space variants resolve consistently; rename, merge, and trash preserve links |
| U4 | P1 / M | Resume page, reader, and writing context | Reload loses work context | Reload restores page, pane, reader page, and scroll with a recoverable fallback |
| P5 | P1 / L | Transactional asynchronous persistence and compact undo | Whole-workspace writes/snapshots scale with corpus | Editing one block does not serialize the entire corpus; migration is reversible |
| U5 | P1 / M | Backup/import preview and verification | Restore replaces workspace; attachment coverage is limited | User sees scope, omissions, and restore result before relying on a backup |
| T1 | P2 / M | Question workspace with evidence-linked claims | Converts collection into reasoning | User can form a claim, attach evidence, add an alternative, and identify a next test |
| T2 | P2 / M | Recall and unresolved-question review | Useful ideas otherwise disappear | User can revisit one chosen question with its prior context and defer it easily |

### R1–R3. Make persistence trustworthy

**Observed:** `app.js` parses `athens.local.v1`, falls back to `seed()` when parsing/validation fails, and later calls `save()` during startup. The same key can consequently be overwritten. `save()` catches write failures, but `updateSaveStatus()` waits 60 seconds before showing a warning. Writes use one complete JSON value. There is no multi-tab revision/conflict protocol. `model.js:validData()` checks the basic schema but not uniqueness of IDs or the full shape of optional source metadata.

1. Distinguish missing data from corrupt data and unsupported versions. Only missing data should create a fresh workspace automatically. On failure, retain the raw value and offer download/recovery; do not depend on another storage write succeeding to preserve it.
2. Track clean, pending, failed, and recovered states. Keep successful saves quiet if desired, but show a known failure immediately with retry and export of the current in-memory state. Test visibility at mobile widths and announce changes accessibly.
3. Give restore a preview with page/block counts, validation errors, and a durable pre-restore recovery snapshot. Show success only after persistence succeeds; the current restore path can toast success after `save()` catches an error.
4. Before asynchronous storage migration, add tab IDs and workspace revisions. Detect stale writers and retain conflict copies. BroadcastChannel alone is notification, not atomic conflict prevention; use a serialized write mechanism or transactional revision checks.
5. Move toward IndexedDB transactions for changed pages/blocks, with a versioned migration and a verified legacy copy. Make the last committed revision explicit. Do not rely on an asynchronous write started during page unload; continuously commit and expose pending writes.
6. Add portable export and a tested restore drill, including how local attachments are preserved. A backup should be judged by successful restoration, not by upload success alone.

**Meaningful checks:** corrupt JSON, unknown version, duplicate IDs, quota exhaustion, reload immediately after editing, interrupted migration, failed restore write, and two tabs editing overlapping and disjoint pages.

### P1. Remove corpus-wide work from ordinary typing

**Observed:** `editor.js:save()` serializes the active block, then `app.js:scheduleSave()` calls `syncViews()` synchronously. `syncViews()` rebuilds `referenceIndex(data.pages)`, scans all rendered block rows, finds their source page/block through arrays, formats inactive rows, and reconstructs reference markup. The 250 ms timer batches storage writes, not this work. `save()` rebuilds the reference index again. `checkpoint()` stores whole-workspace JSON snapshots, up to 100.

Introduce maps keyed by page/block ID, a title-to-page identity index, and per-block outgoing-link sets. A text transaction should report the changed block; compare its old/new link sets and update only affected incoming-reference entries. Schedule visual mirror updates once per animation frame and coalesce duplicate work. Cache rendered Markdown by block revision and rendering dependencies, including reference counts. Preserve the active editor and IME composition.

Use operation-based undo for text and structural edits, with explicit transaction boundaries for paste, subtree movement, imports, and multi-block deletion. This is a separate migration from incremental indexes: land the index change first, with the existing undo semantics intact. Keep a memory cap as well as an operation count.

**Acceptance:** a no-link character edit does not parse unrelated blocks; mirrored text updates by the next frame under the normal fixture; references remain correct after undo, rename, deletion, and editing through a backlink. Compare p50/p95 input-to-paint and long tasks, not only average handler time.

### P2. Make retrieval fast and specific

**Observed:** `app.js:searchResultsHTML()` concatenates all page text, lowercases it, filters/sorts pages, and emits every result. Snippets use the first 85 characters of a page rather than the matching passage.

- Start with precomputed normalized search text, result limits, and snippets centered on the match. These are smaller changes than introducing a new search service.
- Index blocks incrementally and rank exact title, title prefix, matching block, and recent context. Show the page title and parent-block context for each hit.
- Navigate to and briefly highlight the matching block. Provide next/previous match within a page.
- Add optional filters for page, person, task state, source, and date after the core results work. Keep plain text search useful without query syntax.
- Add a worker/index only if measured corpus sizes justify it; retain last results while a newer query is computed and reject stale responses.
- On compact screens expose search in the top bar. Keep a visible “Open alongside” action wherever Shift-click is currently the only discoverable route.

**Acceptance:** “supporting” in the synthetic 20,000-block fixture renders a bounded initial result set; typing in the query remains responsive; keyboard selection, pinning, opening alongside, and Escape restoration still work.

### P3–P4. Reduce startup and navigation work

**Observed:** `app.js:render()` finishes the editor, clears selection, synchronizes people, saves, disposes the graph, and replaces `app.innerHTML`. PDF DOM is selectively retained, which is valuable, but most of the shell is rebuilt. `app.js` statically imports `pdf-reader.js`, which statically imports PDF.js. The inspected PDF module is 1,069,549 bytes and `rich.bundle.js` is 705,572 bytes on disk; these are source bytes, not compressed transfer sizes or measured startup cost. Startup awaits `importFoundLogseq()` before its final initial render.

Keep a stable shell, navigation, pane containers, and editor host. Patch only the affected outline range for structural actions. Separate data mutation, persistence, and rendering so opening a menu does not save the workspace. Do not start with a framework rewrite: establish a small mutation/event interface and move one interaction at a time.

Load the PDF module when the reader is requested and show reader-specific progress. Render the writing surface before checking staged imports; make import a visible, resumable job with a preview and clear completion. Preload editor functionality only if it improves measured first-edit latency. Add ETags/revalidation for stable assets in `server.js`; use immutable caching only with content-hashed filenames so local development does not serve stale code.

**Acceptance:** no PDF.js module request during a writing-only cold start; unrelated panes keep DOM identity across structural editing; imports cannot freeze or silently change an in-progress edit.

### Remote paper and PDF latency

**Observed:** `interactions.js:searchPapers()` gives Crossref 1.8 seconds, then may request the server's preprint fallback with a separate budget. `arxiv.js` spaces requests at least three seconds apart, tries two hosts with five-second timeouts, and can try an independent index afterward. `article-reader.js:resolveArticle()` can invoke another preprint lookup after `searchPapers()` if it still cannot resolve a PDF. `pdf-proxy.js:fetchPaperPDF()` buffers the complete PDF before `server.js` sends it. The proxy does not implement range responses.

1. Instrument separate times for first cached suggestion, first remote suggestion, selected-paper resolution, PDF transfer, first canvas, and selectable text. A single “search latency” number hides the cause.
2. Keep the current cancellation/cache guarantees. Show local/cached results immediately and label “Checking Crossref,” “Waiting for preprint lookup,” and “No close match” distinctly. A superseded server job should not masquerade as a genuine empty result.
3. Preserve DOI/arXiv identity, author/year, provider, and candidate PDF metadata when accepting a suggestion. `editor.js:choose()` currently retains the PDF URL but discards other useful identity information. Reopening a known paper should not repeat title search.
4. Deduplicate in-flight normalized requests server-side and remove abandoned waiters. Preserve service request spacing; lowering the existing 180 ms client throttle is not a substitute for reducing upstream work.
5. Explore targeted routing for known identifiers and a bounded delayed parallel lookup for explicit paper searches. Measure accuracy, network volume, and provider constraints before changing the default. Avoid launching every provider for every keystroke.
6. Give completed cache entries explicit freshness rules; exact cached empty results should have a retry/expiry path. Keep “retry” distinct from simply reopening a cached query.
7. For PDFs, first measure full-buffer delay. Consider a bounded local document cache, validated streaming, or validated byte-range support for eligible hosts. Preserve the existing URL/redirect allowlist and size limits. Streaming needs a deliberate validation/error design; it is not just piping the existing response.
8. Prefetch the next PDF page only after the current page is ready and within a memory budget. Retain cancellation and independent canvas/text failure handling.

**Acceptance:** cached paper selection resolves without a fresh title search when metadata is sufficient; loading states identify the slow stage; cancellation cannot replace current results; unknown/ambiguous papers never silently acquire the wrong PDF.

### Graph performance and usefulness

**Observed:** `graph.js` already approximates distant nodes through spatial cells and avoids some label overlap. However, each node visits the cells, nearby nodes can still require many pairwise interactions, and rebuild can perform 60 synchronous layout ticks before drawing. This is a scaling risk, not a measured graph regression in this review.

Measure graph-build time, frame time, SVG node count, and dense-cluster behavior. Chunk initial settling across frames, show the graph early, and stop work when hidden. Use focused neighborhoods and fewer labels at low zoom. Consider a worker or a more hierarchical spatial approximation only when measurements justify it; a canvas renderer should retain a keyboard-accessible list view.

Make the graph answer a question: “What connects these ideas?”, “Which claims lack evidence?”, or “What changed since my last visit?” Highlight an explanation path with source blocks. Degree/color alone should not imply importance or truth.

## 5. Interaction improvements that reduce mental effort

### A deliberate reading and annotation loop

`pdf-reader.js:capture()` clears native selection and persists a quote on pointer release (or Shift release). This can surprise a user who only wants to select/copy text. The current browser test deliberately preserves reading position without focusing a new editor. Preserve that continuity rather than automatically moving focus for every selection.

Offer a compact selection toolbar: **Copy**, **Highlight**, **Annotate**, **Link to claim**. Copy leaves notes unchanged; Highlight persists the location; Annotate creates or reuses a quote/comment pair and deliberately focuses the comment. Escape dismisses without mutation. Provide an optional fast annotation mode for experienced users. Make each action one undo transaction.

Add page-number entry, find-in-PDF, source title/identity, remembered zoom/page/scroll, and a return-to-previous-reading-position action after following a citation. Show “No selectable text” with a useful path; optional OCR is a later capability with clearly labeled generated text.

### Stable identities and manageable pages

`app.js:ensure()` and `tags.js:referenceIndex()` use exact title strings, while the graph normalizes identities. A connection that appears unified in the graph can behave differently in navigation/backlinks.

Use stable page IDs with a shared normalization policy and explicit aliases. Preserve display casing. Preview collisions rather than automatically merging existing pages. Add rename, merge, and trash/restore to the page menu, which currently offers pinning. Treat link updates as a structured migration that preserves source quotations, code, and literal text. Block references should also target stable IDs.

### Return to the actual work

Persist a lightweight session record separately from note content: active page/view, open pane, scroll anchors, collapsed IDs, and reader position. Offer “Resume last session” and “Open today” as an explicit preference. When an anchor disappears, restore the closest surviving context. Add daily-note previous/next/date navigation and recent pages.

### Learn by doing

Use a small optional onboarding sequence: write a thought, link it, open alongside, attach one source. Keep examples separate from today's personal note. Add a command palette that includes actions as well as pages, with platform-correct shortcut hints. Provide contextual help for scholarly/person links and editable backlinks. On touch devices expose alternatives to modifier keys.

Audit keyboard focus order, names for icon controls, modal focus restoration, screen-reader announcements, contrast, large text, touch targets, and IME composition. Existing keyboard support is a good base; it is not evidence of full accessibility conformance.

### Imports and exports that preserve understanding

Provide import preview, progress, cancellation between documents, duplicates handling, per-item retry, and a receipt describing what was retained or omitted. Google Docs and Logseq imports are snapshots, so offer “Open original” and future reimport comparison without overwriting local edits. Large imports should batch persistence and yield to the UI.

Distinguish backup from sync in the interface. For GitHub show selected/new/changed counts, destination, last successful backup, attachment exclusions, and restore instructions together. Make the fixed repository configurable only if the product is intended for other users. Add Markdown export with a manifest for IDs, source metadata, and assets; retaining plain text alone is not enough to round-trip the reasoning structure.

## 6. Novel ways to extend the user's thinking

These are product hypotheses, not implemented features or validated outcomes. Prototype them without AI first where useful. Any later model assistance should be on demand, show its source blocks, distinguish quotation from inference, and let the user accept/edit/reject proposed changes. Core writing must remain usable while suggestions compute.

### T1. A question workspace

**Trigger:** mark a block as an open question, such as “When does this intervention actually help?”

**Experience:** open a view with the question, candidate claims, supporting/challenging evidence, assumptions, unknowns, and the next observation or experiment. Drag existing blocks into roles; preserve links to their original context. End with a one-paragraph current answer and what could change it.

**Smallest version:** block roles and typed relationships plus a saved view; no model required. Build on PDF quotes and backlinks. Store roles/relations as versioned metadata while keeping the prose editable as Markdown.

**Why it may help:** turns accumulated notes into an explicit reasoning process. **Evaluate:** can a user explain their answer, identify one gap, and select a next step more easily than with ordinary pages?

### T2. A competing-explanations board

**Trigger:** select a claim and choose “What else could explain this?”

**Experience:** compare two or three hypotheses against the same evidence. Record predicted observations, contradictions, and boundary conditions. Distinguish “no evidence yet” from “evidence against.” Ask for a discriminating test rather than generating more prose.

**Smallest version:** a structured comparison template with source-linked cells. Optional model suggestions are labeled hypotheses. **Evaluate:** whether the user identifies a plausible alternative and a test that separates it from the initial explanation.

### T3. Evidence-aware links and reusable claims

**Trigger:** connect a source passage to an idea.

**Experience:** choose “supports,” “challenges,” “example of,” “depends on,” or ordinary “related.” A claim can be reused in several pages while retaining the same source relationships. Inspect the exact quoted passage and the user's interpretation side by side.

**Smallest version:** stable block references and typed edges. Keep quotations immutable, interpretations editable, and imported assertions distinct from user endorsements. **Evaluate:** whether users can trace a conclusion back to evidence and notice a challenge they would otherwise miss.

### T4. A bridge between distant ideas

**Trigger:** select two pages or ask for one useful connection to the current question.

**Experience:** offer at most a few connections with an explicit explanation: “Both depend on this assumption,” “These methods differ on this constraint,” or “This source is used by both.” Show the linking blocks and where the analogy might fail.

**Smallest version:** shared sources and two-hop paths, followed by user-authored explanations. Semantic matching is optional later. **Evaluate:** saved connections that users revisit and actually use; relevance ratings alone can reward attractive but shallow suggestions.

### T5. Belief and decision history

**Trigger:** save a current answer or make a decision.

**Experience:** record the claim, confidence in the user's own terms, reasons, alternatives, and what would change their mind. When revisited, compare with the earlier position and show the evidence added since then. Allow “unchanged” and “still uncertain.”

**Smallest version:** explicit decision snapshots, not continuous surveillance of every edit. **Evaluate:** whether reviewing a decision makes the reasoning and changed assumptions easier to reconstruct. Do not assign machine-generated certainty scores as if they were objective.

### T6. Recall before rereading

**Trigger:** an optional review of a saved concept or open question.

**Experience:** first ask for a short explanation from memory; then reveal the user's earlier notes and sources. Let the user record a correction or connect the concept to a current problem.

**Smallest version:** user-chosen review dates and one recall prompt. No default notifications or streak mechanics. **Evaluate:** delayed explanation quality and ability to apply the concept, plus whether users find the timing useful.

### T7. An assumption and uncertainty lens

**Trigger:** select a paragraph or claim and choose “Inspect assumptions.”

**Experience:** list explicit assumptions, missing information, ambiguous terms, and a possible counterexample. Every suggested assumption is a draft the user can edit. Tie the most consequential uncertainty to a concrete next action.

**Smallest version:** user-authored assumption blocks and “depends on” links. Optional model extraction must cite the selected text and indicate inferred content. **Evaluate:** whether it changes a next step or narrows a question; the number of generated assumptions is not success.

### T8. An experiment notebook

**Trigger:** choose “How could I test this?” from a question workspace.

**Experience:** record a prediction, competing prediction, smallest feasible test, observation, and interpretation. Link the eventual result back to claims and decisions. Include an explicit distinction between what happened and what the user concludes.

**Smallest version:** a reusable structured outline plus task/date linkage. **Evaluate:** completed tests that lead to an updated conclusion or a better question.

### T9. Synthesis with traceable provenance

**Trigger:** select a set of notes and choose “Draft my current understanding.”

**Experience:** assemble a short synthesis where each substantive claim links to the supporting blocks. Surface unresolved disagreements and missing support. Offer an outline before a full draft, and preserve the user's own phrasing where possible.

**Smallest version:** manual block collection and an evidence outline. Optional generated prose stays a draft; unsupported additions are marked. **Evaluate:** time to a usable synthesis, accuracy of evidence links, and whether the user can still explain the argument independently.

### Shared design constraints for thinking features

- Suggestions appear when requested or in a quiet review surface, not on every keystroke.
- Users choose the scope: selected blocks, page, or workspace. External processing requires a clear, deliberate scope choice and disclosure of what leaves the device.
- Show why a suggestion appeared, its source, and a way to dismiss or correct it. Suppress repetitive dismissed suggestions.
- Retain ambiguity and disagreement. A clean-looking summary should not erase uncertainty.
- Use stable IDs and versioned relationships so suggestions survive renames and exports.
- Capture only opt-in, minimal evaluation data; local event timing does not require collecting note contents.
- Evaluate improved reasoning and useful action, not time in app, word count, graph density, or accepted suggestions alone.

## 7. Performance budgets and measurement plan

Suggested initial budgets on an agreed reference machine/browser, reported separately for small, medium, and stress fixtures:

| Interaction | Proposed target | Measurement |
| --- | --- | --- |
| Ordinary typing | p95 input-to-paint below 50 ms; no recurring >50 ms main-thread tasks | Browser input event to next rendered frame, including mirrored views |
| Local search | First useful results below 100 ms p95 at 20,000 blocks | Query event to visible bounded result list |
| Structural edits | Below 100 ms p95 with stable selection | Enter/indent/paste/undo to paint and restored caret |
| Warm page navigation | Below 100 ms p95 for normal pages | Navigation action to usable document |
| Cold first edit | Below 1 second on reference local environment | Navigation start to successful editable-block input |
| Save failure | Visible within 1 second of known failure | Failed write to actionable status, all layouts |
| Cached paper results | Below 100 ms | Query to visible relevant cached results |
| Remote paper lookup | Report provider/queue p50/p95 separately | Request, first useful result, fallback, cancellation |
| Reader | Stage-specific budgets after baseline | Transfer, first canvas, selectable text, quote creation |

Use synthetic fixtures at 100/1,000/5,000 pages where storage allows, plus long pages, large individual code blocks, deep outlines, dense backlinks, a high-degree graph, large PDFs, and repeated imports. If the current storage layer cannot hold a fixture, record that as a capacity result rather than weakening the fixture silently.

Instrument named spans around editor transaction, reference update, persistence serialization/write, search, graph build, and PDF load/render. Record cold and warm runs, memory after repeated navigation, and browser/device details. Reproduce the small probe with 20 linked blocks per page, 30 command insertions separated by 20 ms, and a query matching every page; supplement it with real keyboard-to-paint tests before setting release gates.

Simulate offline/slow endpoints, stale responses, cancelled searches, quota errors, interrupted restore/import, and reload while pending. Cover Chromium and WebKit, narrow viewports, keyboard-only use, and IME input. No content telemetry is needed for local performance instrumentation.

## 8. Delivery sequence and decision gates

**First batch — protect work and remove obvious friction:** recoverable startup, immediate save failure, mobile search, bounded matching snippets, and documentation corrections. Add narrowly targeted regression tests for data recovery and known interaction gaps.

**Second batch — make the core loop scale:** incremental identity/reference/search indexes, targeted rendering, lazy reader loading, measured startup/import flow, and tab conflict handling. Land changes separately and compare the same fixtures after each.

**Third batch — improve reading and continuity:** explicit selection actions, page jump/find, metadata retention, reader/session restore, page rename/merge/trash, and backup/restore preview. Test a complete capture → paper → quote → interpretation → reload → retrieve → export/restore journey.

**Fourth batch — storage and structural foundations:** transactional persistence, operation-based undo, stable block references, typed relationships, and portable metadata. Complete migration/recovery tests before enabling new storage by default.

**Fifth batch — one thinking experiment:** prototype the question workspace with evidence-linked claims and a competing-explanations view. Observe a small set of users completing a real synthesis task. Expand only if the workflow helps them explain their reasoning and choose a useful next step without making capture slower.

Avoid beginning with a framework rewrite, an always-on AI sidebar, broad automated note rewriting, unrestricted graph expansion, or more aggressive remote keystroke queries. Each adds cost before the most important behavior is established.

## 9. Documentation and maintenance follow-through

The README contains successive implementation updates that now conflict. In particular, it says reference indexing is batched at 250 ms, while `scheduleSave()` invokes `syncViews()` synchronously; it also describes automatic focus/hover PDF-reference behavior that differs from the current click-oriented reader tests. Rewrite these sections around current behavior and move historical changes to a changelog.

Split the dense application code along behavioral boundaries—workspace mutations, storage, indexes, panes, reader orchestration—while keeping a single documented mutation contract. Format source for reviewability and maintain a short architecture note explaining identity, persistence, undo, and rendering dependencies. This makes performance work easier to reason about and reduces regressions when adding thinking features.

The recommended first product milestone is concrete: a user can capture a question, find and quote a source, explain its relevance, revisit the exact context after reload, retrieve the passage quickly, and restore the work from a verified backup. That is the foundation on which the more ambitious reasoning tools should depend.
