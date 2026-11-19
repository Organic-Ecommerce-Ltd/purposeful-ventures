# Site search review: findings and handoff

Paused 11 November 2026. Pick up from here.

> **Finished, 11 November:** every batch (1–6) is done and in the live code. 482 tests pass, and the headless-Chrome
> dialog check passes 24/24. The batch 1 patch below is already applied: don't apply it again. This document is now
> a record.
>
> Later the same day, two more were added:
> - saving built indexes to Netlify Blobs (finding 25), so a new server restores one instead of building it;
> - a "Searching…" line on `/search`, matching the dialog.
>
> Both are covered in docs/search.md. Saving to Blobs can only be confirmed working on Netlify itself: if Blobs is
> unavailable, search builds its index as before.
>
> Not done, by choice: indexing alt text.
>
> Known minor gaps:
> - a complete plural still matches longer words through its singular ("events" also finds "eventually");
> - highlighting doesn't join R&D or hyphenated compounds the way the index does.

## Where things stand

- **Live code:** site search as built on 10 November (see [docs/search.md](../../search.md) and the
  [spec](../specs/2026-11-10-site-search-design.md)). It works, and 439 tests pass. None of the review's fixes
  are in the live code yet.
- **Review:** six reviewers each examined one area of search, measuring and reproducing in a copy of the project:
  - ranking;
  - text extraction;
  - snippets;
  - server performance and caching;
  - the dialog and results page;
  - failure handling.

  They found 48 issues, almost all measured. The independent verification step didn't run (it hit the usage
  limit), but every fix starts with a test that reproduces its finding, so the failing test is the check.
- **Batch 1 is done but not applied.** It's saved as a patch:
  [2026-11-11-search-batch1.patch](2026-11-11-search-batch1.patch). With it, 446 tests pass and the type check
  passes.
- **Scope chosen for the next session:** the most valuable fixes only. That's batches 2, 4 and 5, plus the
  reopen race from batch 6. Snippet polish and the smaller dialog fixes come later.

## Picking up

1. Apply batch 1 from the project root. Do a dry run first, then apply for real:

   ```
   patch -p1 --dry-run < docs/superpowers/handoffs/2026-11-11-search-batch1.patch
   patch -p1 < docs/superpowers/handoffs/2026-11-11-search-batch1.patch
   ```

   A dry run against the current code applied cleanly to all 8 files. If the files have changed since, re-do
   batch 1 from the description below.
2. Run `npm run typegen && npm run typecheck && npm test`. Expect 446 to pass.
3. Do the remaining batches test-first: write a test that reproduces the finding, watch it fail, then fix it.
   The reviewers' prototypes in [prototypes/](prototypes/) are measured, working references (rename them from
   `.ts.txt`). Their imports point at the review copy, so adapt them; don't copy them as-is.
4. Work in a copy of the project on spare ports. The owner's dev servers on 5173 and 3333 must keep running.
   There's no git history, so back up files before copying changes back.

## What batch 1 changed (text extraction and the index query)

Findings 1–6, 8, 21 and part of 3, 16 and 19 (numbers as in the
[raw findings](2026-11-11-search-review-raw-findings.txt)):

- **`SEARCH_QUERY` fetches text fields only,** about half the bytes. A page's blocks come in page order, with
  each global block resolved where it is placed and marked `global`.
- **Captions are searchable:** rich text image captions and a post's main image caption. So are button labels.
  Alt text isn't, because visitors don't see it.
- **One malformed document can no longer take search down.** Every field is read defensively, and a document
  that still can't be read is left out and logged with its id.
- **Each rich text type's text is declared in a typed map** (`RICH_TEXT_TEXT`), so adding a rich text object
  fails the type check until its text is declared.
