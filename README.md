# Purposeful Ventures: React Router + Sanity + Tailwind + Netlify

The Purposeful Ventures site, as a neutral starter: the 15 page builder blocks from the Ecrubox wireframes v1, the
content types they list, and plain black-and-white styling on native Tailwind, ready to be themed (see
[Theming](docs/theming.md)). Content lives in Sanity, the site is server-rendered by React Router 8, and **Sanity
Presentation** gives editors a live, click-to-edit preview of the real site.

- React Router 8 (framework mode, SSR), TypeScript, Vite
- Tailwind CSS v4 + `@tailwindcss/typography`
- Sanity Studio at `/studio` on the same domain, **auto-updating from Sanity's CDN**
- Netlify deployment

What's left to do before and after launch, including caching pages at Netlify's edge, is in [TODO.md](TODO.md).

## Quick start

1. **Install.** Use Node 24 (`nvm install` then `nvm use` read it from `.nvmrc`; any Node from 22.22 works), then
   `npm install`.
2. **Log in to Sanity:** `npx sanity login`
3. **Set up the Sanity project:** `npm run setup`. It creates the project and its `production` dataset, a Viewer token
   for the server, and the CORS origin for `http://localhost:5173` (with credentials), and writes them into `.env`. It
   never prints the token, and keeps anything already in `.env`, so it is safe to run again. Already have a project?
   `npm run setup -- --project-id <id>`. In an organization: `--organization <org>`. To see what it would do first:
   `npm run setup -- --dry-run`.
