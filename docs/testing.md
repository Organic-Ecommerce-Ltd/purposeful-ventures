# Tests and checks

## Tests

`npm test` runs in a couple of seconds with no network, no Sanity project and no token. The tests run the site's **real
GROQ queries** (with `groq-js`) on the seeded content, held in memory:
[tests/support/memorySource.ts](../tests/support/memorySource.ts) is a second source of content next to Sanity's, behind
the seam in [app/lib/sanity/content.ts](../app/lib/sanity/content.ts). It behaves like Sanity where the site depends on
it (published vs draft perspectives, stega in draft mode).

| Test | What it protects |
| --- | --- |
| `pagePaths` | URL building and matching, in GROQ and in JavaScript, down to five levels; the parent picker; the page tree; a page's ancestors |
| `content` | published vs draft content, no stega for visitors even from a misbehaving source, every seeded page and link resolving |
| `draftMode` | who is in draft mode, tampered cookies, cache headers, the production cookie attributes |
| `redirects` | old addresses go where editors sent them (301 or 302), published redirects only, never to themselves |
| `redirectsOnPublish` | publishing a moved page or post finds every address that changes, the pages below included, and makes redirects before it publishes; leaves editors' redirects alone; old addresses still arrive after the page moves again |
| `redirectsImport` | reading a spreadsheet, every kind of bad row and why, what already exists, running it twice |
| `security` | the content security policy and its nonce, and the headers every response gets |
| `seo` | breadcrumb, website and organisation structured data |
| `richTextVocabulary` | the Studio, the renderer and the stylesheet all cover every choice; every seeded page renders without a warning |
| `layout` | image `sizes` match the page's real widths (the inline-image bug stays fixed) |
| `linkRule` | what counts as a link, and that redirects can't leave the site |
| `siteConfig` | values repeated in `netlify.toml` match; each setting is stated once; env file order; immutable caching only for hashed files |
| `liveMode` | visitors get plain content and no overlay; only draft-mode code and the server import Sanity's client, its loader or its visual-editing helpers |
| `root` | site settings aren't refetched on navigation, but are on a refresh or after a form |
| `pagination` | which page a URL asks for, one URL per page, and the slice each page queries |
| `sitemap` | the sitemap lists every page and post and the blog, in path order; leaves out a page or post hidden from search engines (and the blog when its page is hidden), but not the pages under it |
| `documentTypes` | every document type with a slug has a URL, a sitemap entry, internal links and a Presentation location |
| `globalBlocks` | a global block offers the page builder's blocks; a page shows the block it holds, in its place, published for visitors and draft for editors; clicks open the global block; notices for editors when there is nothing to show; the pages it is used on; its images in the sitemap; the placeholder one |
| `presentation` | where each document says it is shown: a page at its address (following its parents), a post, site settings; in the perspective Presentation shows; asking again when the connection drops |
| `setup` | `npm run setup` fills in `.env` without overwriting what is already there |
| `links` | every kind of link becomes the right address (sections, `mailto:`, `tel:`, downloads), new tabs are safe, unusable links keep their text, buttons sit side by side |
| `image` | mobile images, crops per screen size, preloads, the editor's Fit and Lazy load, `contain` |
| `responsiveMedia` | the responsive image's and video's fields, alt text required, share images' fields, MP4/M4V only, Vimeo file links only |
| `optionalMedia` | an untouched media field publishes where media is optional and not where a block needs it, by the Studio's own validation; the site draws an empty one as none |
| `responsiveVideo` | the mobile file for phones and the desktop one for larger screens, one file everywhere when there is one, the overlay image and the video's name, stega cleaned from links |
| `reports` | a report needs a PDF or a web address; its card goes to the right one; its old addresses redirect, and are refused when in use |
| `cleanDemo` | which demo documents `npm run demo:clean` would delete, and why the rest are kept |
| `breadcrumbs` | a page's trail, top first, and the component's markup |
| `migrations` | `responsive-media` moves media and images to the responsive types and reports what it drops, and changes nothing the second time |
| `codeStyle` | comments are at most two lines; production code has no test hooks and its comments don't mention tests |

To test a new query, add a document or two to a dataset and call `createContentLoader(memorySource(documents))`. The
type-level check in [tests/queryTypes.ts](../tests/queryTypes.ts) runs with `npm run typecheck`, over every query in
`queries.ts`: it fails, naming the query, if a result type goes stale, which would otherwise quietly turn into `any`.

## Checks

| When | What runs |
| --- | --- |
| Before you push | `npm run check` (typecheck and tests), and `npm run format` |
| Every pull request and push to `main` | [.github/workflows/check.yml](../.github/workflows/check.yml): check, formatting, generated files committed up to date, build, bundle check |
| Every Netlify deploy | check, build, bundle check ([netlify.toml](../netlify.toml)): a failure stops the deploy |
| After a deploy | `npm run check:stega -- https://your-site`: no stega anywhere a visitor can reach |
