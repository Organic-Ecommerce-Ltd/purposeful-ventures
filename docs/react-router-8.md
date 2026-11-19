# React Router 8

The site runs on React Router 8, so there are no future flags to manage and nothing to migrate. A few of its behaviours
are worth knowing when you add code:

- **Middleware.** Routes can export `middleware`. The root route's give every response its security headers
  ([app/lib/security.server.ts](../app/lib/security.server.ts)) and decide draft mode once per request
  ([app/lib/sanity/draftMode.server.ts](../app/lib/sanity/draftMode.server.ts)); loaders read what they set from
  `context`.
- **Use the `url` argument to check paths** in a loader, not `request.url`: data requests keep their `.data` suffix in
  `request.url`, and `url` is normalised.
- **Data requests follow the trailing slash.** `/a/` fetches its data from `/a/_.data` (and the root from `/_.data`).
  It only matters if you add CDN, cache or rewrite rules that match `.data` URLs.
- **Node.** React Router 8 needs Node 22.22 or newer (`engines` in `package.json`), and prints "Oops, Node vX
  detected" on anything older. The project runs on Node 24, the current LTS: `.nvmrc` for your machine and CI,
  `NODE_VERSION` in `netlify.toml` for the build and the server function. Change them together.

**A build message that is safe to ignore:** *"Some chunks are larger than 500 kB"*. That chunk is the visual-editing
overlay, which only editors in draft mode load.
