# Site search: design

Date: 10 November 2026. Status: agreed in conversation, ready to plan.

## Why

Every site map option for Purposeful Ventures (Ecrubox's options doc, 6 November) includes **site search**, with
shared filters to come later (portfolio, pillar, way of working, current or past, content type). The doc also says
news and research should be "owned on the site and searchable". Search works the same whichever option is chosen at
the 10 November review, so it can be built now.

The owner has used page builder sites where search was slow. The cause was searching deep inside page builder content
live, on every keystroke. Avoiding that is the main design constraint.

## Goals

- **Everything published can be found.** All content, not only titles: text inside page builder blocks, global blocks
  wherever they are placed, post bodies, and later every new content type. The owner was clear that nothing should be
  "hidden away". A visitor who searches for something on the site finds it.
- **Search like any other site:**
  - a magnifying glass in the header, on every page, opens a search box over the page;
  - results appear as the visitor types;
  - choosing a result (click, or the arrow keys and Enter) goes straight to it;
  - pressing Enter without choosing one goes to a results page at a shareable address (`/search?q=maths`).
- **The list as you type and the results page agree.** Both search the same full-text index, so a match found on one
  appears on the other, ranked the same.
- **Fast as you type.** Each keystroke is a lookup in an index that already exists, never a query through Sanity's
  page builder.
- **Forgiving.** Partial words match ("math" finds "Maths"), and so do small typos ("acelerate" finds "Accelerate").
- **A result shows why it matched:** its title, its content type, and the passage where the words were found, with
  those words highlighted.
- **New content types are cheap to add.** A type declares how it becomes plain text and where it lives, and it is
  searchable. Filters (portfolio, pillar and so on) can be added later without redesigning search.

## Non-goals (for now)

- **Visual design.** The search box and results page should be clean, accessible and use the site's existing styles
  and components, but the real design comes later. Don't spend effort on polish.
- **Filters beyond content type.** The other filters need content types that don't exist yet. Build the results page
  so filters are query parameters (`?type=post`) and adding one is straightforward.
- **Searching inside PDFs.** A research report is found by its summary page.
- **Semantic or "AI" search**, synonyms, and search analytics.
- **Proposal landing pages** don't exist yet. When they do, they must be left out of search. This design only needs
  one obvious place where an exclusion rule goes.

## Anti-goals (a failure even if it works)

- A match that the results page finds but the list as you type never could. Both use the full text.
- Typing that feels laggy, or results that arrive out of order (a slow reply for "mat" replacing the newer one for
  "maths").
- Draft or unpublished content reaching visitors. Search is always published content, whatever the visitor's cookies
  say, including for editors in draft mode.
- Stega (Sanity's invisible click-to-edit characters) in the index, the results or the highlighted passages.
- A large download for visitors. Search runs on the server, and the browser only receives each small reply.
- Visitors' JavaScript gaining Sanity's client or the search library. `npm run check:bundle` must still pass.

## How it works (decided in conversation)

**Search runs on the site's server, against an index held in memory.** Two simpler options were rejected:

- Querying Sanity on every keystroke: this is the slow path from the owner's past experience.
- Shipping the index to the browser: about 100 KB compressed at launch, but over 1.5 MB at 600 items of 800 words.
  Capping it by indexing only titles and opening text was rejected, because it hides matches from the list as you
  type.

**Building the index:**

- One GROQ query, over published content through Sanity's CDN. Use the existing `loadPublishedContent`, which never
  uses stega.
- It returns one record per searchable document, with text flattened to plain text: page builder blocks and global
  blocks are resolved and flattened.
- The server builds the index from those records and keeps it in memory.

**Keeping it fresh:**

- The index is rebuilt when it is more than about a minute old.
- While a rebuild runs, searches keep using the old index (stale-while-revalidate), and only one rebuild runs at a
  time.
- Sanity clears its CDN when content is published, so new content is searchable within about a minute. No webhooks.
- The first search on a cold server instance builds the index before answering. That takes about a second and is
  acceptable.

**One search, two places.** The list as you type and the results page call the same function on the server, with the
same ranking. The list shows the top few results. The results page shows them all, a page at a time if needed.

## What a searchable record holds

For each document:

- its id and type;
- the content type's name as visitors see it ("Page", "News");
- its title and its address (`href`);
- its text, kept in a few fields so ranking can weight them:
  - title;
  - headings;
  - summary (SEO description or excerpt);
  - body (everything else).

Later types add their filter values (portfolio, pillar, mode, status) to the same record.

**Ranking (owner's intent, builder tunes):** a match in the title beats one in a heading, which beats the summary,
which beats the body. A result should contain all the words searched for, not any one of them (my call; it is what
people expect from "like any other search").

**Content today:**

- **Pages.** Title, SEO description, and the text of every block in the page builder, with global blocks resolved to
  the block they hold. Pages with no address are left out. The home page is included, at `/`.
- **Posts.** Title, excerpt, SEO description and body.
- **Global blocks.** Not results of their own: their text is found through the pages they are placed on.
- **Site settings.** Not searched. The header and footer appear on every page and would match everything.

**Rich text** becomes plain text through its blocks' text, as `pt::text()` does. Headings (rich text styles `h1` to
`h4`) feed the headings field. Inline objects inside rich text, such as buttons, can be left out unless they are cheap
to include.

**Adding a content type** should mean one entry in one list: how to select it, how to project its fields to the record
above, its display name, and its address (the existing `DOCUMENT_HREF_GROQ` / page path helpers already know how
documents become addresses). The page builder's flattening is written once and reused by every type that has one.

## Behaviour details

**The search box:**

- An accessible dialog: focus moves into the box when it opens, Escape closes it, focus returns to the magnifying
  glass, and the results can be navigated with the keyboard.
- Requests wait for a short pause in typing, and any earlier request still in flight is cancelled, so only the newest
  results are shown.
- It shows a message when nothing matches.
- It shows a short list of the best results (around 6 to 8), with a "See all results" link to the results page.

**The results page (`/search`):**

- Works without JavaScript, through an ordinary form submitting `?q=`.
- It is server-rendered and has a content-type filter (`?type=`).
- It is marked `noindex` and left out of the sitemap, so search engines don't index search results.

**Limits:** very short queries (under 2 characters) return nothing, and very long ones are cut to a sensible length.

**The search endpoint** (for the box) returns JSON. It is published content only, so it can carry a short public cache
header. It must never be cached as a draft response.

## Constraints

- The stack is unchanged: React Router 8 on Netlify (server function), Sanity, Vitest. Follow the repo's conventions:
  TypeGen-readable literal GROQ (see `sanity/pagePaths.ts`), queries in `app/lib/sanity/queries.ts`, and docs in
  `docs/`. Terms belong in `CONTEXT.md`: add **Search** and **Search index**.
- Tests follow the existing harness (`npm test`, which runs real GROQ on the seeded content in memory):
  - the index query flattens pages, global blocks and posts correctly;
  - ranking and matching behave as above (partial words, a small typo, all words required, title beats body);
  - drafts never appear.
- The owner's dev servers on ports 5173 and 3333 stay untouched. Any manual testing happens on other ports.

## Calls made while writing this up (not discussed with the owner)

- **Posts are labelled "Post", filtered as `?type=post`.** The label comes from one constant, so when the blog becomes
  News & research it changes in one place. The filter value appears in shareable addresses, so settle it before
  launch.
- **Global block text ranks like body text.** A block placed on most pages, such as a call to action, would otherwise
  push every page up for its words.
- **Callouts and pull quotes count as text.** `pt::text()` drops custom objects inside rich text, so their text is
  collected explicitly ("nothing hidden").
- **`search` becomes a reserved root slug** (`RESERVED_ROOT_SLUGS`), so no page can take `/search`.
- **`npm run check:bundle` also checks that the search library stays out of visitors' JavaScript.**
- **When edge caching is added (TODO.md),** `q` and `type` go in its `Netlify-Vary` query list.

## Left to the builder

- **The search library.** It must handle prefix and fuzzy matching, field boosts, and AND across words, and run in
  Node in memory. MiniSearch is the obvious candidate; choose it or justify another.
- **How the text is flattened:** in GROQ (`pt::text()` and projections) or partly in JavaScript after one query. Keep
  it one query.
- **Exact numbers:** debounce delay, refresh interval, result counts, and snippet length.
- **The endpoint's address and response shape**, and whether it is a resource route.
- **The header button's placement and icon,** within the existing header.
- Whether the results page paginates, given today's content.
