# Site search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Full-text site search: a header button opening a search dialog with results as you type, and a shareable
`/search?q=` results page, both answered from one in-memory index on the server.

**Architecture:**

- One literal GROQ query fetches every published page and post, with global blocks resolved.
- JavaScript flattens each document into a plain-text record (title, headings, summary, body).
- MiniSearch indexes the records in the server function's memory. A small service rebuilds the index when it is over
  a minute old (stale-while-revalidate, one rebuild at a time).
- A JSON resource route (`/api/search`) serves the dialog, and a server-rendered route (`/search`) serves the results
  page. Both call the same `search()`.

**Tech Stack:**

- React Router 8 (framework mode) on a Netlify server function.
- Sanity: `loadPublishedContent`, TypeGen.
- MiniSearch: new dependency, server-only.
- Vitest with the in-memory GROQ source (`tests/support/memorySource.ts`).
- Tailwind.

**Spec:** [docs/superpowers/specs/2026-11-10-site-search-design.md](../specs/2026-11-10-site-search-design.md)

## Global Constraints

- **Published content only, never stega.** Use `loadPublishedContent` (app/lib/sanity/content.server.ts) to fetch,
  including in draft mode.
- **GROQ must be TypeGen-readable literals,** in `app/lib/sanity/queries.ts`, wrapped in `defineQuery`. Run
  `npm run typegen` after adding a query. `npm run typecheck` fails if any query is untyped.
- **MiniSearch and anything importing it live in `*.server.ts` files.** Visitors' JavaScript must not contain it.
  `npm run check:bundle` enforces this from Task 5 on.
- **Posts are labelled "Post", filtered as `?type=post`.** Pages are "Page" and `?type=page`. Labels come from one
  constant (`SEARCH_TYPE_LABELS`).
- **Ranking:** title beats headings, which beat summary, which beats body. Global block text counts as body. Every
  searched word must match (AND). Partial words match (prefix), and small typos match (fuzzy).
- **Queries under 2 characters return nothing,** without touching the index. Queries are cut to 100 characters.
- **`/search` is `noindex` and never in the sitemap.** `search` joins `RESERVED_ROOT_SLUGS`.
- **The owner's dev servers on 5173 and 3333 must not be stopped or rebound.** Manual checks run in an APFS clone on
  other ports (5176+), as `~/.claude/.../memory/dev-servers-keep-running.md` describes.
- **The project has no git history,** so there are no commit steps. Before modifying an existing file, copy it to the
  session scratchpad backup folder. New files need no backup.
- **Run `npx prettier --write` on touched files.** Every task ends with `npm run typecheck && npm test` green.

## Review Focus

1. **Queries that are only punctuation, quotes or emoji** (`"`, `&&`, `--`, `🙂`) return an empty result and HTTP
   200, not an error. Covered by a test in Task 2 and a route test in Task 4.
2. **Sanity unreachable when the index is first built:**
   - the API answers 503 with `{error: 'unavailable'}`;
   - the dialog says search isn't available right now;
   - `/search` renders a message, not the error boundary;
   - a failed *refresh* keeps serving the old index.

   Covered by tests in Tasks 3 and 4.
3. **Fast typing:** an older, slower reply must never replace a newer one. `requests.ts` aborts the previous
   request. Covered by a test in Task 5.
4. **A page whose global block is unpublished or deleted,** or a page with no page builder at all, still produces a
   record (findable by its title) and doesn't throw. Covered by a test in Task 1.
5. **Accents and case:** "cafe" finds "Café", "MATHS" finds "maths". Covered by a test in Task 2.

---

### Task 1: Search records from Sanity content

Turn published pages and posts into plain-text records.

**Files:**
- Modify: `app/lib/sanity/queries.ts`. Add `SEARCH_QUERY`.
- Create: `app/lib/search/records.ts`. Flattening, browser-safe, no MiniSearch.
- Create: `app/lib/search/types.ts`. Shared types and labels, browser-safe.
- Modify: `sanity.types.ts`, by running `npm run typegen`.
- Modify: `docs/pages.md`. In "Adding a block", add a step: give the block an entry in `BLOCK_TEXT`.
- Test: `tests/searchRecords.test.ts`

