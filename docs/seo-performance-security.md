# SEO, performance and security

## SEO

What the site does for search engines and social sharing, without anyone having to remember to:

- **Titles and descriptions** from the SEO fields. With no description set, a page uses a clean summary of its first
  paragraph.
- **Canonical URL and `og:url`** on every page, built from the request, so they are right on any domain or preview URL.
- **Open Graph and X cards** with a share image (the `seo.image` field, or a post's main image), pinned to JPEG at
  1200 × 630.
- **Structured data** ([app/lib/seo.ts](../app/lib/seo.ts)):
  - the homepage says what the site is and who is behind it: `WebSite` and `Organization`, with the logo, the
    social profiles from Site settings (`sameAs`). Both carry an `@id` (`https://your-site/#website`, `#organization`), and every post's `publisher`,
    `author` and `isPartOf` point back at them, so search engines read it all as one organisation;
  - every other page carries a `BreadcrumbList` (Home › Portfolio › Case Studies › Fictional Academy), from the
    page's parent chain;
  - posts carry `BlogPosting`, with the image in the three crops Google asks for (16:9, 4:3, 1:1), and a breadcrumb
    through the blog.
- **Images**: responsive `srcset`, AVIF/WebP, real dimensions (no layout shift), a preloaded LCP image, required alt
  text, and **descriptive filenames** in the URL (`/pupils-in-a-science-lab.jpg`).
- **`/sitemap.xml`**: every page and post (except [hidden ones](#hiding-a-page)) at its real (nested) URL, with last-modified dates and **the images on each
  page**. Always published content only, whatever cookies are sent.
- **`/robots.txt`**: allows the site, blocks `/studio` and `/api/`, and points at the sitemap.
- **Moved pages keep their ranking**: an old address can redirect (301) to the new one, managed in the Studio (see
  [Redirects](pages.md#redirects)).
- **Clean HTML**: no stega ever reaches the public site (see
  [Keeping stega off the public site](draft-mode.md#keeping-stega-off-the-public-site)).
- **Blog pages.** `/blog` lists the newest posts (`POSTS_PER_PAGE` in [sanity/siteConfig.ts](../sanity/siteConfig.ts)),
  and older ones follow at `/blog?page=2` and so on, through real links search engines can follow. Each page is
  canonical to itself; `?page=1` redirects to `/blog`.

### Hiding a page

Every page and post has **Hide from search engines and site search** in its SEO fields (`seo.noIndex`). Switched on,
the page:

- carries `<meta name="robots" content="noindex">`, so search engines drop it once they next fetch it;
- is left out of `/sitemap.xml` (`sitemapEntries` in [app/lib/sitemap.ts](../app/lib/sitemap.ts));
- is left out of site search (`SEARCH_QUERY`), within a minute or so of publishing.

It is for pages sent to someone as a link, such as a proposal landing page for one funder. It is not a lock: anyone
with the address can open the page, and a hidden post is still listed on the blog. Pages under a hidden page are not
hidden: each has its own switch. Hiding the blog page hides the list at `/blog`, not the posts.

Don't also list a hidden page in `robots.txt`: a crawler that is told not to fetch the page never sees the `noindex`,
and can go on listing its address.

After deploying, submit `https://your-site/sitemap.xml` in Google Search Console, and check a page or two with Google's
Rich Results Test.

## Performance and caching

- **JavaScript.** A visitor downloads about 130 KB of gzipped JavaScript per page, most of it React and React Router
  themselves. Everything for live preview, down to the helper that writes click-to-edit attributes, goes to editors
  only (see [Live preview is for editors only](draft-mode.md#live-preview-is-for-editors-only)).
  `npm run check:bundle` prints the numbers after a build.
- **Fonts.** None yet: the starter uses the system font stack, so there is nothing to download. When the brand's
  typeface is added, preload its main file from `links()` in [app/root.tsx](../app/root.tsx) (see
  [Theming](theming.md)).
- **Images.** See [`<SanityImage>`](components.md#sanityimage): right-sized `srcset`, AVIF/WebP, lazy loading, a
  preloaded hero image.
- **Browser caching.** Content-hashed files (`/assets/*` and the Studio's `/studio/vendor/*`) are cached for a year
  ([netlify.toml](../netlify.toml)): their names change whenever their content does. Never put files of your own in
  `public/assets`, which isn't hashed.
- **The Studio** is static files on Netlify's CDN: no server function runs for it (see
  [The Studio at `/studio`](studio-and-deploying.md#the-studio-at-studio)).
- **Navigation.** Moving between pages fetches only the new page's content; the site settings (header and footer) are
  loaded once ([app/root.tsx](../app/root.tsx), `shouldRevalidate`). The header's menus work before the JavaScript has
  loaded (see [The header's menus](components.md#the-headers-menus)).
- **Sanity.** Visitors' queries go through Sanity's CDN (a test pins it); editors' draft queries don't. Draft-mode
  responses are never cached anywhere (`private, no-store`). Queries fetch only the fields the site renders, and a
  visitor's page doesn't carry the query text (only live preview needs it).
- **Requests that can't be pages.** A path that isn't made of slugs (`/favicon.ico`, `/wp-login.php`) is a 404 without
  asking Sanity for a page, and the common icon requests are static files in `public/`. Redirects are looked up only on
  a 404, so they cost a page view nothing.
- **Routes.** The whole route table goes out with the page (`routeDiscovery: 'initial'` in
  [react-router.config.ts](../react-router.config.ts)), so following a link never has to ask the server for it first.
- **Videos.** A video is a poster until someone presses play: YouTube's player alone is about half a megabyte.
- **Editors.** In draft mode links don't prefetch on hover: draft responses are never cached, so a prefetch would only
  cost an extra request.
- **Not yet: caching pages at Netlify's edge.** Every page view runs the server function today. What it takes to cache
  published pages safely is in [TODO.md](../TODO.md).

## Security headers

Netlify's `[[headers]]` in `netlify.toml` only reach static files, never a server function's response, so
server-rendered pages get theirs from a middleware on the root route,
[app/lib/security.server.ts](../app/lib/security.server.ts):

- **Every response:** `X-Content-Type-Options: nosniff` and `Referrer-Policy: strict-origin-when-cross-origin`.
- **Every HTML page:** a `Content-Security-Policy` that lets a page load only what the site uses:

  | Directive | Allows |
  | --- | --- |
  | `script-src` | the site's own scripts, and inline scripts carrying this request's **nonce** (React Router's hydration data) |
  | `style-src` | the site's stylesheet, and inline styles (image aspect ratios and placeholders, the editors' overlay) |
  | `img-src` | the site, Sanity's image CDN, `data:` and `blob:` URLs |
  | `media-src` | the site, Sanity's CDN (video uploads), and Vimeo's file links (`player.vimeo.com`, which redirects to `*.vimeocdn.com`) |
  | `connect-src` | the site, and Sanity's APIs (only editors' live preview talks to them) |
  | `frame-src` | the video players (`PLAYER_ORIGINS` in [sanity/video.ts](../sanity/video.ts)) |
  | `frame-ancestors` | the site and the Studio (`frameAncestors()` in [sanity/siteConfig.ts](../sanity/siteConfig.ts)), so Presentation can embed it |

  plus `default-src 'self'`, `base-uri 'self'`, `form-action 'self'` and `object-src 'none'`.

The nonce is made fresh for each request in the middleware, passed to React Router's `<Scripts>` and
`<ScrollRestoration>` and to React's renderer, and returned by the root loader so the browser hydrates with the same
value ([app/lib/nonce.ts](../app/lib/nonce.ts)). In development the policy is `frame-ancestors` only, because Vite
injects inline scripts and a websocket of its own.

**Adding a third party** (analytics, a form, a map, another video host): add its origins to the directive it needs in
`security.server.ts`, then check the browser console on a deploy preview for anything the policy blocked. A tag manager
that injects inline scripts needs the nonce passed to it too.

**If you cache pages at the edge**, every visitor served a cached copy gets the nonce it was rendered with, and anyone
can read it from that page, which weakens the protection. See [TODO.md](../TODO.md).
