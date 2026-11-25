# To do

What's left to make this starter production-ready, roughly in the order worth doing it. Each item says why it
matters, where it lives, and what's already known about doing it, so it can be picked up cold.

The architecture is settled: see [README.md](README.md) ("How it fits together", "Where to change what"), the deep dives
in [docs/](docs), and the glossary in [CONTEXT.md](CONTEXT.md). Run `npm run check` after every item.

## Before the first deploy

- [ ] **Put the project under git.** It isn't a repository yet, and Netlify deploys from one. `.gitignore` already
  keeps out `.env`, `.env.*`, `node_modules`, build output and `.seed`. Commit `sanity.types.ts` and `schema.json`:
  they are generated, but the build and tests read them (and CI checks they are current).

- [ ] **Run the account steps for the real project.** `npx sanity login`, `npm run setup` (project, Viewer token, CORS
  for localhost, `.env`), `npm run schema:deploy`. Once the site is live: `npm run setup -- --site https://<site>` and
  `npx sanity deploy --external --url https://<site>/studio`. See the README's Quick start and
  [docs/studio-and-deploying.md](docs/studio-and-deploying.md). `npm run setup` has only been tried with `--dry-run`:
  if a step fails, do that step by hand (the README has them) and run it again; it keeps what `.env` already has.

- [ ] **Pin the Studio's version.** `sanity build` warns "No appId configured", so the Studio follows the latest
  auto-update channel. After the first deploy, add `deployment.appId` to [sanity.cli.ts](sanity.cli.ts) (from
  sanity.io/manage → Studios) to control when Studio updates land.

- [ ] **Check on the first deploy preview** what can only be checked on Netlify:
  - **The Studio comes from the CDN.** Refresh on a deep link such as `/studio/structure/page`: the Studio loads, and
    the function log shows no invocation for it (`excludedPaths` in [vite.config.ts](vite.config.ts) and the rewrites
    in [netlify.toml](netlify.toml)).
  - **The content security policy blocks nothing the site uses.** Open a page, a post with a video, and the same pages
    in Presentation (with the editing overlay), and check the browser console for "Refused to" errors
    ([app/lib/security.server.ts](app/lib/security.server.ts)). Check the response headers include
    `Content-Security-Policy` with a `nonce-`.
  - **Node 24** builds and runs the function (the deploy log shows the Node version).
  - **A redirect** published in the Studio sends its old address to the new one, with the right status.

## Caching visitors' pages at Netlify's edge (the biggest remaining win)

Today every page view runs the server function and makes one or two Sanity queries. Netlify's CDN can serve
published pages instead, but the cache key and invalidation must be exactly right: get them wrong and visitors
see stale pages, or worse, an editor's drafts.

