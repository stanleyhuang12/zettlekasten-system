# Athens Local

A small local-first, Roam-inspired outliner. No account required. The editor runs locally using Tiptap; notes remain Markdown. `npm start` builds the browser editor bundle automatically.

## Run

Requires Node.js 20 or newer.

```sh
npm install
npm start
```

Open http://localhost:3000. The server binds only to your computer (127.0.0.1).

You can also use `./athens.sh` (or `./athens.sh run`) to run in the terminal;
press Control+C to stop. Use `./athens.sh bg` to run in the background and
`./athens.sh stop` to stop that background process. Background logs are appended
to `.local/server.log`. Run `npm install` before the first launch. The script
works from any directory and builds the editor before starting. It only stops
background processes it started; an older manually started server must be stopped
separately.

## Write

- Click a block to edit, or click anywhere in the blank writing area below your notes to start a new block (an existing empty last block is reused). Enter splits a block; Shift+Enter adds a line break.
- Markdown formatting appears while you type: `# ` starts a heading, `**bold**`, `*italic*`, `^^highlight^^`, `~~strikethrough~~`, and backtick code become styled text directly in the editor. Stored notes remain Markdown. Enter starts the next outline block; inside code or tables it stays inside that structure.
- Start a code block by typing three backticks followed by a language (for example, `py`, `python`, `js`, or `sql`) and pressing Enter. Code is syntax-highlighted while editing and reading; unlabeled or unknown languages stay plain text. Tab indents, Shift+Tab unindents, and three Enters at the end leave the code block. Pasted fenced Markdown works too, and code is saved with its language and whitespace intact.
- Drag across block text to highlight multiple blocks, then press Delete or Backspace. Dragging within one block selects editable text for formatting, copying, or cutting. You can start the drag while editing, too. Shift+Up/Down at a block boundary extends selection; Cmd/Ctrl+A selects all blocks in the selected pane.
- Delete highlighted blocks with Delete/Backspace. Selection includes children, even collapsed ones. Escape cancels; Cmd/Ctrl+Z restores deleted blocks.
- Cmd/Ctrl+C, X, and V copy, cut, and paste text or highlighted blocks. Multi-block copies include collapsed children. Pasted Markdown lines, nested lists, and formatted HTML paragraphs become outline blocks; copied Athens blocks retain their exact Markdown and nesting with fresh IDs. Pasting over highlighted blocks replaces them.
- Tab / Shift+Tab indent or outdent a block and its children.
- Writer mode keeps the same Tab / Shift+Tab outline nesting behavior, including when the caret is inside formatted text or code. Each note remains its own outline bullet.
- Backspace in an empty block removes it. Click the bullet to collapse children.
- Use `[[Page title]]` to link pages; click a link to create or open its page.
- Linked references show incoming links and their nested notes. Edit a reference directly to update its source; edits in either view appear immediately in the other. Shift+click opens pages alongside your notes. Use a page’s ⋯ menu → **Open in side panel** for the same action. Shift+click adds a panel at the top of the current side column (the first side column when opened from the main page). It does not add or widen columns. Drag a panel header to reorder the stack or move it into another stack; drop near a column’s left/right edge to split it into a new column. Blue guide lines indicate the drop position. Focus a header for keyboard-accessible up/down, split, and stack controls. New columns default to 380px. Drag the vertical dividers to adjust widths; a divider between columns shares space between those columns. Drag the visible horizontal gutter between stacked panels to make them taller or shorter. Both divider directions have a 12px grab area and resize continuously while dragging. Arrow keys adjust a focused divider, Home or double-click resets it, and Escape cancels a drag. Manual column resizing can use the available window width; Shift-click never widens a column. Panels scroll and collapse independently; a fully collapsed column becomes a narrow rail. Headers retain page names and type icons. The toolbar panel button collapses all panels. Reopening a page reuses its existing panel, including detached panels.
- Cmd+K / Ctrl+K searches page titles and block text, or creates a page.
- Daily notes opens today followed by saved previous days, newest first. Scroll down to load older entries automatically, or use **Load older days**. Each day remains editable in place; days without saved notes are skipped. All pages and Graph overview explore your workspace.
- Open the Athens menu to export a JSON backup or restore one.

## Storage

