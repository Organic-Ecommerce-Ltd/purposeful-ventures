# Search

Visitors can search everything the site has published: pages and posts, including the words inside every block
and every global block. The magnifying glass in the header opens a search box over the page, with results as you
type. Enter goes to `/search?q=…`, which lists every result, has a filter by content type (`?type=post`), and can be
shared. Without JavaScript, the magnifying glass is a link to `/search`, whose form still works.

## How it works

Searching page builder content directly in Sanity on every keystroke would be slow: each search would have to dig
through every page's blocks and follow every global block. So that digging happens once, not per search:

1. **Records.** One query, `SEARCH_QUERY` in [app/lib/sanity/queries.ts](../app/lib/sanity/queries.ts), fetches the
   text of every published page and post through Sanity's CDN (text fields only), with each global block resolved
   where it is placed. Then [app/lib/search/records.ts](../app/lib/search/records.ts) turns each one into a
   plain-text **search record**: its title, headings, summary (SEO description and excerpt) and body, plus all of it
   in reading order for the passage a result shows. A document whose content can't be read is left out and logged,
   so one bad document can't take search down.
2. **The index.** [app/lib/search/index.server.ts](../app/lib/search/index.server.ts) indexes the records with
   [MiniSearch](https://lucaong.github.io/minisearch/), in the server function's memory. That file is also where
   ranking is decided. How words are read is in [app/lib/search/words.ts](../app/lib/search/words.ts):
   - every word searched for must match, except words like "what", "is" and "the" when there are others ("what is
     beacon" finds Beacon). A short word in capitals ("IT") is an acronym and always counts;
   - singular and plural are the same word ("open days" finds "open day", "charities" finds "charity");
   - words match from their start as they're typed ("math" finds "Maths"); a one-letter word only when it's last;
   - possessives, "R&D", money and hyphens read as people write them ("St Marys" finds "St Mary's", "5m" finds
     "£5m", "multiyear" finds "multi-year"); case and accents don't matter;
   - typos are forgiven only when nothing matches as typed: a letter or two off in words of six letters or more
     ("acelerate" finds "Accelerate"), or two neighbouring letters swapped ("shcool"), but never into another
     common word ("form" isn't "from");
   - order: a result whose title is the search comes first, then results with the words side by side, then the
     rest by score, where a match in the title counts most, then headings, then the summary, then the body (a
     global block counts as body, headings included). Ties go by id.
   - a search uses at most 10 words, so a crafted query can't cost the server much.
3. **Searching.** [app/lib/search/service.server.ts](../app/lib/search/service.server.ts) answers each search from
   the index in memory, in a few milliseconds. `/api/search` (the box as you type) and `/search` (the results page)
   both use it, so they always agree.

**Freshness.** Once the index is a minute old, the next search starts a rebuild and answers from the old index
meanwhile. A rebuild first asks Sanity a tiny "has anything changed?" question (`SEARCH_STAMP_QUERY`), and reloads
everything only when something has. Sanity clears its CDN on publish, and `/api/search` replies may be cached for a
minute, so a published change is searchable within about two minutes on a busy site. No webhooks are needed.
- On a quiet server, an index more than 5 minutes old is too old to answer from straight away: the search waits up
  to 1.5 s for a fresh one, then falls back. So an editor who publishes and then searches finds their change.
- On Netlify, a rebuild started by a search is kept running after the response (`context.waitUntil`), so it can
  finish.

**Failures.**
- A failed rebuild keeps the old index. The next try waits 10 seconds, doubling with each failure in a row up to 2
  minutes, so an outage costs Sanity a few requests, not one per search. Each failure is logged once, with how many
  in a row. Only one rebuild runs at a time.
- Server requests to Sanity give up after 10 seconds (Sanity's own default is 5 minutes, and a stalled request would
  otherwise hold up every retry).
- With no index at all, a search waits at most 8 seconds for one; the load carries on, and its index is kept when it
  lands (in the pause after a failure, it fails at once). The box says search isn't available right now,
  `/api/search` answers 503, and the results page shows a message.

**Saved indexes (cold starts).** A new server instance (after a deploy, when traffic grows, or after a quiet spell)
has no index yet, and building one takes time: about 0.1 s at launch, 0.8 s at 1,000 documents, 4 s at 3,000. So a
built index is saved, compressed, to Netlify Blobs in the background (about 0.5 MB at launch, 4 MB at 1,000
documents), under the change stamp it was built from. A new server whose stamp matches restores it in a fraction of
the time, and loads nothing from Sanity but the stamp.
- Saved indexes belong to the deploy (a deploy-scoped store, `search-index`), so a deploy that changes how search reads
  words never reuses an old one. Netlify removes them with the deploy.
- An index is saved only when that stamp isn't saved already, so busy servers don't save the same one over and over.
- If Blobs isn't there (in development and tests) or fails, search builds its index exactly as before, and logs
  the failure.
- `SNAPSHOT_FORMAT` in index.server.ts changes when what is saved changes.

**What a result shows.** Its passage comes from the page's text in reading order, cut around the place where
most of the words searched for appear together, with exactly the matched words highlighted (a plural for its
singular too). In the dialog it's two lines, with the match near the start
([app/lib/search/snippet.ts](../app/lib/search/snippet.ts)).

**While searching.** On a slow connection or a cold server, the box and `/search` say "Searching…" after 0.3 s, so
it doesn't look as if nothing happened. A quick answer never shows it.

**As you type.** The box asks one question at a time: words typed while a request is out go as soon as it answers,
so results keep coming while someone types and a cold server isn't sent a burst of requests. The last results stay
on screen while newer ones load. Replies are remembered for a minute (backspacing answers at once). A request gives
up after 10 seconds (a reply that can't be read counts as a failure), and after "isn't available" the same words can
be tried again. At most 30 replies are remembered, shared by every open of the box. Replies can't arrive out of order:
only the newest words ever end as the results shown.

**Published only.** Search always reads published content without stega, whoever is searching, editors in draft mode
included.

**Kept off visitors' downloads.** The search library lives in `*.server.ts` files. Visitors' browsers only fetch small
JSON replies. `npm run check:bundle` fails if MiniSearch ever reaches visitors' JavaScript.

**Not indexed by search engines.** `/search` has `<meta name="robots" content="noindex">`, and isn't in the sitemap.
`search` is a reserved first segment (`RESERVED_ROOT_SLUGS`), so no page can take `/search`.

## What isn't searched

- **Site settings** (the header and footer). They are on every page, so they would match everything.
- **Global blocks on their own.** Their words are found through the pages they're placed on.
- **Alt text**, which visitors don't see. Media captions, button labels, quotes, stats, cards, accordion and timeline items
  are searched, and so is a post's main image caption.
- **Drafts.**

## Making a content type searchable

For a new document type with its own URL (see
[Adding a document type with its own URL](pages.md#adding-a-document-type-with-its-own-url)):

1. **The query.** Add the type to the filter in `SEARCH_QUERY` and in `SEARCH_STAMP_QUERY`, and project its text
   fields (rich text through `searchRichTextFragment`, as `body` is for posts). Run `npm run typegen`.
2. **Its label.** Add it to `SEARCH_TYPE_LABELS` in [app/lib/search/types.ts](../app/lib/search/types.ts). That is
   what results call it, and its key is the `?type=` value, so choose it once: it ends up in shared links.
3. **Its record.** In `toSearchRecords` ([app/lib/search/records.ts](../app/lib/search/records.ts)), say which fields
   are its headings, summary and body. `richTextToText` handles rich text.
4. **Test it.** Add a case to [tests/searchRecords.test.ts](../tests/searchRecords.test.ts).

A new **block** needs an entry in `BLOCK_TEXT` (records.ts). TypeScript asks for one once the types are regenerated,
and a test checks every block has one.

**Leaving something out**: filter it out in `SEARCH_QUERY`. That is the one place that decides what can be found.
It already leaves out any page or post an editor has hidden with "Hide from search engines and site search" in its
SEO fields (`seo.noIndex`), which is how a proposal landing page stays out (see
[Hiding a page](seo-performance-security.md#hiding-a-page)).

**Filters** (portfolio, pillar and so on, when those content types exist):
1. add the values to the record;
2. list them in `storeFields` in index.server.ts;
3. filter on them in `searchIndex`, the way `type` is;
4. read them in `parseSearchParams` ([app/lib/search/params.ts](../app/lib/search/params.ts)).

## Tests

- [tests/searchRecords.test.ts](../tests/searchRecords.test.ts): the query and the flattening, on real GROQ, over
  the seed and hand-made content.
- [tests/searchIndex.test.ts](../tests/searchIndex.test.ts): matching, ranking, filters and snippets.
- [tests/searchService.test.ts](../tests/searchService.test.ts): freshness, failures, query limits and saved indexes.
- [tests/searchSnapshots.test.ts](../tests/searchSnapshots.test.ts): the Netlify Blobs connection, against the local
  Blobs server `@netlify/blobs` ships for tests.
- [tests/searchRoutes.test.ts](../tests/searchRoutes.test.ts): `/api/search` and `/search`.
- [tests/searchRequests.test.ts](../tests/searchRequests.test.ts): the box's requests as you type: one at a time,
  results while typing, remembered replies, timeouts and retries, never ending on an old reply.