- **Each record gains `passage`:** all its text in reading order, with lines ended as sentences ("Our model.
  We incubate…"). Snippets don't use it yet; that's batch 3.
- **The summary no longer repeats a sentence** when the SEO description matches the excerpt.
- **The test harness** (`tests/support/memorySource.ts`) no longer returns release versions (`versions.*`).

## Remaining batches

### Batch 2: ranking (highest value). Findings 26, 28–34, 20

Port the reviewers' recommended configuration (`prototypes/ranking-recommended.ts.txt`, built on
`ranking-fixedIndex.ts.txt`) into `app/lib/search/index.server.ts`. Measured on synthetic charity and
education content at 250 and 1,000 documents: recall 82% → 99%, top-8 precision 97% → 99–100%, and dead ends
13 → 1.

- **Plurals (28).** "open days", "charities" and "stories" find nothing today. Fold plurals with an S-stemmer
  at index and query time, and index both the word as typed and folded, so a half-typed plural still matches.
- **Stop words (29).** "what is beacon" requires every word, so questions fail. Drop stop words when the query
  has other words, but keep short capitalised acronyms (IT, US).
- **Typos (30).** Match exact and prefix first, and use typo matches only when that finds nothing. Add
  swapped-letter variants for words of 4+ letters ("shcool"), skipping stop words, so "form" doesn't match
  "from". Cap fuzziness at 2 edits (20, 26).
- **Tokenizer (31).**
  - Drop possessive 's ("St Mary's").
  - Join R&D and Q&A: today they match nearly everything.
  - Split on symbols, so "£5" finds 5.
  - At index time, also index hyphenated compounds and thousands joined up.
- **Cost (26).** One-letter terms match exactly unless they're the last word. Dedupe and cap the terms at 10:
  a crafted query cost 0.5–3 s of CPU.
- **Order (32, 33).** A result whose title is the query comes first, then results with the words adjacent and
  in order, then the rest by score. Break ties by id.
- **Tests (34).** Add regression cases: charity/charities, "open days", "what is beacon", R&D, Q&A, £5m,
  St Mary's, "shcool", "form" not finding "from", and typing "families" letter by letter never losing results.

### Batch 4: server reliability and freshness. Findings 7, 9, 10/23, 24, 25

- **Hung requests (7). Root cause confirmed.** `@sanity/core-loader` shares every in-flight server request and
  never drops a stalled one, while `@sanity/client`'s default timeout is 5 minutes. After search's 8-second
  timeout, every retry joins the dead request, so search stays down for up to 5 minutes after Sanity recovers.
  Page loads can hang the same way.
  - Fix: `setServerClient(client.withConfig({token, timeout: 10_000}))` in `app/lib/sanity/content.server.ts`.
    Measured to work.
- **Backoff (9).** After a failed load, pause 10 s, doubling up to 2 minutes, and answer from the old index
  meanwhile. With no index, fail at once. Log once per failure, with how many in a row. Start loads with
  `Promise.resolve().then(loadRecords)`, so a synchronous throw counts as a failure. A cold search waits at
  most about 8 s while the load carries on. See `prototypes/resilience-service.ts.txt`.
- **Staleness (10, 23).** On a quiet instance, the first search can answer from an index hours old. An editor
  publishes, searches, and doesn't find it.
  - Fix: past a hard limit (about 5 minutes), wait up to about 1.5 s for the rebuild before falling back to
    the old index.
- **Change check (24).** Before a rebuild, fetch a small stamp: the count of page, post and globalBlock
  documents and the newest `_updatedAt`. If it hasn't changed, keep the index and skip the full reload. That
  makes rebuilds cheap and staleness waits short.
- **Cold-start docs (25).** Correct docs/search.md: the first search on a fresh instance waits for a full
  build, which grows with content (several seconds at 1,000+ documents). Saving the index to Netlify Blobs
  would fix that, but it's a large change and left for later.

### Batch 5: results while typing. Findings 36, 41, 27/46, 11, 13

- **Results only on a pause (36).** Today each keystroke cancels the request in flight, so results appear only
  when typing pauses.
  - Fix: keep one request in flight at a time, newest words queued. Show a reply for older words as the
    previous results while loading. Never abort just because more was typed.
