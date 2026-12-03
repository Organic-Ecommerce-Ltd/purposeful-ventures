# The Studio, deploying and checking it works

## The Studio at `/studio`

The Studio is served from `/studio` on your own domain, but it is **not bundled into the app**. `npm run build` runs
`sanity build` with `deployment.autoUpdates: true` ([sanity.cli.ts](../sanity.cli.ts)), so the built Studio loads the
`sanity` package from Sanity's CDN and keeps itself up to date within the current major version. There is no separate
Studio project or deploy, and nothing to upgrade by hand.

- **Production:** the files land in `build/client/studio` and Netlify serves them straight from its CDN. The server
  function is told to leave the Studio's paths alone (`excludedPaths` in [vite.config.ts](../vite.config.ts)), so a deep
  link such as `/studio/presentation/home` is rewritten to the Studio's HTML shell by [netlify.toml](../netlify.toml)
  without running any server code.
- **Development:** `npm run dev` starts the site and the Studio together ([scripts/dev.mjs](../scripts/dev.mjs)). The
  Studio runs as its own `sanity dev` server (its port is `STUDIO_DEV_PORT` in
  [sanity/siteConfig.ts](../sanity/siteConfig.ts), read by `sanity.cli.ts`), and Vite proxies `/studio` to it
  ([vite.config.ts](../vite.config.ts)), so you only ever use <http://localhost:5173/studio>: same origin as the site,
  same auto-updating Studio as production. `npm run dev:site` and `npm run dev:studio` start either one alone.
- **Generated files stay current.** While the Studio's dev server runs, it re-extracts `schema.json` when a schema file
  changes and regenerates `sanity.types.ts` when the schema or a query changes ([sanity.cli.ts](../sanity.cli.ts),
  `schemaExtraction` and `typegen`). `npm run typegen` still works for a one-off, and CI fails if the committed files
  are out of date.
- **Pinning a version:** once deployed, add `deployment.appId` to `sanity.cli.ts` (see the Sanity docs on
  auto-updates) to control when updates are picked up.
- **Prefer a pinned, bundled Studio?** Embed `<Studio />` in a React Router route instead. You then upgrade `sanity`
  yourself, and it no longer auto-updates.
- **Custom Studio components** ([sanity/components/](../sanity/components/)) use plain elements and the Studio's theme
  variables, not `@sanity/ui`: they are bundled into the Studio, which loads its own copy of the UI library from
  Sanity's CDN.

## Deploying to Netlify

1. Push the repo and **Add new site → Import from Git**. Build settings come from [netlify.toml](../netlify.toml)
   (publish `build/client`, Node 24, which is also the Node the server function runs on). Every deploy runs
   `npm run check` (typecheck and tests) first, so a broken commit never goes live, then `npm run build`, then
   `npm run check:bundle`, which fails the deploy if Sanity's client would reach visitors' JavaScript.
2. Under **Site configuration → Environment variables** add `SANITY_PROJECT_ID`, `SANITY_DATASET`, `SANITY_API_VERSION`
   and `SANITY_API_READ_TOKEN` (mark the token as a secret). Leave `SANITY_STUDIO_PREVIEW_URL` unset.
3. Deploy, then let the Netlify URL read drafts: `npm run setup -- --site https://<your-site>.netlify.app` adds it to
   Sanity's **CORS origins** with credentials (or add it by hand at sanity.io/manage → API → CORS origins).
4. Register the Studio with Sanity (once, and again if the URL changes). It also deploys the schema:

   ```sh
   npx sanity deploy --external --url https://<your-site>.netlify.app/studio
   ```

5. Open `https://<your-site>.netlify.app/studio`.

Presentation embeds the site in an iframe, so the site must allow it: the `frame-ancestors` directive of the content
security policy, from `frameAncestors()` in [sanity/siteConfig.ts](../sanity/siteConfig.ts). Server-rendered pages get it
from [app/lib/security.server.ts](../app/lib/security.server.ts) (see
[Security headers](seo-performance-security.md#security-headers)), and static files from `netlify.toml`, which can't
import code: a test fails if the two disagree. The draft-mode cookie is `SameSite=None; Secure; Partitioned` in
production ([app/lib/sanity/draftMode.server.ts](../app/lib/sanity/draftMode.server.ts)), so it also works if the Studio
is ever served from another origin such as `<name>.sanity.studio`.

## Checks on every pull request

[.github/workflows/check.yml](../.github/workflows/check.yml) runs on every pull request and every push to `main`: the
same checks as a Netlify deploy (`npm run check`, `npm run build`, `npm run check:bundle`), plus `npm run format:check`,
and one Netlify can't do because it has no git: it regenerates `schema.json` and `sanity.types.ts` and fails if they
differ from what was committed. It uses placeholder Sanity values, so it needs no secrets.

## Verify it works

1. Open `/studio` (locally <http://localhost:5173/studio>) and sign in.
2. Open **Presentation**. The site loads in the preview.
3. **Click a text block.** It should jump to the matching *Content* field of that page.
4. **Header and footer.** Click a nav item, the Enquire button, or the footer. Site settings opens at the right field.
   Edit a label: it changes in the preview as you type, with no refresh.
5. **Live text.** Edit a heading or paragraph. It updates in the preview as you type.
6. Pick a nested page (**Portfolio → Case Studies → Fictional Academy**) and a post. They open at
   `/portfolio/case-studies/fictional-academy` and `/blog/<slug>`. A document's *Used on…* banner links to Presentation.
7. **Nesting.** Create a page (**Pages → Page tree → New page**), give it a slug and choose its **Parent page**: the
   Studio shows its full URL, it appears under that parent in **Page tree** straight away, and on the site. Change the
   **Parent page** and the URL, the tree and the preview all move with it.
8. **Redirects.** Under **Redirects**, add one from `/old-address` to any page and publish it. Visiting `/old-address`
   now lands on that page.