**Interfaces:**
- Produces, in `app/lib/search/types.ts`:
  ```ts
  export const SEARCH_TYPE_LABELS = {page: 'Page', post: 'Post'} as const
  export type SearchType = keyof typeof SEARCH_TYPE_LABELS
  export interface SearchRecord {
    id: string; type: SearchType; title: string; href: string
    headings: string; summary: string; body: string   // plain text, parts joined with '\n'
  }
  export interface SnippetPart { text: string; match: boolean }
  export interface SearchResult { id: string; type: SearchType; typeLabel: string; title: string; href: string; snippet: SnippetPart[] }
  export interface SearchResponse { query: string; type: SearchType | null; total: number; results: SearchResult[] }
  ```
- Produces, in `app/lib/search/records.ts`:
  - `toSearchRecords(documents: SEARCH_QUERY_RESULT): SearchRecord[]`
  - `richTextToText(value: unknown[] | null | undefined): {headings: string[]; body: string[]}`
  - `BLOCK_TEXT: Record<BlockTypeName, (block) => {headings: string[]; body: string[]}>`, keyed by every name in
    `blockTypes` (sanity/schemaTypes/blocks/index.ts).
- Produces, in `queries.ts`: `SEARCH_QUERY`, written as a literal. It is the one place an exclusion rule goes. Shape:
  ```groq
  *[_type in ["page", "post"] && defined(slug.current)]{
    _id, _type, title,
    "href": ${DOCUMENT_HREF_GROQ},
    "summary": coalesce(seo.description, excerpt),
    body,
    "blocks": pageBuilder[_type != "reference"],
    "globalBlocks": pageBuilder[_type == "reference"]->block[0]
  }
  ```
  Raw blocks are fetched without a projection on purpose, because the flattening happens in `records.ts`. Add a
  comment above the filter: "Search leaves out anything filtered here: proposal landing pages go here when they
  exist."

**Steps:**

