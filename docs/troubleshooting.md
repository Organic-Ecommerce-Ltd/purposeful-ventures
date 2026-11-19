# Troubleshooting

- **"Invalid environment configuration"**: the message lists exactly which variables are missing or wrong.
- **`npm run setup` can't create the project or the token**: log in first (`npx sanity login`), and check your account
  can create projects in that organization (`-- --organization <id>`). Or do the steps by hand (see the
  [Quick start](../README.md#quick-start)).
- **Presentation shows a blank or refused frame**: check the site is reachable, and that the CORS origins include it
  with credentials. In production, check the browser console for a content security policy error naming
  `frame-ancestors`: the Studio's origin must be in `frameAncestors()` ([sanity/siteConfig.ts](../sanity/siteConfig.ts)).
- **Preview shows published content, not drafts**: `/api/draft-mode/enable` returned 401. Check the read token is a
  Viewer token for the same project and dataset.
- **Click-to-edit does nothing**: the page isn't in draft mode. Open it from Presentation, not directly.
- **Something you added doesn't load in production** (a script, a font, an embed), with a "Refused to load" error in
  the console: the content security policy blocks it. Add its origin in
  [app/lib/security.server.ts](../app/lib/security.server.ts) (see
  [Security headers](seo-performance-security.md#security-headers)).
- **A redirect does nothing**: it applies only once published, and only where no page lives at that address (the Studio
  warns about that). Addresses are matched exactly: no patterns, and no query strings.
- **Publishing a renamed page asks about redirects**: that is the Studio offering to redirect its old address (and its
  child pages') to it. Press **Cancel** to go back and change nothing. If the redirects can't be made (no permission, or
  no connection), it says so and lets you publish anyway; add them under **Redirects** later.
- **`npm run redirects:import` says nothing was imported**: it shows each problem row and why. Fix them, or add
  `--skip-invalid` to import the rest. A first run without `--apply` only reports.
- **`/studio` says "Studio dev server isn't running" in development**: start it with `npm run dev` (or
  `npm run dev:studio`). If port 3333 is taken, stop whatever is using it.
- **"Oops, Node vX detected. react-router requires a Node version greater than 22.22.0"**: switch Node (`nvm install`
  then `nvm use` reads `.nvmrc`; `nvm alias default 24` makes it stick).