- [ ] **Cache published HTML and `.data` responses.** In the draft-mode middleware
  ([app/lib/sanity/draftMode.server.ts](app/lib/sanity/draftMode.server.ts)), not `netlify.toml` (Netlify applies
  `[[headers]]` to static files only, never to a function's response). What the research found, to confirm against
  Netlify's current docs and on a deploy preview:
  - Visitors: `Netlify-CDN-Cache-Control: public, durable, s-maxage=<seconds>, stale-while-revalidate=<seconds>`,
    and `Cache-Control: public, max-age=0, must-revalidate` so browsers always ask again.
  - Only for `GET`, only without `Set-Cookie`, never for `/api/*`.
  - Replace `Vary: Cookie` with `Netlify-Vary: cookie=__sanity_draft_mode,query=_routes|page|q|type`. `Vary: Cookie` keys
    on the whole Cookie header, so analytics or consent cookies would give every visitor their own cache entry.
    Without a query list Netlify keys on the full query string, so every `utm_*`/`gclid` link would miss. `_routes`
    is the only parameter that changes a `.data` response; `page` is the blog's pagination
    ([app/lib/pagination.ts](app/lib/pagination.ts)) and the search results page's; `q` and `type` are site
    search's ([app/routes/search.tsx](app/routes/search.tsx)). `/api/search` already sends its own short
    `s-maxage`, and needs the same `Netlify-Vary`. Add any new query parameter a loader reads.
  - Send the same `Netlify-Vary` on draft and visitor responses (Netlify uses the first cached response's).
  - Draft mode: keep `Cache-Control: private, no-store` and also set `Netlify-CDN-Cache-Control: no-store`, because
    the most specific CDN header wins.
  - Redirects editors manage are responses too (301/302 from the page route), so they are cached with the rest and
    purged with it.
  - Update [tests/draftMode.test.ts](tests/draftMode.test.ts) ("cache headers on the response").

- [ ] **Decide what the content security policy does with cached pages.** Each page carries a nonce made for its
  request ([app/lib/security.server.ts](app/lib/security.server.ts)); a cached page hands the same nonce to every
  visitor, readable in the HTML. Options: accept it for a site with no user-generated HTML (the policy still limits
  script origins); or drop the nonce for cached responses and allow React Router's inline scripts by hash (they vary
  per page, so hashes must be computed while rendering). Research before choosing.

- [ ] **Purge when editors publish.** A Sanity webhook (on publish/unpublish/delete) calling a new route, say
  `/api/revalidate`, secured with a shared secret (add it to [sanity/env.ts](sanity/env.ts) /
  `app/lib/sanity/env.server.ts` and `.env.example`), which calls `purgeCache()` from `@netlify/functions`. Purge the
  whole site, not tags: one slug edit changes URLs and links on many pages (nav, footer, rich text links, child
  page paths, breadcrumbs, redirects). Purge after a short delay and retry on failure. Then the `s-maxage` can be long.

- [ ] **Verify on a deploy preview.** Request a page twice and check the cache-status header shows a hit; open the
  same page with the draft cookie (via Presentation) and check it is never a hit; publish an edit and check the
  page updates after the purge.

## Page builder and theming

The wireframes' 15 blocks, the content types and the neutral styling are built (25 November 2026; see
[docs/pages.md](docs/pages.md#the-blocks) and [docs/theming.md](docs/theming.md)). Still to do:

- [ ] **Theme it** once the design is agreed: colour tokens, type scale and typeface in [app/app.css](app/app.css)
  (see [docs/theming.md](docs/theming.md)).
- [ ] **Header, footer and the other globals** from the wireframes (breadcrumb, announcement banner, cookie banner,
  filter bar, load more, mobile menu). The header and footer are plain placeholders today.
- [ ] **Cookie consent for embeds.** The embed block stores a fallback link and a consent note but loads straight away;
  make it wait for consent once the cookie banner exists.
- [ ] **The case study, announcement and report templates** (T09, T10, T13): their pages are a plain template today
  ([app/routes/item.tsx](app/routes/item.tsx)).
- [ ] **Build the template pages** (T01 to T25) in the Studio from the blocks.

## Redirects

- [ ] **Make redirects when a page moves through a Release, not only through Publish.** Changing a page's or post's
  slug (or a page's parent) offers redirects from the old addresses, but only through the document's own Publish
  button ([sanity/actions/redirectsOnPublish.ts](sanity/actions/redirectsOnPublish.ts), wired in
  [sanity.config.ts](sanity.config.ts)). A Content Release goes live through the Releases tool or its schedule,
  which never calls that button, and the check is skipped on purpose for versions (`target.version`). So a slug
  change shipped in a Release leaves the old address returning a 404, with no prompt and no redirect. Imports and
  API edits have the same gap. This is documented in [docs/pages.md](docs/pages.md) ("Not covered").
  - Only matters if editors use Releases (a paid Sanity plan). Ask before building anything.
  - Options to research: a server-side hook on publish that sees the slug before and after the change (a Sanity
    webhook or Sanity Function filtered on slug or parent changes) and writes the same redirects. That would cover
    Releases, imports and the API in one place, reusing `movedPages`/`movedPost`/`planWrites` from
    [sanity/redirects.ts](sanity/redirects.ts). The cheaper option is a warning on a version whose slug differs
    from the published one, telling the editor to add the redirect by hand.
  - Extend [tests/redirectsOnPublish.test.ts](tests/redirectsOnPublish.test.ts) for whichever path is chosen.

## Decided against

Recorded so they aren't suggested again without a new reason.

- **Preloading the live-preview code for editors.** In draft mode `app/entry.client.tsx` downloads
  [app/lib/sanity/live.tsx](app/lib/sanity/live.tsx) before hydrating, one round trip after the page's own scripts. A
  `<link rel="modulepreload">` would save it, but the chunk's name is hashed at build time and only Vite's manifest
  knows it, so the server would need a build plugin or a manifest lookup to find it. For one round trip, for editors
  only, it isn't worth the wiring.