Notes are cached in browser localStorage and synchronized through the local Athens server to `.local/workspace.json`. Safari and Brave must connect to the same running Athens server. Notes save in the browser within 250 ms and upload automatically after a 1.5-second typing pause, or every 10 seconds during continuous writing. Other-browser updates are checked every five seconds and applied after a typing pause, preserving editor focus and selection. Switching away also attempts a final upload. No Escape or manual save is needed. Each browser’s first upload is backed up in `.local/workspace.json.migration-*.json` and `athens.before-sync.v1` in browser storage. Existing differing notes and concurrent edits are preserved as pages titled `(recovered copy)`; review these to consolidate older browser workspaces. If the server is unavailable, notes remain in the browser and synchronization retries. Export backups regularly. Restoring a backup updates the shared workspace, while concurrent remote changes are preserved. Notes stay on this computer unless you explicitly use an integration such as GitHub backup. Google Drive import reads selected documents; it does not upload Athens notes. The interface uses system fonts and makes no external font requests.

This is an independent prototype, not a fork of Athens or Logseq. It does not yet include block references, collaboration, Markdown file import, or multi-tab conflict resolution.

## Check

```sh
npm test
npx playwright install chromium
npm run test:browser
```

## Writing shortcuts

- Cmd/Ctrl+B and Cmd/Ctrl+I toggle bold and italics on selected text. Cmd/Ctrl+Shift+H highlights (`^^text^^`); Cmd/Ctrl+Shift+S strikes through.
- Plain `TODO`, `DOING`, `DONE`, `LATER`, `NOW`, and `WAITING` markers render as tasks. Legacy task markers still work. Labeled page links use `[label]([[Page]])`.
- `/Heading`, `/Quote`, and `/Code` insert Markdown syntax in the current block.
- `[[`: page autocomplete. Arrow keys choose; Enter or Tab inserts; Escape dismisses.
- `/`: insert a TODO, today’s date link, or current time.
- Cmd/Ctrl+Enter: cycle TODO → DOING → DONE → plain text.
- Cmd/Ctrl+K: search. Arrows select; Enter opens; Shift+Enter opens in the side panel. Escape returns to writing.
- Up at the start / Down at the end: move between visible blocks.
- Backspace at the start: outdent, or merge with the previous block at the top level.
- Alt+Shift+Up/Down: move a block and its children among siblings.
- Cmd/Ctrl+Z / Cmd/Ctrl+Shift+Z: undo / redo, including structural edits (current session only).

See [the interaction audit](docs/microinteractions.md) for implemented scope and deferred Roam behaviors.

## Push notes to GitHub

1. Click **Connect GitHub**, then **Connect repository**. The server uses this computer's existing Git login and is locked to `stanleyhuang12/personal-digital-notes`, branch `main`.
2. Review the change list. Only notes edited since their last successful GitHub backup are selected by default. Unchanged notes are hidden and skipped. Never-backed-up notes are labeled **New** and unchecked; use **Include new notes** or individual checkboxes for their first backup. Imports follow the same rule, and known demo pages are unchecked. Original starter text in daily notes is omitted while your additions are preserved. Use the checkboxes to include an edited demo page or exclude any other note. Selection is recalculated from the repository hashes each time you open the dialog and after each successful push.
3. Click **Push notes**. Athens compares content hashes, sends only changed selected pages to the local server in batches of up to 100 notes or roughly 2 MB (larger individual notes travel alone), then publishes them together in one Git commit. No changes means no upload or new commit. Interrupted staging can be safely retried; incomplete staging is never published.

Notes live in separate JSON files under `athens/notes/pages/`, indexed by `athens/notes/index.json`. There is no combined 900 KB snapshot limit. Each page can be up to 16 MB. App code, attachments, credentials, and unselected local pages are not uploaded. Attachment links remain in the note text, but local attachment files must be backed up separately. Unchecked or locally deleted notes already on GitHub are retained. The old `athens/workspace.json`, if present, remains unchanged; this update does not remove previously published content or Git history.

Credentials never pass through the browser. Connecting checks access without uploading notes. Other repository files are preserved. Concurrent remote commits cause a non-fast-forward rejection; disconnect and reconnect before retrying. Branch protection may also reject a push. Repository visibility controls access to backed-up notes. Restart `npm start` after updating the server.