- [ ] **Step 1: Write the failing tests** in `tests/searchRecords.test.ts`. Build fixtures the way
  `tests/globalBlocks.test.ts` does (`paragraph`, `textBlock`, `placed`, `page`, `globalBlock` helpers). Load them
  with `createContentLoader(memorySource(dataset)).loadPublished(SEARCH_QUERY)`, then call `toSearchRecords`.
  - `it('flattens a page builder into headings and body')`: a text block with an `h2` "Our model" and a normal
    paragraph "We incubate ideas". Expect `headings` to contain `Our model` and `body` to contain `We incubate ideas`.
  - `it('includes the text of global blocks placed on the page')`: a global block with "Five value adds", placed on
    page `about`. Expect the `about` record's `body` to contain `Five value adds`, and expect no record with
    `type === 'globalBlock'`.
  - `it('keeps the text of callouts and pull quotes')`: rich text holding a `callout` (title "Note", body "Callout
    words") and a `pullQuote` (quote "Quoted words", attribution "Harriet", role "CEO"). Expect all five strings in
    `body` or `headings`.
  - `it('gives the home page the address /')`: a page with slug `home` gives `href === '/'`.
  - `it('turns posts into records with their excerpt as summary')`: a post with an excerpt and a body. Expect
    `type: 'post'`, `href: '/blog/<slug>'`, `summary` = the excerpt, and the body text in `body`.
  - `it('prefers the SEO description as summary')`.
  - `it('never includes drafts')`: dataset has `drafts.page-x` with the text "Secret draft". No record's fields
    contain it.
  - `it('survives a missing global block and an empty page')`: `placed('k', 'missing-id')` plus a page with no
    `pageBuilder`. Both pages produce records with their titles, and nothing throws. *(Review Focus 4)*
  - `it('has text for every block type')`: `Object.keys(BLOCK_TEXT).sort()` equals
    `blockTypes.map((t) => t.name).sort()`.
  - `it('turns the whole seed into records')`: `toSearchRecords` over `seed` gives one record per seeded page and
    post that has a slug. Their hrefs match `seededPagePaths()`, and no string contains stega. Check with
    `stegaClean(x) === x`.
- [ ] **Step 2: Run** `npx vitest run tests/searchRecords.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement.**
  - Add `SEARCH_QUERY`, then run `npm run typegen`.
  - Write `types.ts` and `records.ts`.
  - `richTextToText` walks Portable Text:
    - `block` with style `h1`–`h4`: its span text goes to headings;
    - any other `block`: to body;
    - `callout`: `title` to headings, `body` recursively;
    - `pullQuote`: `quote`, `attribution`, `role` to body;
    - `video`: `title` and `caption` to body;
    - anything else is skipped.
  - `BLOCK_TEXT.textBlock = (block) => richTextToText(block.content)`.
  - Join parts with `'\n'`, trim, and drop empty parts.
  - Records with no `href` are dropped.
  - `title` falls back to `'Untitled'`.
- [ ] **Step 4: Run** `npx vitest run tests/searchRecords.test.ts`, then `npm run typecheck`. Expected: PASS, and no
  untyped query.
- [ ] **Step 5: Add the `BLOCK_TEXT` step** to the "Adding a block" checklist in `docs/pages.md`. Run `npm test`.
  Expected: all green.

---

### Task 2: The index, search and snippets

Index records in memory and search them with the agreed ranking.

**Files:**
- Modify: `package.json`. Run `npm install minisearch` (a dependency, not a dev dependency).
- Create: `app/lib/search/snippet.ts`. Browser-safe and pure.
- Create: `app/lib/search/index.server.ts`
- Test: `tests/searchIndex.test.ts`

**Interfaces:**
- Consumes: `SearchRecord`, `SearchResult`, `SnippetPart`, `SearchType` and `SEARCH_TYPE_LABELS` from Task 1.
- Produces, in `index.server.ts`:
  - `createSearchIndex(records: SearchRecord[]): SearchIndex`, an opaque object holding the MiniSearch instance and the
    records by id.
  - `searchIndex(index: SearchIndex, query: string, options?: {type?: SearchType | null; limit?: number; offset?: number}): {total: number; results: SearchResult[]}`.
- Produces, in `snippet.ts`:
  - `snippet(text: string, terms: string[], maxLength?: number): SnippetPart[]`. Default `maxLength` is 160. It centres
    on the first match and adds `…` at cut ends. Parts with `match: true` are the words that start with a matched
    term, compared without case or accents.
- MiniSearch settings (the spec's ranking, pinned here):
  - `fields: ['title', 'headings', 'summary', 'body']`;
  - `searchOptions: {boost: {title: 4, headings: 2, summary: 1.5}, prefix: true, fuzzy: 0.2, combineWith: 'AND'}`;
  - `processTerm`: lower-case, then strip accents (`normalize('NFD').replace(/\p{M}/gu, '')`), applied both when
    indexing and when searching.
  - The type filter goes through MiniSearch's `filter` option, using `type` stored via `storeFields: ['type']`.
- **Snippet source:** the record's headings and body together (`headings + '\n' + body`). If the match is only in the
  title or summary, use `summary`, or failing that the start of the body.
- `terms` passed to `snippet` are MiniSearch's matched `terms` for the result.

**Steps:**

- [ ] **Step 1: Write the failing tests** in `tests/searchIndex.test.ts`, with hand-built `SearchRecord`s:
  - `it('finds a word deep in the body')`.
  - `it('matches the start of a word')`: "math" finds a record whose body says "Maths".
  - `it('forgives a small typo')`: "acelerate" finds "Accelerate".
  - `it('requires every word')`: "maths fund" finds the record with both words, but not the one with only "maths".
  - `it('ranks a title match above a body match')`: two records with "Incubate", one in the title and one in the
    body. The title one comes first.
  - `it('filters by type')`: `{type: 'post'}` returns only posts, and `total` counts only posts.
  - `it('pages through results')`: `limit: 1, offset: 1` returns the second result, with `total` still the full count.
  - `it('labels each result')`: `typeLabel === 'Post'` for a post.
  - `it('ignores case and accents')`: "cafe" finds "Café", and "MATHS" finds "maths". *(Review Focus 5)*
  - `it('returns nothing for punctuation and emoji')`: `'"'`, `'&&'`, `'--'` and `'🙂'` each give
    `{total: 0, results: []}` without throwing. *(Review Focus 1)*
- [ ] **Step 2: Add snippet tests** in the same file:
  - `snippet('… long text … Theory of Change …', ['theory'])` contains a part `{text: 'Theory', match: true}`, and its
    joined text is at most 160 characters plus the ellipses.
  - With no match in the text, it returns the opening of the text with no `match: true` parts.
- [ ] **Step 3: Run** `npx vitest run tests/searchIndex.test.ts`. Expected: FAIL.
- [ ] **Step 4: Implement** `snippet.ts` and `index.server.ts`.
- [ ] **Step 5: Run** `npx vitest run tests/searchIndex.test.ts && npm run typecheck`. Expected: PASS.

---

### Task 3: The search service (freshness and query limits)

Keep an index in memory, refresh it when it is stale, and normalise what visitors send.

**Files:**
- Create: `app/lib/search/service.server.ts`
- Create: `app/lib/search/params.ts`. Browser-safe, so the dialog can share the limits.
- Test: `tests/searchService.test.ts`

**Interfaces:**
- Consumes: `createSearchIndex` and `searchIndex` (Task 2), `toSearchRecords` (Task 1), `SEARCH_QUERY`,
  `loadPublishedContent`.
- Produces, in `params.ts`:
  - `MIN_QUERY_LENGTH = 2`, `MAX_QUERY_LENGTH = 100`, `DIALOG_RESULT_LIMIT = 8`, `PAGE_RESULT_LIMIT = 20`.
  - `parseSearchParams(params: URLSearchParams): {query: string; type: SearchType | null; page: number}`:
    - `q` is trimmed, whitespace collapsed, and cut to 100 characters;
    - `type` is kept only if it is a key of `SEARCH_TYPE_LABELS`;
    - `page` is a positive integer, defaulting to 1.
- Produces, in `service.server.ts`:
  - `createSearchService(options: {loadRecords: () => Promise<SearchRecord[]>; maxAgeMs?: number; now?: () => number}): SearchService`.
    The default `maxAgeMs` is `60_000`.
  - `interface SearchService { search(params: {query: string; type: SearchType | null; limit: number; offset?: number}): Promise<SearchResponse> }`
  - `searchService`: the default instance, whose
    `loadRecords = async () => toSearchRecords(await loadPublishedContent(SEARCH_QUERY))`.
- **Freshness rules (pinned by tests):**
  - no index yet: the call waits for a load;
  - fresh: answer from memory;
  - stale: answer from the old index now, and start one background reload;
  - concurrent calls share one in-flight load;
  - a failed reload keeps the old index and retries on a later call;
  - a failed first load rejects (the routes turn that into "unavailable").
- A query shorter than `MIN_QUERY_LENGTH` returns `{query, type, total: 0, results: []}` without loading.

**Steps:**

- [ ] **Step 1: Write the failing tests,** with a fake `loadRecords` (a `vi.fn` returning records) and a fake `now`:
  - `it('loads once and answers from memory while fresh')`: two searches give `loadRecords` 1 call.
  - `it('answers from the old index while it reloads a stale one')`: advance `now` 61 s, then search. The result comes
    from the old records, `loadRecords` has 2 calls, and after the reload resolves a search sees the new records.
  - `it('shares one load between concurrent searches')`: `Promise.all` of three searches before the first load
    resolves gives 1 call.
  - `it('keeps the old index when a reload fails')`: the second load rejects, and searches still answer from the
    first records. *(Review Focus 2)*
  - `it('rejects when the first load fails')`.
  - `it('returns nothing for a one-letter query without loading')`.
  - `parseSearchParams` cases:
    - `'  maths   fund '` gives `'maths fund'`;
    - 300 characters are cut to 100;
    - `type=bogus` gives null;
    - `page=-3` and `page=x` give 1.
  - `it('searches the seed end to end')`: a service whose `loadRecords` uses `memorySource(seed)` through
    `createContentLoader(...).loadPublished(SEARCH_QUERY)`. Pick a word that appears only inside a seeded page's body,
    and expect that page's href in the results.
- [ ] **Step 2: Run** `npx vitest run tests/searchService.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `params.ts` and `service.server.ts`.
- [ ] **Step 4: Run** `npx vitest run tests/searchService.test.ts && npm run typecheck`. Expected: PASS.

---

### Task 4: The search endpoint and the results page

**Files:**
- Modify: `app/routes.ts`. Add `route('api/search', 'routes/api.search.tsx')` and
  `route('search', 'routes/search.tsx')`, both before the `*` splat.
- Create: `app/routes/api.search.tsx`. Resource route, loader only.
- Create: `app/routes/search.tsx`
- Modify: `sanity/pagePaths.ts:58-64`. Add `'search'` to `RESERVED_ROOT_SLUGS`, with a comment.
- Modify: `app/lib/seo.ts`. `buildMeta` gains `noindex?: boolean`, which emits `{name: 'robots', content: 'noindex'}`.
- Modify: `TODO.md`. In the edge-caching item, add `q` and `type` to the `Netlify-Vary` query list.
- Test: `tests/searchRoutes.test.ts`. Also extend `tests/seo.test.ts` for `noindex`.

**Interfaces:**
- Consumes: `searchService`, `parseSearchParams`, the limits, and the types.
- Produces:
  - **`GET /api/search?q=&type=`** returns `SearchResponse` as JSON, with `DIALOG_RESULT_LIMIT` results.
    - Headers: `Cache-Control: public, max-age=0, s-maxage=60`.
    - If the service rejects: status 503 with `{error: 'unavailable'}` and `Cache-Control: no-store`.
  - **`/search?q=&type=&page=`**:
    - The loader returns `{response: SearchResponse | null, unavailable: boolean}`, with `PAGE_RESULT_LIMIT` per page.
    - The meta has the title "Search" (or `Search: <q>`) and `noindex`.
    - The component renders:
      - a GET `<form action="/search">` with `<input type="search" name="q">`;
      - type filter links: "All", then one per `SEARCH_TYPE_LABELS` entry, keeping `q` (`?q=…&type=post`);
      - the result count, and the results (title link, type label, snippet with `<mark>` on match parts);
      - "Previous" and "Next" page links when `total > PAGE_RESULT_LIMIT`;
      - a no-results message, and an unavailable message.
    - It uses the existing `Container` and typography, with no new visual design.
  - For testability, both loaders take the service from a module-level getter. Tests replace it with
    `vi.mock('~/lib/search/service.server')`.

**Steps:**

- [ ] **Step 1: Write the failing tests:**
  - api loader with `?q=maths` gives status 200, JSON `SearchResponse`, and the cache header above.
  - api loader with `?q=%22` (a lone quote) gives 200 with `total: 0`. *(Review Focus 1)*
  - api loader when the service rejects gives 503 with `{error: 'unavailable'}` and `no-store`. *(Review Focus 2)*
  - search loader when the service rejects gives `{unavailable: true}` and does not throw.
  - search loader with `?q=maths&type=post&page=2` calls the service with `{query: 'maths', type: 'post', limit: 20, offset: 20}`.
  - `buildMeta({title: 'Search', noindex: true})` includes `{name: 'robots', content: 'noindex'}`.
  - `RESERVED_ROOT_SLUGS` contains `'search'`. The page slug validation in pagePaths tests rejects a root page with
    slug `search`. Follow how the existing reserved-slug tests are written.
- [ ] **Step 2: Run** `npx vitest run tests/searchRoutes.test.ts tests/seo.test.ts tests/pagePaths.test.ts`.
  Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the routes, the `noindex` option, the reserved slug, and the TODO.md line.
- [ ] **Step 4: Run** `npm run typecheck && npm test`. Expected: all green.
- [ ] **Step 5: Manual check, in a clone on port 5176+:**
  - `/search?q=<a word from the seed>` lists the page;
  - `/search` with no query shows just the form;
  - the page source has `<meta name="robots" content="noindex">`;
  - `/sitemap.xml` doesn't list `/search`.

---

### Task 5: The search dialog in the header

**Files:**
- Create: `app/lib/search/requests.ts`. Debounce, abort and stale-reply logic, with no React and no DOM, so it can be
  tested in Node. The repo has no DOM test environment, so don't add one.
- Create: `app/components/SearchDialog.tsx`. The UI, a thin layer over `requests.ts`.
- Modify: `app/components/SiteHeader.tsx`. Add a magnifying-glass button, to the left of the CTA, and visible at
  every width.
- Modify: `scripts/check-bundle.mjs`. Add a MiniSearch marker.
- Modify: `CONTEXT.md`. Add **Search** and **Search index** under a new "## Search" heading, in the file's style.
- Create: `docs/search.md`. How search works, how to make a new content type searchable (add it to `SEARCH_QUERY`, a
  label in `SEARCH_TYPE_LABELS`, and `toSearchRecords`), and freshness. Link it from `README.md`'s docs list.
- Test: `tests/searchRequests.test.ts`

**Interfaces:**
- Consumes:
  - `GET /api/search` (Task 4);
  - `SearchResponse` and `SnippetPart` (Task 1);
  - `MIN_QUERY_LENGTH` and `MAX_QUERY_LENGTH` (Task 3).
- Produces, in `requests.ts`:
  ```ts
  export type SearchState =
    | {status: 'idle'}                                   // query too short
    | {status: 'loading'; query: string}
    | {status: 'done'; query: string; response: SearchResponse}
    | {status: 'unavailable'; query: string}
  export function createSearchRequests(options: {
    fetch: typeof fetch; onChange: (state: SearchState) => void; delayMs?: number  // default 150
  }): {update(query: string): void; dispose(): void}
  ```
- Produces: `SearchDialog({open, onClose}: {open: boolean; onClose: () => void})`, rendered by `SiteHeader`. It
  holds a `createSearchRequests` instance for as long as it is open, and disposes of it on close.
- **Behaviour (pinned):**
  - A native `<dialog>`, opened with `showModal()`, so focus is trapped and Escape closes it. Focus goes to the input
    on open, and back to the magnifying glass on close.
  - The input is a combobox: `role="combobox"`, with `aria-expanded`, `aria-controls` and `aria-activedescendant`
    pointing at a `role="listbox"` of `role="option"` results.
  - Requests are debounced 150 ms, and each new request aborts the previous one with `AbortController`. Responses that
    arrive for an older query are ignored. Queries shorter than `MIN_QUERY_LENGTH` clear the list without a request.
  - ArrowDown and ArrowUp move the active option. Enter on an active option navigates to its `href`. Enter with no
    active option navigates to `/search?q=<query>`.
  - Each option shows the title, the type label, and the snippet with `<mark>`.
  - The dialog shows "See all results" (a link to `/search?q=`) when `total > results.length`. It shows "No results
    for “…”" when there are none. On a 503 or network error it shows "Search isn't available right now. Try again
    shortly."
  - Navigating, whether by link or Enter, closes the dialog. The header already closes menus on `pathname` change, so
    do the same for the dialog.
  - Without JavaScript, the magnifying glass is a plain link to `/search`.
- **The bundle marker** for `check-bundle.mjs` is a string literal from MiniSearch's source that survives
  minification. Pick one by grepping `node_modules/minisearch/dist`, for example an error message. Extend the failure
  message to name search: "MiniSearch is in visitors' JavaScript: only `*.server.ts` files may import it."

**Steps:**

- [ ] **Step 1: Write the failing tests** in `tests/searchRequests.test.ts`. Use plain Node, `vi.useFakeTimers()`,
  and a `vi.fn` standing in for `fetch` that resolves `Response` objects.
  - `update('ma')`, then `update('math')` within 150 ms, makes one request, to `/api/search?q=math`.
  - `update('mat')` with a slow response, then `update('maths')` with a fast one: the last `onChange` is
    `{status: 'done', query: 'maths'}`, no `done` state for "mat" is ever emitted after it, and the first request's
    `signal.aborted` is true. *(Review Focus 3)*
  - `update('m')` makes no request and emits `{status: 'idle'}`.
  - A 503 response emits `{status: 'unavailable'}`. A rejected fetch that isn't an abort does too.
  - After `dispose()`, a pending timer makes no request.
- [ ] **Step 2: Run** `npx vitest run tests/searchRequests.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `requests.ts`, then `SearchDialog.tsx` over it, the header button, the bundle marker,
  `CONTEXT.md` and `docs/search.md`. The dialog's keyboard and focus behaviour is checked in Step 5, not in unit
  tests.
- [ ] **Step 4: Run** `npm run typecheck && npm test`, then `npm run build && npm run check:bundle`. Expected: all
  green, and the bundle check prints both OK lines with no MiniSearch leak.
- [ ] **Step 5: Manual check, in the clone on port 5176+ with headless Chrome:**
  - opening the dialog focuses the input;
  - typing a seeded word lists results;
  - the arrow keys and Enter navigate;
  - Escape closes the dialog and returns focus to the button;
  - with JavaScript disabled, the button goes to `/search`.

  Confirm `lsof` still shows 5173 and 3333 owned by the user's processes.
