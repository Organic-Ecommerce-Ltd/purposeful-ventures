# Draft mode and visual editing

How editors see their drafts live in Presentation, while visitors get plain published pages with none of the editing
machinery.

## Draft mode

[app/lib/sanity/draftMode.server.ts](../app/lib/sanity/draftMode.server.ts) owns draft mode. The Studio opens
`/api/draft-mode/enable` with a one-time secret. The route validates it (`@sanity/preview-url-secret`), sets a signed
cookie, and redirects into the page. A middleware on the root route reads the cookie **once per request** and every
loader asks it, and the same middleware sets the response's cache headers. While in draft mode, queries use the
`drafts` perspective with the read token and **stega** on, `useContent` streams edits from the Studio, and
`<VisualEditing />` adds the overlays. Without the cookie, pages are published content with no editing metadata. If
anything goes wrong reading the cookie, the answer is "not in draft mode".

## Live preview is for editors only

The code behind it (Sanity's client, its live loader, the overlay and the helper that writes click-to-edit attributes:
about 50 KB of JavaScript, gzipped) lives in [app/lib/sanity/live.tsx](../app/lib/sanity/live.tsx). On a draft-mode page
the root layout marks `<html data-draft-mode>`, and [app/entry.client.tsx](../app/entry.client.tsx) loads that module
before hydrating and provides it to `useContent` and `useDataAttribute`. Visitors never download it. Keep it that way:
build image URLs from the project id and dataset (as `app/lib/sanity/image.ts` does), never from a Sanity client, read
content through `useContent`, and write `data-sanity` attributes through `useDataAttribute` (or a block's
`dataSanity`). A test fails if anything else imports the client, the loader or `@sanity/visual-editing`, and
`npm run check:bundle` checks the built files.

Editors hydrate a moment later than visitors, because the browser fetches that module after the page's own scripts. A
`<link rel="modulepreload">` for it in draft mode would save that round trip, but its file name is hashed at build time
and only Vite's manifest knows it. For one round trip, for editors only, it isn't worth the extra build wiring.

## Keeping stega off the public site

Stega adds invisible characters to strings so text can be clicked to edit. It belongs in draft mode only, and in
visible text only. Several layers keep it that way:

1. **Published pages never ask for it.** Without the draft-mode cookie, queries run with `stega: false`.
2. **Published results are deep-cleaned anyway** by the content loader ([content.ts](../app/lib/sanity/content.ts)),
   so nothing can slip through even if the source produced it. A test makes the source put stega on every string and
   checks none reaches the page.
3. **Anything used in an attribute, `<head>` or logic goes through `stegaClean`**: hrefs (`SmartLink`), image
   placeholders and file names (`SanityImage`), block styles and marks (`RichText`), dates, slugs, `<title>` and meta
   tags (`buildMeta`). One exception, on purpose: **in draft mode an image's alt text keeps its stega**. Presentation
   finds images by it (Sanity's recommended way), so clicking an image opens it in the Studio. Visitors' alt text is
   clean, like the rest of their content.
4. **Draft-mode responses are never cached** (`Cache-Control: private, no-store`, plus `Vary: Cookie` on every
   response), set by the draft-mode middleware, so a CDN can't hand an editor's page to the public.
5. **In development, `<VisualEditing />` warns in the console** if stega lands in an unsafe place (an attribute,
   `<head>`).

**Check a site yourself:** `npm run check:stega` scans the running local site, and
`npm run check:stega -- https://your-site` scans a deployed one. It requests pages like a visitor (no draft-mode
cookie), follows same-site links, and fails if any stega appears anywhere in the HTML. It checks the whole stack end to
end, which the tests don't (they stop at the content module), so run it after deploys.

When adding code that renders a Sanity string anywhere except as visible text, wrap it in `stegaClean`
(`import {stegaClean} from '@sanity/client/stega'`).

## Visual editing in the page builder

`PageBuilder` wires every block for Presentation (it's all `data-sanity` attributes, written only in draft mode):

- the **container** carries the array's path (`pageBuilder`) and each **block** carries its own keyed path
  (`pageBuilder[_key=="..."]`). That pair is what lets editors **drag blocks to reorder** them, and insert new ones,
  right in the preview. Keyed paths stay correct as blocks move.
- a block puts the attribute for its own fields on the element that renders them: `dataSanity()` for the whole block
  (its root element), `dataSanity('content')` for a field. Text is also clickable through stega.
- a [global block](pages.md#global-blocks) is split: its root carries the page's path, so it drags like any block, but
  its fields point at the global block, so a click opens the global block (with the pages that use it), which is the
  only place it is edited.
- an **empty page** still has a clickable area, which is how an editor gets to "add the first block".

Outside the page builder, `useDataAttribute()` ([app/lib/sanity/draftMode.tsx](../app/lib/sanity/draftMode.tsx)) does the
same for any document: `dataAttribute({id: post._id, type: 'post', path: 'title'})`. It returns `undefined` for
visitors, so the attribute isn't rendered.

Reordering by drag goes through Sanity's live updates, so there's a short round trip. Instant (optimistic) reordering
exists only for Next.js in Sanity's tooling, not for React Router.