- **Cold-start fan-out (41).** On a cold start, an average typist fires about 8 overlapping requests, each
  possibly hitting its own cold function. One in flight at a time (as above) fixes this too.
- **Cache (27, 46).** Keep a cache of recent replies, about 30, for 60 s, shared across dialog opens.
  Backspacing and repeat searches are then instant, saving about 274 ms each.
- **Reply shape (11).** Check a reply's shape before showing it; treat a wrong shape as unavailable. A tab
  running an older deploy could otherwise crash the page.
- **Retry (13).** After "Try again shortly", let the same words ask again. Give each request a 10-second
  timeout, so a stalled one says unavailable instead of leaving old results up.

### From batch 6, in scope: the reopen race. Finding 35, root cause confirmed

`SiteHeader`'s effect on `pathname` closes the dialog when a navigation *commits*. Search reopened while a page
is still loading (common on a slow connection or a cold function) shuts when that page arrives, losing what
was typed. Back and Forward behave the same.

- Fix: close menus and search when a navigation *starts*:
  `const navigation = useNavigation(); const leaving = navigation.state === 'idle' ? null : navigation.location.key`,
  and an effect on `leaving` that closes them. Verified by the client reviewer: 0 of 10 lost.

## Later (not in the chosen scope)

- **Batch 3, snippets (14–19, 22).**
  - Cut passages from `passage`, in document order.
  - Open at the window holding the most distinct words searched for, weighted by length.
  - Highlight only words whose processed form is a matched term: today "events" lights up "Eventually".
  - Never cut a match out of a long URL.
  - Make the dialog's 2-line clamp actually apply: remove `block`, and keep the match near the start.
  - Snippets on long documents are about 40× faster with Set lookups.
  - Prototype: `prototypes/snippets-snippet.ts.txt`.
- **Batch 6, the rest (37–40, 42–48).**
  - "Searching…" after about 300 ms on a slow first search.
  - Reset the active result when typing, so Enter goes to a search for the new words.
  - Selecting text by dragging no longer closes the dialog.
  - Scroll the active result into view, and always render the listbox.
  - Cmd, Ctrl and Shift-click on results and the glass open new tabs.
  - IME Enter doesn't submit.
  - `/search`: redirect a page beyond the last to the last page; say "Type at least 2 letters"; key the input
    on `location.key`.
  - Enter on the current page replaces the history entry.
  - A single Escape closes the dialog.
- **Index persistence in Netlify Blobs (25),** worth revisiting past about 1,000 documents.
- **Docs.** Update docs/search.md for each batch as it lands: captions and buttons now searched, typo tiers,
  stop words, plurals, freshness, backoff, cold starts.

## Things the review checked and found fine

- `waitUntil` is wired in production: the Netlify adapter sets `netlifyRouterContext`.
- Drafts and stega never reach records or replies, even from a misbehaving source.
- The in-memory GROQ harness returns byte-identical `SEARCH_QUERY` results to real Sanity, so harness-based
  tests are trustworthy.
- Paging, the type filter and totals are consistent, and the dialog and `/search` agree.
- Queries are about 1 ms median at 1,000 documents, and an index build takes about 0.2 s.
- Snippets are computed only for the returned page of results.

The full list is in the `checkedAndFine` arrays of `prototypes/review-*-RESULT.json`.

## Files here

- [2026-11-11-search-batch1.patch](2026-11-11-search-batch1.patch): the finished batch 1.
- [2026-11-11-search-review-raw-findings.txt](2026-11-11-search-review-raw-findings.txt): all 48 findings,
  numbered as above, with impact and proposed fix.
- `prototypes/review-*-RESULT.json`: each reviewer's full findings, evidence, and what they checked and found
  fine.
- `prototypes/*.ts.txt`: the reviewers' working prototypes. `browser-check-cdp-search.mjs.txt` is the
  headless-Chrome dialog check (16 checks); point it at the copy's port.