4. **Deploy the schema and load the placeholder content:** `npm run schema:deploy`, then `npm run seed`.
5. **Run it:** `npm run dev`. The site is at <http://localhost:5173> and the Studio at <http://localhost:5173/studio>.
6. **Try Presentation.** In the Studio open the **Presentation** tool (see
   [Verify it works](docs/studio-and-deploying.md#verify-it-works)).
7. **Deploy to Netlify** (see [Deploying](docs/studio-and-deploying.md#deploying-to-netlify)).

**By hand instead of `npm run setup`:** at <https://www.sanity.io/manage> create a project with a dataset named
`production`; under **API → Tokens** add a token with the **Viewer** role; under **API → CORS origins** add
`http://localhost:5173` with **Allow credentials** ticked. Then `cp .env.example .env` and fill in `SANITY_PROJECT_ID`,
`SANITY_DATASET` and `SANITY_API_READ_TOKEN`.

### Make it yours

Starting a new site from this one? These are the places that carry its identity:

- **Name.** `SITE_NAME` in [sanity/siteConfig.ts](sanity/siteConfig.ts) (the Studio's title, and the site's until Site
  settings has one), and `name` in `package.json` (then run `npm install` so the lockfile follows). The site title
  visitors see is content: change it in the Studio under **Site settings**.
- **Brand.** Colour tokens and the type scale are the `@theme` block at the top of [app/app.css](app/app.css); the
  rest is native Tailwind. [Theming](docs/theming.md) lists every place a theme touches.
- **Content.** [scripts/seed.mjs](scripts/seed.mjs) is neutral placeholder content and the fixture the tests run on.
  **Never import it into a dataset with real content**: it replaces documents with the same ids.
  [scripts/seed-blocks.mjs](scripts/seed-blocks.mjs) (`npm run seed:blocks`) fills the home page with one of every
  block, and adds the demo case studies, organisations and people the feeds show.
- **Words.** This README, [docs/](docs), and [CONTEXT.md](CONTEXT.md), the glossary of the words the code uses.
- **Accounts.** A new Sanity project and its `.env` (`npm run setup`), and a new Netlify site.

## Environment

| Variable | Needed by | Notes |
| --- | --- | --- |
| `SANITY_PROJECT_ID` | everything | From Manage. |
| `SANITY_DATASET` | everything | Usually `production`. |
| `SANITY_API_VERSION` | the site | Optional. Defaults to `API_VERSION` in [sanity/siteConfig.ts](sanity/siteConfig.ts), which the Studio uses too. |
| `SANITY_API_READ_TOKEN` | server only | Viewer token. Never sent to the browser. |
| `SANITY_STUDIO_PREVIEW_URL` | Studio | Leave it unset: the Studio is served from the site's own origin (locally and in production) and defaults to that. Set it only when the Studio runs somewhere else, such as `npm run dev:studio` on its own port. **Never in production**: it is built into the Studio. |
| `SESSION_SECRET` | optional | Signs the draft-mode cookie. Defaults to a value derived from the read token. |

Variables are validated when the server starts (and when the Studio loads). A missing or malformed value stops with a
message listing everything that is wrong. `npm run build` needs the Sanity variables too, because it builds the Studio.

Every tool (the site, the Sanity CLI, the seed script) reads the same files through
[sanity/loadProjectEnv.ts](sanity/loadProjectEnv.ts): `.env`, then `.env.local` on top of it for your own overrides
(never committed). Real environment variables, such as Netlify's, win over both.

## Docs

| Read | For |
| --- | --- |
| [The Studio, deploying and checking it works](docs/studio-and-deploying.md) | How the Studio is served at `/studio`, deploying to Netlify, the CI workflow, a walk-through of Presentation |
| [Draft mode and visual editing](docs/draft-mode.md) | How editors see drafts live, why visitors never download that code, keeping stega off the public site |
| [Theming](docs/theming.md) | The native-Tailwind rule, and every place a theme touches |
| [Pages, URLs and the page builder](docs/pages.md) | The blocks, nested pages, redirects, global blocks, adding a block, adding a document type with its own URL |
| [The text and image components, links and buttons](docs/components.md) | `RichText`, `SanityImage`, `SmartLink`, `Buttons`, what editors can use in rich text, the header's menus |
| [Search](docs/search.md) | How site search works, keeping it fast and fresh, making a new content type searchable |
| [SEO, performance and security](docs/seo-performance-security.md) | Meta tags, structured data, the sitemap, caching, the content security policy |
| [Tests and checks](docs/testing.md) | What the tests protect, and what runs when |
| [React Router 8](docs/react-router-8.md) | Middleware, data requests, the Node version |
| [Troubleshooting](docs/troubleshooting.md) | Common errors and their fixes |
| [TODO.md](TODO.md) | What's left before and after launch |
| [CONTEXT.md](CONTEXT.md) | The glossary of the words the code uses |

## How it fits together

```
sanity/                     code shared by the Studio, the app, the CLI and the scripts (no dependencies, so it loads anywhere)
  siteConfig.ts             site-wide values: site name, Studio path and port, API version, singleton ids, frame ancestors
  loadProjectEnv.ts         reads .env and .env.local for every Node-side tool
  pagePaths.ts              the page path rule: how a page becomes a URL and a URL finds its page
  linkRule.ts               the one rule for what counts as a link (Studio validation and the site agree)
  slugify.ts                the one slug rule: page and post slugs, heading anchors, image filenames
  richTextOptions.ts        the rich text vocabulary: every choice an editor has, written once
  video.ts                  YouTube and Vimeo: recognising a link, the player's URL and origin
  env.ts                    public env + validation, shared by app, Studio and CLI
  schemaTypes/              page, post, redirect, siteSettings, globalBlock, blocks (textBlock), pageBuilder, richText, link, image, seo
  components/               PageSlugInput: shows a page's full URL under the slug
  presentation/resolve.ts   resolve.mainDocuments and resolve.locations (nested pages, posts, settings, the pages a global block is on)
  structure/                Site settings (singleton), Pages (live tree, flat A to Z list), Posts, Global blocks, Redirects
  redirects.ts              what a redirect can start from, how its document is made, which to write (Studio and import)
  actions/                  Publish, extended: offers redirects when a page or post moves
sanity.config.ts            Studio config + presentationTool (previewMode.enable -> /api/draft-mode/enable)
sanity.cli.ts               basePath /studio, dev port, auto-updates, TypeGen
app/
  routes.ts                 /, /blog, /blog/:slug, /api/draft-mode/*, sitemap and robots, then the /* page splat
  root.tsx                  security and draft-mode middleware; loads siteSettings (once, not on every navigation); header, footer
  entry.server.tsx          renders the page, with this request's CSP nonce
  entry.client.tsx          hydrates the page; for editors in draft mode, first loads the live-preview code (lib/sanity/live.tsx)
  routes/                   page (home + splat), blog index, post, draft-mode enable/disable, sitemap, robots
  components/               PageBuilder, blocks/ (renderer map), RichText, SanityImage, SmartLink, Buttons, Container, VideoEmbed, Breadcrumbs, header, footer
  lib/security.server.ts    security headers and the content security policy, for every response
  lib/redirects.server.ts   a path with no page: the editors' redirect for it, or a 404
  lib/seo.ts                meta tags and structured data
  lib/layout.ts             the page container's and text column's measurements, which image `sizes` derive from
  lib/pagination.ts         which page of a list a URL asks for (the blog index)
  lib/sanity/               content (loadContent / useContent), live (draft mode only), draftMode.server, client, queries, ...
scripts/                    setup.mjs (the Sanity account steps), seed.mjs (placeholder content), dev.mjs, check-stega.mjs, check-bundle.mjs
tests/                      run with `npm test`: real queries on the seeded content, in memory (see docs/testing.md)
docs/                       the deep dives (see Docs above)
migrations/                 content migrations, run with `npx sanity migrations run <name>` (a dry run; `--no-dry-run` writes)
.github/workflows/          the checks on every pull request
sanity.types.ts, schema.json   generated from the schema and queries: commit them
```

**How content reaches a page** ([app/lib/sanity/content.ts](app/lib/sanity/content.ts)). A route loads and a component reads,
and nothing else about Sanity leaks into either:

```tsx
export async function loader({context}: Route.LoaderArgs) {
  return {post: await loadContent(context, POST_QUERY, {slug})}   // typed from the query; no generics to repeat
}
export default function Post({loaderData}: Route.ComponentProps) {
  const post = useContent(loaderData.post)                         // live in draft mode
}
```

`loadContent` picks published content or drafts for the request, keeps stega out of anything a visitor sees, and returns
what `useContent` needs. Where the data comes from is a seam: the site uses Sanity, the tests use a dataset in memory.

Draft mode, live preview and stega are in [Draft mode and visual editing](docs/draft-mode.md).

**Where to change what**

| To change | Edit |
| --- | --- |
| The site name, Studio path or port, API version, singleton ids, who may frame the site | [sanity/siteConfig.ts](sanity/siteConfig.ts) |
| How deep pages can nest, how a page becomes a URL | [sanity/pagePaths.ts](sanity/pagePaths.ts) (see [Nested pages](docs/pages.md#nested-pages)) |
| What counts as a link, and the kinds editors can make (page, address, email, phone, file) | [sanity/linkRule.ts](sanity/linkRule.ts), then [link.ts](sanity/schemaTypes/objects/link.ts) (see [Links and buttons](docs/components.md#links-and-buttons)) |
| Which document types links can point to | `LINKABLE_TYPES` in [sanity/pagePaths.ts](sanity/pagePaths.ts) |
| How the site looks: colours, type, buttons, sections | See [Theming](docs/theming.md) |
| What editors can pick in rich text (a style, a mark, a component) | [sanity/richTextOptions.ts](sanity/richTextOptions.ts), then the renderer (see [The text and image components](docs/components.md)) |
| The page container's width or the text column's | [app/lib/layout.ts](app/lib/layout.ts) |
| How many posts each blog page shows | `POSTS_PER_PAGE` in [sanity/siteConfig.ts](sanity/siteConfig.ts) |
| Old addresses that should go somewhere new | Content: **Redirects** in the Studio. They are made for you when a page moves, and `npm run redirects:import` adds many (see [Redirects](docs/pages.md#redirects)) |
| What a page may load (a new script, font or embed) | [app/lib/security.server.ts](app/lib/security.server.ts) (see [Security headers](docs/seo-performance-security.md#security-headers)) |

## Scripts

| Script | Does |
| --- | --- |
| `npm run setup` | The Sanity account steps: project, dataset, Viewer token, CORS, `.env` (see the Quick start). |
| `npm run dev` | Site (5173) and Studio together. The Studio is at <http://localhost:5173/studio>. |
| `npm run dev:site` | Site only. |
| `npm run dev:studio` | Studio only, on its own port (`STUDIO_DEV_PORT`). |
| `npm run build` | Site + SSR function, then the Studio into `build/client/studio`. |
| `npm run typecheck` | React Router typegen + `tsc`. Also checks that query result types match their queries. |
| `npm test` | Run the tests (`npm run test:watch` re-runs them as you edit). |
| `npm run check` | Typecheck and tests: the one command to run before you push. |
| `npm run check:bundle` | After a build: the JavaScript each page sends a visitor, and a guard that live-preview code never does. |
| `npm run typegen` | Extract the schema and generate `sanity.types.ts`. `npm run dev` does this by itself as you edit; use this for a one-off. |
| `npm run format` | Format the code with Prettier (`npm run format:check` only reports). The style is in `.prettierrc.json`. |
| `npm run schema:deploy` | `sanity schema deploy`: tell Sanity about the content model. Run it after adding a document type. |
| `npm run check:stega` | Scan a site's public pages for stega. `-- https://your-site` for a deployed one. |
| `npm run seed` | Import placeholder content (`-- --dry` only writes `.seed/seed.ndjson`). Uses your CLI login, so no write token. Documents are published immediately. |
| `npm run seed:blocks` | Fill the home page with one of every block, plus `demo-` documents for the feeds (`-- --dry` only builds the files). Replaces the home page whole. |
| `npm run demo:clean` | List the `demo-` documents that nobody has changed and nothing uses, and which are kept and why. `-- --apply` deletes them, after saving a copy to `.seed/`. |
| `npm run redirects:import` | Add redirects from a spreadsheet: `-- redirects.csv` reports what it would do, `-- redirects.csv --apply` does it. See [Redirects](docs/pages.md#redirects). |