To restore, clone the repository and run:

```sh
node scripts/restore-github.mjs /path/to/personal-digital-notes /path/to/athens-backup.json
```

The command verifies note checksums and creates a standard Athens JSON backup without overwriting an existing output file. Use **Restore backup** in Athens to load it (this replaces the current workspace). This is a backup of selected notes, not two-way synchronization.

Drag either sidebar's inner edge to resize it. Widths are remembered in this browser. Double-click the edge (or press Home while it is focused) to reset its width. A focused edge supports Left/Right arrows, with Shift for larger steps. Escape cancels an active drag. Resizing is disabled in the compact mobile layout.

## Google Calendar

On macOS 14 or later, select **Calendar → Connect Google Calendar**. This route uses your Mac’s Google sign-in and requires no Google Cloud project.

1. If Google is already in Apple Calendar, skip to step 2. Otherwise choose **Open Internet Accounts → Add Account → Google** and sign in. Enable **Calendars**. You can leave other services off.
2. In Athens, click **Show calendars**. macOS requires **Full Access** to read events. The Athens Calendar helper only lists calendars and reads titles, dates and times from the one you choose.
3. Select your Google calendar and click **Connect calendar**. Athens remembers the calendar identifier in this browser. Opening Calendar, changing weeks or clicking **Refresh** reads the visible week from the Mac. Google events are read-only here. Use Google Calendar to edit them. Creating or moving an Athens event stays local.
4. Use **Mac calendar → Disconnect** to forget this selection. To remove the operating system permission as well, open **System Settings → Privacy & Security → Calendars**.

The first request builds a local Swift helper with Xcode Command Line Tools in `~/Library/Caches/local.athens.calendar`. No Google password or token is passed to Athens. The helper uses a private temporary file for each response. The server removes it after reading the result. Mac events stay out of browser storage and note backups.

Direct Google API access remains available under **Advanced** or on other platforms. Enable the Google Calendar API and the `calendar.events` scope for a Google web OAuth client with your Athens JavaScript origin. Set `ATHENS_GOOGLE_CLIENT_ID` on the server or use the public ID saved in this browser. This option imports primary calendar events into browser storage and allows event changes and invitations during the session. Connecting and refreshing do not upload existing local events.

Run `node --test calendar.test.js` and `node scripts/check-calendar.mjs` to check the API and the browser flow with simulated events.

## Google Drive import

Open **Google Drive** at the bottom of the sidebar. Athens uses its own Google OAuth client, separate from the Google connection in this chat.

One-time setup:

1. Create or select a project in [Google Cloud Console](https://console.cloud.google.com/apis/dashboard).
2. Enable **Google Drive API** and **Google Docs API**.
3. Configure Google Auth Platform branding/audience and add `https://www.googleapis.com/auth/drive.readonly` under Data Access. For an External app in Testing, add `stanleyh@media.mit.edu` as a test user. Organization policy can require administrator approval.
4. Create an OAuth client of type **Web application**. Add `http://localhost` and `http://localhost:3000` as Authorized JavaScript origins (use your actual port if different). No redirect URI is needed for this popup flow.
5. Paste the **client ID**, not the client secret, into Athens. Click **Connect Google Drive**, choose your account, and authorize read-only access.
6. Search document titles, select Docs, and click **Import selected**. Use **Load more** to browse past the first 100 results.

Only the public client ID is saved in browser settings. OAuth access tokens stay in memory and are discarded on disconnect or reload. Expired sessions require reconnecting. Disconnect forgets the local session; revoke the grant separately in [Google Account permissions](https://myaccount.google.com/permissions) if desired. Google sign-in code is loaded only when you open the Drive dialog.

Each Doc becomes one page with a source link and import timestamp. The importer reads all document tabs, headings, paragraphs, nested lists, hyperlinks, and table-cell text. Images are represented by placeholders. Rich styling, comments, suggestions, headers/footers, and embedded objects are not fully reproduced. Imports are snapshots, not ongoing or two-way sync. Repeated document IDs are skipped to protect local edits; matching page titles receive a numbered suffix. A failed document does not discard successful imports, and a storage-full error leaves that document unimported. Existing Athens pages are preserved.

Implementation references: [Google browser authorization](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [OAuth client setup](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid), [Docs API with tab content](https://developers.google.com/workspace/docs/api/reference/rest/v1/documents/get).

## Interactive graph

Graph Overview uses a live force layout. Drag a node to rearrange it, drag the background to pan, and scroll or use the +/− buttons to zoom. **Fit graph** brings visible pages into view; **Pause layout** stops the simulation. Reduced-motion preferences start the graph paused.

Filter by title, hide unlinked pages, or choose a page and explore its one- or two-hop neighborhood. Connections stay visible without hover dimming. Shared pages use a single node, including references with casing or whitespace differences. Unlinked pages and uncreated pages with only one connection are hidden by default; use the filters to include them. Searching or selecting a neighborhood also includes matching single-use linked pages. Components spread around their most connected pages; use the Spacing slider to adjust separation. Labels avoid overlap and reveal more detail as you zoom in. Click (or press Enter/Space) to open it; hold Shift to open it in the sidebar. Hollow nodes represent linked pages that have not been created. Repeated links between a pair of pages count as one connection.

Focus the graph background to pan with arrow keys, zoom with +/−, or fit with 0. Graph positions, filters, and zoom are remembered while the app stays open.

## Custom links and Logseq import

- `--[[topic]]` renders a book icon and opens a Google Scholar search in a new tab when clicked.
- `@[[Name]]` renders a person icon. Finishing the edit creates that person's page and lists it on **People**. Autocomplete prioritizes existing person pages.
- Topic links and graph nodes become more saturated blue as more blocks reference them. Repeated links within a block count once; auto-generated People index entries do not inflate the count. Hover a link to see the reference count.

The local Logseq import merges pages and journals without replacing existing notes. Source files stay unchanged. A pre-import workspace backup is retained under `athens.before-logseq-import` in browser storage. Imported source IDs prevent duplicate imports on reload. Attachments are copied to `.local/logseq-assets` and linked from imported text. Markdown properties, code, and block references remain text; Logseq queries/plugins and live block embeds are not executed.

To stage another graph, run `node scripts/import-logseq.mjs '/absolute/path/to/graph'`, then reload the app. The staged bundle and copied assets stay in `.local/`, which is excluded from Git. The automatic importer runs on startup when a staged bundle exists. Existing imported files are skipped rather than synchronized; it is a one-time merge, not live Logseq sync.

Scholar tags now suggest live article titles: type at least three characters inside `--[[...]]` and pause briefly. The dropdown retrieves up to six journal-article titles from Crossref, with author/year when available. Arrow keys select and Enter/Tab inserts the title; clicking its rendered book link opens Google Scholar. The final dropdown action searches Google Scholar directly. Only the text inside the Scholar tag is sent to Crossref. These are Crossref suggestions, not scraped Google Scholar results; network failures leave the direct-search action available.

For more precise article suggestions, use a title or distinctive title words. Quotes require an exact phrase; `author:Granovetter` filters by author; `author:"Mark Granovetter"` supports full names; `year:1973` or `year:2020-2024` restricts publication dates. Pasting a DOI (or doi.org URL) performs a direct lookup. Example: `--[["the strength of weak ties" author:Granovetter year:1973]]`. Search retrieves up to 40 candidates, prioritizes exact/phrase matches, and hides results matching fewer than 75% of meaningful title words. This intentionally favors precision over broad discovery; Crossref coverage and metadata still limit results.

When Crossref returns no close matches (or is unavailable), paper search also checks arXiv preprints via the local server. For example, `--[[circuitsteer]]` returns the CircuitSteer preprint. Plain `[[circuitsteer]]` remains local-page search. arXiv requests are spaced at least three seconds apart and cached for 15 minutes; results use the same title/author/year filtering. Restart the local server after updating to enable the new endpoint.

Paper suggestions update while typing: the first lookup starts at three characters, with subsequent lookups throttled to about 650 ms rather than waiting for typing to stop. One request runs at a time and the newest query is queued. Recent matching results show immediately from an in-memory cache; outdated responses cannot overwrite the current query. The dropdown follows the caret and stays visible during updates. External services still add network delay (especially the rate-limited arXiv fallback).

Search responsiveness update: new lookups can start every 180 ms, with at most two active requests (one retained request plus the latest query). Superseded trailing requests are cancelled, while retaining one request prevents continuous typing from starving every lookup. Completed results are cached across block editors and immediately filtered against the current text. Workspace saves/reference indexing during typing are batched every 250 ms and flushed on blur, navigation, and page hide. These timings govern local work; remote Crossref/arXiv latency remains variable.

The arXiv fallback queues the newest pending query instead of rejecting it when busy. Crossref has its own 1.8-second time budget; expiration does not cancel the separate arXiv lookup. A live continuous-typing simulation verified `circuitsteer` appearing, with warm arXiv cache, about one second after the first keystroke. Cold lookups remain subject to upstream latency and arXiv's request spacing.


PDF reading and shared notes: Shift-click a Scholar link to open its article in the right panel. Search keeps returned PDF metadata, accepts arXiv IDs/links, and resolves an unambiguous title before a subtitle (for example, “Matryoshka attribution”). The independent preprint index is also tried when arXiv returns no results. PDF.js provides page navigation, zoom, and selectable text; select a passage to automatically append a quote with its PDF page link and an empty child block for commentary. These quotes are persisted, read-only source references; the child comment stays editable, and creating a reference can be undone. Scanned PDFs without a text layer cannot provide text selections. arXiv and ACL PDFs load through a restricted local proxy; other hosts must allow browser access, or use **Open PDF**. **Change PDF** is a small collapsed control.

Main-page notes and the same page in the right sidebar update together while typing, including linked-reference excerpts. Command-K opens an overlay without rebuilding the PDF, and closing it restores the editor selection. The top-left sidebar button hides/restores navigation and remembers the preference. Successful saves are silent; after one minute with unsaved changes, a small red **Not saved** retry button appears. Saving retries automatically and the warning clears after success.

Safari PDF compatibility: the reader uses PDF.js’s compatibility build and streams text directly into its selectable layer, without requiring `ReadableStream` async iteration. Canvas and text rendering fail independently, with an inline retry for page failures. Dragging over PDF text leaves a persisted yellow highlight and creates a read-only quoted reference; the editor focuses the child comment immediately. Selecting the same passage again returns to its comment instead of duplicating the quote. Run `npm run test:reader:webkit` after `npx playwright install webkit` to test selection and typing with Safari’s browser engine. Reader tests also remove newer stream/map APIs to cover older Safari versions.

PDF source references display the original selected text in a read-only card with a muted page label. Hovering the card reveals and emphasizes that passage in the embedded reader; clicking or keyboard focus does the same. The reference opens its original PDF if the right panel is closed or showing a different source. No separate blue URL is displayed. Backspace/Delete at neighboring note boundaries cannot merge or overwrite the source quotation. Existing saved PDF quotes use the same read-only presentation.

### Confirming local saves

Saving happens automatically, with no button during normal use. If changes remain unsaved to disk for one minute, a retry button appears in the top bar; it disappears once the current notes are confirmed saved. Click it to retry immediately, or hover for the last confirmation time. **Browser only — retry** means the disk upload failed, and **Not saved — retry** means the browser cache also failed. Browser storage limits do not block disk uploads. Keep the local server running so Athens can save your notes.

The server flushes changes to disk, atomically replaces `.local/workspace.json`, and reads it back before acknowledging the save. `.local/workspace.json.previous` retains the preceding saved version. Use **Workspace options → Export backup** for a separate downloadable copy. These local files do not protect against loss of the computer itself.

## Interactive code learning

Click a practice block’s title or its bullet to select the whole block, then press Delete or Backspace. This removes the session and any nested child blocks. Undo with ⌘Z (Ctrl+Z on Windows/Linux). Deleting text inside the editor only changes your code.

Nest an empty block under the section you are studying, type `/interactive-code-learn`, and choose the command. Athens turns that block into a compact code environment and automatically asks Codex to check your understanding using the section's preceding notes. For example, a block under **Bubble sort** uses that branch’s notes, not unrelated sections or the whole notebook. If you invoke it in a block that already has text, the practice environment is inserted as a child and preserves your note. With no section context, it asks for a short learning goal.

- Each code block owns its exercises, language selection, implementations, and coaching. Existing page-wide sessions move into the first inline block when you use Learn; their saved code is retained. Switching **Python / JavaScript** preserves separate attempts.
- A short task sits above the CodeMirror editor. The prompt asks for at most 65 words in the task and 80 words in coaching. Learning-critical logic stays yours to write.
- **Compile**, **Run**, and **Check behavior** are manual local actions. Output expands after a run. **Checks & documentation**, **Section context & exercises**, and **Help when you need it** stay collapsed initially.
- **One hint** provides one nudge. **Review my attempt** gives feedback without editing your code. **Explain** uses a tiny unrelated example for your specific concept or syntax question. Requests include the current section context, exercise, your code, and recent coaching, not unrelated notes.
- The editor includes folding, find/replace, bracket matching, indentation, undo/redo, and line/column position. Cmd/Ctrl+Enter runs. Download exports `.py` or `.js`. **Continue notes below** inserts a normal note after the session.
- Practice blocks save with the outline and survive reloads without repeating AI generation. You can collapse the practice block or its parent section. Editing neighboring notes does not replace your code; Backspace/Delete cannot accidentally merge a practice block into ordinary text.

Before a new scaffold, **Before you code** checks the explanation for misconceptions. A questionable claim leads to one diagnostic question or hand trace; you write your reasoning and submit it for another check. Missing explanations prompt a question instead of an invented error. Sound reasoning unlocks **Generate scaffold**. Questions, answers, and unsent drafts persist across reloads; reloads never repeat a model call. Corrections are supplied to the scaffold model and do not overwrite your original notes. Changed section context, goal, or language requires a fresh check. Assessment uses the same signed-in Codex CLI as the tutor; Compile/Run/Check behavior remain local.

Python runs on [Pyodide](https://pyodide.org/en/stable/usage/webworker.html), real CPython compiled to WebAssembly, using the pinned `pyodide@314.0.7` npm distribution. Python's standard library is supported; pip installs, third-party packages, interactive `input()`, and native OS access are outside this workspace's scope. JavaScript runs as a plain script, without package imports or DOM access. Generated scaffolds, test expressions, documentation links, and tutor feedback all follow the selected language.

Both runtimes execute in disposable module workers in an opaque-origin sandbox. JavaScript has no network access. Python can fetch only the five public Pyodide runtime assets served by Athens under `/runtime/pyodide/`; private app APIs and external network destinations remain blocked by CSP. The runtime is loaded on demand from local npm files (about 13 MB, browser-cached), without a CDN or external execution service. Python gets a separate 60-second startup budget; learner execution stops after four seconds, with a manual Stop button and bounded console output. Each run starts fresh; Python's virtual filesystem is temporary, and neither runtime can access notes, browser storage, or native files. Compile means a JavaScript syntax check or Python's built-in `compile`, not building a native binary. For unsupported framework/server goals, the tutor proposes a prerequisite exercise in the selected language and states the limitation. AI-generated tests are practice feedback, not proof of complete correctness.

Coaching uses the **local Codex CLI signed in with ChatGPT**, not an API key. Athens discovers `codex` on PATH (or in a macOS VS Code OpenAI extension); `ATHENS_CODEX_BIN=/absolute/path/to/codex` overrides discovery. A recent CLI supporting `exec --ignore-user-config --ephemeral --output-schema` is needed. Run `codex login` if the workspace reports that sign-in is needed. Your browser's ChatGPT session alone does not sign the CLI in. Subscription usage limits still apply; Athens does not fall back to paid API-key requests.

The local tutor bridge checks the CLI login method and uses a fixed, read-only, ephemeral invocation in a temporary directory with user configuration ignored and shell tools disabled. Only the learning goal, current exercise/code, optional question, and recent coaching are sent to Codex. Credentials remain local, and unrelated notes are not supplied. Removing the block from view or cancelling its request aborts the process. The endpoint accepts only same-origin requests from the loopback Athens app; do not expose this server publicly.

Run `npm run test:learning` for both JavaScript and actual Pyodide browser checks (only tutor responses are mocked), `npm run test:learning:webkit` for Safari-engine coverage, and `npm test` for request validation, language migration, and server/unit tests. `npm run build` builds both editor bundles. Restart `npm start` after changing the tutor backend.
