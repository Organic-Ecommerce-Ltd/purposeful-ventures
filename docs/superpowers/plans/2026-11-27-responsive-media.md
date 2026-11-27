# Responsive Media Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the three-kind `media` and `imageWithAlt` with one `responsiveImage` and one `responsiveVideo`, used for every image and media slot, and move existing content across with a migration.

**Architecture:** `media` stays the one field blocks use, now `kind: image | video` over `image: responsiveImage` and `video: responsiveVideo`. Queries project a `responsiveImage` into the shape `<SanityImage>` already reads (`asset`, `alt`, `hotspot`, `crop`, `caption`, `mobile`) plus `fitImage` and `lazyLoad`, so most of the site's image code is untouched; `<SanityImage>` applies the editor's Fit and Lazy load itself. Video is a muted loop in a plain `<video>` with a `<source>` per screen, the overlay image layered over it.

**Tech Stack:** Sanity Studio 6.25 (schema, `sanity/migrate`), React Router 8, React 19, Tailwind 4, Vitest 5, groq-js in-memory tests.

**Spec:** `docs/superpowers/specs/2026-11-27-responsive-media-design.md`

## Global Constraints

- Work in a git worktree on a new branch `responsive-media` (from `main`), in the scratchpad. **Never start, stop or touch the user's `npm run dev` (ports 5173/3333)**; if a browser check is needed, run a second dev server from the worktree on other ports.
- Never run `npm run seed` or `npm run seed:blocks` against production. Never run the migration with `--no-dry-run`, merge to `main` or push without the owner's explicit go-ahead (Task 7).
- Field names exactly as the owner's schemas: `desktopImage` (with `alt`), `mobileImage`, `caption`, `fitImage` (default `true`), `lazyLoad` (default `true`); `desktopVimeo`, `desktopVideo`, `mobileVimeo`, `mobileVideo`, `overlayImage`. Type names `responsiveImage`, `responsiveVideo`. Titles: "Desktop Image", "Mobile Image" (description "Add a separate mobile image if needed"), "Fit Image", "Lazy Load Image", "Desktop Vimeo", "Desktop Video File", "Mobile Vimeo", "Mobile Video File", "Overlay Image"; `responsiveVideo` title "Desktop & Mobile Videos", icon `PlayIcon`.
- Video files: MP4 or M4V only, message "Video must be an MP4 or M4V file." (via `getExtension` from `@sanity/asset-utils`, added as a direct dependency at `^2.3.0`).
- `media-src` adds `https://player.vimeo.com` and `https://*.vimeocdn.com` to `https://cdn.sanity.io`. `frame-src` and the Embed block are unchanged.
- The mobile image and mobile video switch at `MOBILE_IMAGE_UNTIL` (`md`, 768px), the same point images switch today.
- Shapes fixed in code stay (`aspectRatio` props on `<Media>`/`<SanityImage>` in blocks and routes). Only editor-chosen shape goes.
- Comments and docs in the project's voice: plain sentences, what and why, British spelling.
- Each task ends with `npm run typecheck && npm test` green and a commit ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. After any schema change run `npm run typegen` and commit `schema.json` and `sanity.types.ts` with it.

## Review Focus

1. **A media slot whose kind is chosen but empty** (Image with no desktop image yet; Video with no source): the page renders without it, no crash, no empty `<figure>`. Test in Task 4 and Task 5.
2. **Content not yet migrated** (a `media` still `kind: 'loop'` or `'embed'`, an `imageWithAlt` value): renders nothing rather than throwing, so deploying before the migration can't take a page down. Test in Task 4.
3. **Stega in draft mode on video links:** `desktopVimeo` is a string, so Presentation stega-encodes it; the `src` must be cleaned or the video won't load for editors. Test in Task 5.
4. **Reduced motion:** the video never starts, the overlay image stays, and the Play control still works. Test in Task 5.
5. **Only one video file downloads:** a phone gets the mobile source only, a desktop the desktop one only; with one source, it plays everywhere. Test (markup) in Task 5.

---

### Task 1: The two new types

**Files:**
- Create: `sanity/schemaTypes/objects/responsiveImage.ts`, `sanity/schemaTypes/objects/responsiveVideo.ts`, `tests/responsiveMedia.test.ts`
- Modify: `sanity/schemaTypes/index.ts` (register both), `package.json`/`package-lock.json` (`@sanity/asset-utils`), `schema.json`, `sanity.types.ts`

**Interfaces:**
- Produces: schema types `responsiveImage` and `responsiveVideo`; `export function validateVimeoFileLink(value: string | undefined): true | string` and `export function validateVideoFile(value: {asset?: {_ref?: string}} | undefined): true | string` in `responsiveVideo.ts`.

- [ ] **Step 1: Set up the worktree.** `git worktree add <scratchpad>/responsive-media -b responsive-media main`, copy `.env` across, `npm ci`, then `npm run typecheck && npm test` (expect 581 passing) and `npm install @sanity/asset-utils@^2.3.0`.
- [ ] **Step 2: Write the failing tests** in `tests/responsiveMedia.test.ts`:

```ts
describe('a responsive image', () => {
  it('has the owner’s fields, with Fit and Lazy load on by default', () => {
    expect(fieldNames(responsiveImage)).toEqual(['desktopImage', 'mobileImage', 'caption', 'fitImage', 'lazyLoad'])
    expect(field(responsiveImage, 'fitImage').initialValue).toBe(true)
    expect(field(responsiveImage, 'lazyLoad').initialValue).toBe(true)
  })
  it('needs alt text once a desktop image is chosen', async () => {
    expect(await altRule({asset: {_ref: 'image-a-10x10-png'}})).toMatch(/Alternative text is required/)
    expect(await altRule(undefined)).toBe(true)
  })
  it('shows a share image only what a share image uses', () => {
    for (const name of ['mobileImage', 'caption', 'fitImage', 'lazyLoad'])
      expect(hiddenAt(responsiveImage, name, ['seo', 'image'])).toBe(true)
    expect(hiddenAt(responsiveImage, 'mobileImage', ['pageBuilder', {_key: 'k'}, 'media', 'image'])).toBe(false)
  })
})

describe('a responsive video', () => {
  it('has the owner’s fields', () => {
    expect(fieldNames(responsiveVideo)).toEqual(['desktopVimeo', 'desktopVideo', 'mobileVimeo', 'mobileVideo', 'overlayImage'])
  })
  it('takes MP4 and M4V files only', () => {
    expect(validateVideoFile({asset: {_ref: 'file-abc-mp4'}})).toBe(true)
    expect(validateVideoFile({asset: {_ref: 'file-abc-m4v'}})).toBe(true)
    expect(validateVideoFile({asset: {_ref: 'file-abc-mov'}})).toBe('Video must be an MP4 or M4V file.')
    expect(validateVideoFile(undefined)).toBe(true)
  })
  it('takes Vimeo’s file links, not its page links', () => {
    expect(validateVimeoFileLink('https://player.vimeo.com/progressive_redirect/playback/1063136860/rendition/720p/file.mp4?loc=external&signature=x')).toBe(true)
    expect(validateVimeoFileLink('https://player.vimeo.com/external/123.hd.mp4?s=abc')).toBe(true)
    expect(validateVimeoFileLink('https://vimeo.com/1063136860')).toMatch(/file link/)
    expect(validateVimeoFileLink(undefined)).toBe(true)
  })
})
```

(`fieldNames`, `field`, `hiddenAt` and `altRule` are small helpers in the test file that read the type definitions; `altRule` runs the `alt` field's custom rule with `{parent: value}` as `imageWithAlt`'s does.)

- [ ] **Step 3: Run** `npx vitest run tests/responsiveMedia.test.ts`. Expected: FAIL, modules not found.
- [ ] **Step 4: Implement both types.** `responsiveImage`: the owner's fields and titles (Global Constraints), `desktopImage` with `options: {hotspot: true, collapsible: false}` and an `alt` field carrying `imageWithAlt`'s validation and description; `mobileImage` with `options: {hotspot: true}` and the description "Add a separate mobile image if needed. Shown on phones (under 768px wide); the alternative text describes both."; `fitImage` description "On: fills the shape the layout gives it, cropped around the focal point. Off: the whole image, inside that shape. Only matters where the layout fixes a shape, such as cards."; `lazyLoad` description "Turn off for an image near the top of the page, so it loads straight away."; the four fields hidden when `path[0] === 'seo'`; preview with the desktop image and its alt. `responsiveVideo`: the owner's fields with `validateVideoFile` on both files (`options: {accept: 'video/mp4,.m4v'}`), `validateVimeoFileLink` on both links (accept https `player.vimeo.com` with `/progressive_redirect/` or `/external/` in the path; otherwise "Use Vimeo’s file link (in the video’s settings, under Video file links), not the page address."), `overlayImage: responsiveImage` with description "Shown until the video plays, and instead of it for anyone who prefers less motion. Its alternative text names the video."; an object-level warning (not error, and `true` for an undefined value) when both a link and a file are set for one screen: "Both a link and a file: the file plays." Requiring a desktop source belongs to `media` (Task 4), because Sanity still validates hidden fields. Register both in `sanity/schemaTypes/index.ts`.
- [ ] **Step 5: Run** the new test file, then `npm run typegen && npm run typecheck && npm test`. Expected: all pass.
- [ ] **Step 6: Commit** "Media: responsiveImage and responsiveVideo types".

### Task 2: The migration

**Files:**
- Create: `migrations/responsive-media/transform.ts`, `migrations/responsive-media/index.ts`
- Test: `tests/migrations.test.ts` (new `describe`)

**Interfaces:**
- Produces: `export function migrateDocument(doc: Record<string, unknown>): {doc: Record<string, unknown>; notes: string[]}` and `export function toResponsiveImage(image: JsonObject, extra?: {caption?: string; fit?: string}): JsonObject | undefined`.

- [ ] **Step 1: Write the failing tests** (in `tests/migrations.test.ts`, `describe('the responsive-media migration')`), with `asset = {_type: 'reference', _ref: 'image-a-800x600-jpg'}`:

```ts
it('moves an image, its phone version, caption and fit into a responsive image', () => {
  const {doc} = migrateDocument({_id: 'p', _type: 'caseStudy', media: {
    _type: 'media', kind: 'image', caption: 'Cap', display: {aspectRatio: '1:1', fit: 'contain'},
    image: {_type: 'imageWithAlt', asset, alt: 'Alt', hotspot: H, crop: C, mobile: {_type: 'image', asset: asset2, hotspot: H2}},
  }})
  expect(doc.media).toEqual({_type: 'media', kind: 'image', image: {
    _type: 'responsiveImage',
    desktopImage: {_type: 'image', asset, alt: 'Alt', hotspot: H, crop: C},
    mobileImage: {_type: 'image', asset: asset2, hotspot: H2},
    caption: 'Cap', fitImage: false, lazyLoad: true,
  }})
})
it('turns a looping video into a video with its image as the overlay, and reports the caption it drops', ...)
  // media {kind:'loop', video:{_type:'file', asset: fileRef}, image:{imageWithAlt}, caption:'C', title:'T'}
  // -> {_type:'media', kind:'video', video:{_type:'responsiveVideo', desktopVideo:{_type:'file', asset: fileRef}, overlayImage:{...responsive image}}}
  // notes contain 'caption' and 'title'
it('keeps a YouTube or Vimeo video in rich text as an embed', ...)
  // content: [{_type:'media', _key:'v', kind:'embed', url:'https://youtu.be/x', title:'T', caption:'C'}]
  // -> [{_type:'embedSource', _key:'v', provider:'video', url:'https://youtu.be/x', title:'T'}]; with no title, title 'Video'
it('removes a YouTube or Vimeo video from a block’s media field, never showing the image left behind, and reports it', ...)
  // pageBuilder[0].media {kind:'embed', url, image:{imageWithAlt}} -> media key absent; notes mention the block's _key
it('moves post images, photos, logos and share images', ...)
  // post.mainImage, person.photo, organisation.logo, seo.image: imageWithAlt -> responsiveImage (fitImage true, lazyLoad true)
it('changes nothing the second time', ...)
  // migrateDocument(migrateDocument(x).doc).doc deep-equals migrateDocument(x).doc, notes empty
```

- [ ] **Step 2: Run** `npx vitest run tests/migrations.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement `transform.ts`** as a pure recursive walk over the document (pattern of `migrations/wireframe-vocabulary/transform.ts`): an object `_type: 'media'` goes through the media rules; any other object `_type: 'imageWithAlt'` becomes `toResponsiveImage(it)`; an embed `media` inside an array becomes an `embedSource`, outside one it is dropped. Don't descend into what a rule has just built. Omit keys whose value is undefined. Notes name the document, the path and what was dropped.
- [ ] **Step 4: Implement `index.ts`** like `wireframe-vocabulary/index.ts`: title "Responsive media: one image type and one video type", `documentTypes: ['page', 'post', 'globalBlock', 'caseStudy', 'announcement', 'person', 'organisation']`, `console.log` each note, `set` each changed top-level key. Drafts must be migrated too: check the dry run (Task 7) lists `drafts.` ids where drafts exist, and widen the filter if it doesn't. Header comment gives the dry-run and `--no-dry-run` commands.
- [ ] **Step 5: Run** the tests, then `npm run typecheck && npm test`. Expected: all pass.
- [ ] **Step 6: Commit** "Migration: responsive-media, from media kinds and imageWithAlt".

### Task 3: `<SanityImage>` applies the editor's Fit and Lazy load

**Files:**
- Modify: `app/lib/sanity/image.ts` (`SanityImageData`), `app/components/SanityImage.tsx`
- Test: `tests/image.test.ts`

**Interfaces:**
- Produces: `SanityImageData` gains `fitImage?: boolean | null` and `lazyLoad?: boolean | null`. `<SanityImage>`'s `fit` prop, when not passed, is `image.fitImage === false ? 'contain' : 'cover'`; a passed `fit` wins. It loads eagerly (`loading="eager"`, no preload, no `fetchPriority`) when `image.lazyLoad === false`; `priority` still means eager, high priority and preloaded.

- [ ] **Step 1: Write the failing tests** in `tests/image.test.ts`:

```ts
it('fits the whole image inside its shape when the editor turns Fit off', () => {
  const out = renderToStaticMarkup(createElement(SanityImage, {image: {...wide, fitImage: false}, layout: 'half', aspectRatio: 1}))
  expect(out).toContain('object-contain')
})
it('lets a block’s own fit win over the editor’s', () => {
  const out = renderToStaticMarkup(createElement(SanityImage, {image: {...wide, fitImage: false}, layout: 'half', aspectRatio: 1, fit: 'cover'}))
  expect(out).not.toContain('object-contain')
})
it('loads straight away when the editor turns Lazy load off, and lazily otherwise', () => {
  expect(renderToStaticMarkup(createElement(SanityImage, {image: {...wide, lazyLoad: false}, layout: 'half'}))).toContain('loading="eager"')
  expect(renderToStaticMarkup(createElement(SanityImage, {image: wide, layout: 'half'}))).toContain('loading="lazy"')
})
```

(Check the class or attribute `contain` produces today in the existing contain test, around line 186, and assert that one.)

- [ ] **Step 2: Run** `npx vitest run tests/image.test.ts`. Expected: the three new tests FAIL.
- [ ] **Step 3: Implement** in `SanityImage.tsx` and the `SanityImageData` type. Update the `fit` prop's doc comment (the editor's choice now arrives on the image, not through `imageDisplayProps`).
- [ ] **Step 4: Run** `npm run typecheck && npm test`. Expected: all pass.
- [ ] **Step 5: Commit** "Images: SanityImage applies the editor's Fit and Lazy load".

### Task 4: The switch: schema, queries, images and content

Everything that reads or writes the old shapes moves at once, so the suite stays green. Video renders nothing until Task 5.

**Files:**
- Modify: `sanity/schemaTypes/objects/media.ts`, `sanity/richTextOptions.ts` (`MEDIA_KINDS` to Image / Video; delete `IMAGE_RATIOS`, `ImageRatio`; keep `IMAGE_FITS`/`ImageFit` only if code still imports them, otherwise move `ImageFit = 'cover' | 'contain'` into `app/lib/sanity/image.ts`), `sanity/schemaTypes/index.ts`, `sanity/schemaTypes/objects/seo.ts`, `sanity/schemaTypes/documents/{post,person,organisation,announcement,caseStudy}.ts`, `sanity/schemaTypes/objects/cards.ts` (previews), `app/lib/sanity/fragments.ts`, `app/lib/sanity/queries.ts` (`mainImage.asset->url`, `seo.image.asset->url`, `mainImage.caption` to the `desktopImage` paths), `app/lib/sanity/image.ts` (delete `ImageDisplayValue`, `imageDisplayProps`, `ratioOf` if unused), `app/lib/richtext.ts` (`MediaValue`, `cleanMedia`), `app/components/Media.tsx`, `scripts/seed.mjs`, `scripts/seed-blocks.mjs`, test fixtures that build old shapes (`tests/{blocks,image,layout,globalBlocks,richTextVocabulary,searchRecords}.test.*`), `schema.json`, `sanity.types.ts`
- Delete: `sanity/schemaTypes/objects/imageDisplay.ts`, `sanity/schemaTypes/objects/imageWithAlt.ts`

**Interfaces:**
- Consumes: Task 1's types, Task 3's `SanityImageData`.
- Produces: `responsiveImageFragment` (replaces `imageFragment`; returns `asset{_id, metadata{lqip, dimensions}}`, `alt`, `hotspot`, `crop` from `desktopImage`, plus `caption`, `"mobile": mobileImage{asset->{…}, hotspot, crop}`, `fitImage`, `lazyLoad`); `shareImageFragment` reads `desktopImage`; `mediaFragment` = `kind, image{ ${responsiveImageFragment} }, video{ ${responsiveVideoFragment} }` with `responsiveVideoFragment` = `"desktop": coalesce(desktopVideo.asset->url, desktopVimeo), "mobile": coalesce(mobileVideo.asset->url, mobileVimeo), overlayImage{ ${responsiveImageFragment} }`. `MediaValue` = `{kind?: string | null; image?: SanityImageData | null; video?: VideoValue | null}` with `VideoValue = {desktop?: string | null; mobile?: string | null; overlayImage?: SanityImageData | null}` exported from `app/lib/richtext.ts`. `<Media>` keeps its props minus nothing (`aspectRatio`, `fit`, `fill`, `priority`, `caption`, `layout`, `maxWidth`, `className`).

- [ ] **Step 1: Write the failing tests:**
  - `tests/documentTypes.test.ts`: no schema type is named `imageWithAlt` or `imageDisplay`; `media`'s `kind` options are exactly `['image', 'video']`; `post.mainImage`, `person.photo`, `organisation.logo` and `seo.image` are `responsiveImage`.
  - `tests/blocks.test.tsx`: a text-and-media block whose media is `{kind: 'image', image: {desktopImage-shaped fixture as the fragment returns it}}` renders its `<img>` with the alt; a media `{kind: 'image', image: {asset: null}}` renders no `<figure>` and no `<img>`; a media `{kind: 'loop', video: {url: 'x.mp4'}}` (Review Focus 2) renders nothing and doesn't throw.
- [ ] **Step 2: Run** those two files. Expected: FAIL.
- [ ] **Step 3: Rewrite `media.ts`**: `kind` radio (Image / Video, initial `image`), `image: responsiveImage` hidden unless image, `video: responsiveVideo` hidden unless video; validation "Choose an image." when kind image and no `image.desktopImage.asset`, and "Add a desktop video: a Vimeo file link or a file." when kind video and neither `video.desktopVimeo` nor `video.desktopVideo.asset`; preview from `image.desktopImage` (or `video.overlayImage.desktopImage`), title the alt text. Header comment: the one image and video component, rendered by `<Media>`.
- [ ] **Step 4: Swap the other fields** to `responsiveImage`, delete `imageWithAlt.ts` and `imageDisplay.ts`, update previews (`media.image.desktopImage`, `mainImage.desktopImage`, `photo.desktopImage`, `logo.desktopImage`), and run `npm run typegen`.
- [ ] **Step 5: Queries and site code**: the fragments above (every `imageFragment` user becomes `responsiveImageFragment`; `coalesce(mainImage, logo){…}` keeps working); `queries.ts` paths; `richtext.ts` types and `cleanMedia` (clean `kind` and the two video URLs; nothing else); `<Media>` renders `<SanityImage image={media.image} …>` for kind image (no `display`, `fit` prop passed through only when the block gives one), and returns `null` for anything else for now. Remove `LoopingVideo`, `ratioNumber`, the `VideoEmbed` import and `imageDisplayProps` from `Media.tsx`.
- [ ] **Step 6: Seed scripts and fixtures**: `seed-blocks.mjs`'s `image()` returns a `responsiveImage` whose `desktopImage` carries the `_sanityAsset`; `media()` wraps it; logos and photos use it. `seed.mjs` likewise for any image it writes. Update test fixtures to the new shapes (fragment-shaped data for component tests, stored shapes for in-memory GROQ tests).
- [ ] **Step 7: Run** `npm run typecheck && npm test`, then `git grep -n -E "imageWithAlt|imageDisplay|IMAGE_RATIOS|aspectRatio: '|mobileAspectRatio|kind: '(loop|embed)'" -- app sanity scripts tests` (only the migration, its tests and Review Focus 2's test may match). Expected: all pass, no other matches.
- [ ] **Step 8: Commit** "Media: every image is a responsiveImage; no shapes for editors".

### Task 5: Responsive video on the site

**Files:**
- Create: `app/components/ResponsiveVideo.tsx`
- Modify: `app/components/Media.tsx` (kind video), `app/lib/security.server.ts` (`media-src`)
- Test: `tests/responsiveVideo.test.tsx`, `tests/security.test.ts`

**Interfaces:**
- Consumes: `VideoValue` (Task 4), `<SanityImage>`, `MOBILE_IMAGE_UNTIL` and `BREAKPOINTS` from `~/lib/layout`/`~/lib/sanity/image`.
- Produces: `export function ResponsiveVideo(props: {video: VideoValue | null | undefined; aspectRatio?: AspectRatio; fill?: boolean; className?: string}): JSX.Element | null`.

- [ ] **Step 1: Write the failing tests** in `tests/responsiveVideo.test.tsx` (server-rendered markup) and `tests/security.test.ts`:

```ts
it('gives phones the mobile file and larger screens the desktop one', () => {
  const out = render({desktop: 'https://cdn.sanity.io/files/p/d/wide.mp4', mobile: 'https://cdn.sanity.io/files/p/d/tall.mp4'})
  expect(out).toMatch(/<source media="\(max-width: 767px\)" src="https:\/\/cdn.sanity.io\/files\/p\/d\/tall.mp4"/)
  expect(out).toMatch(/<source src="https:\/\/cdn.sanity.io\/files\/p\/d\/wide.mp4"/)
})
it('plays the one file it has everywhere', ...)        // only desktop: one <source>, no media attribute; only mobile: same
it('is a muted loop with a pause control, named by its overlay image', ...)  // muted, loop, playsinline; button text 'Play' (before hydration) with sr-only the overlay alt; aria-label = overlay alt, else 'Video'
it('shows the overlay image until it plays', ...)       // overlay <img> present with the overlay's alt
it('cleans stega from a Vimeo link', ...)               // desktop = stegaCombine('https://player.vimeo.com/progressive_redirect/…', {origin: 'sanity.io', href: '/x'}) -> src has no invisible characters (Review Focus 3)
it('renders nothing without a source', ...)             // {overlayImage: {...}} only -> '' (Review Focus 1)
// security.test.ts
expect(policy['media-src']).toEqual(expect.arrayContaining(['https://cdn.sanity.io', 'https://player.vimeo.com', 'https://*.vimeocdn.com']))
```

(Use whatever helper `tests/security.test.ts` already has to split the policy. Derive `767px` from `BREAKPOINTS[MOBILE_IMAGE_UNTIL] - 1` in the component, not a literal.)

- [ ] **Step 2: Run** both files. Expected: FAIL.
- [ ] **Step 3: Implement `ResponsiveVideo`** from `LoopingVideo` (deleted in Task 4; recover its behaviour from `git show main:app/components/Media.tsx`): autoplay in an effect unless `prefers-reduced-motion: reduce`, Play/Pause toggle, `preload="metadata"`, `muted loop playsInline`, `stegaClean` on both URLs; `<source media=…>` for mobile first, then desktop, no `src` on `<video>`; the overlay as `<SanityImage image={overlayImage} fill layout="full">` over the video, hidden (`opacity-0`, transition) once `playing` is true, so it stays for reduced motion. Shape: `aspectRatio` if given, otherwise the overlay image's cropped ratio (`croppedSize`), otherwise the video's own. Wire it into `<Media>` for kind video. Add the two origins to `media-src` with a comment that Vimeo's file links redirect to its CDN.
- [ ] **Step 4: Run** `npm run typecheck && npm test`. Expected: all pass.
- [ ] **Step 5: Browser check** from the worktree on spare ports (never 5173/3333), against the mock-Sanity harness or a local dataset: an Image and a Video media on a page, at 375px and 1280px wide; the Network panel shows only one video file each time; reduced motion keeps the overlay. Note what was checked in the commit message.
- [ ] **Step 6: Commit** "Media: responsive video, desktop and mobile, with an overlay image".

### Task 6: Docs, leftovers and the full checks

**Files:**
- Modify: `docs/components.md` (media and images sections: the two types, Fit and Lazy load, video behaviour, no editor shapes), `docs/pages.md` (any media/image references), `docs/testing.md` (the table rows for new test files), `docs/seo-performance-security.md` (`media-src`), `sanity/video.ts` comments if they mention media.

- [ ] **Step 1: Update the docs** listed above; no mention left of looping-video uploads, YouTube/Vimeo in media, Shape, or `imageWithAlt`.
- [ ] **Step 2: Sweep** `git grep -n -i -E "imageWithAlt|imageDisplay|looping video|Shape on phones|IMAGE_RATIOS" -- . ':!docs/superpowers' ':!migrations'`. Expected: no matches.
- [ ] **Step 3: Run** `npm run check && npm run build && npm run check:bundle && npm run format:check`. Expected: all pass (the Netlify build runs the same).
- [ ] **Step 4: Commit** "Docs: responsive media".

### Task 7: Release (owner-gated)

Every step here changes something outside the worktree: ask the owner before each one, and report what happened.

- [ ] **Step 1: Dry run the migration** against the production dataset from the worktree: `npx sanity migrations run responsive-media`. Show the owner the patch count and every note (dropped captions, removed embeds).
- [ ] **Step 2: With their go-ahead,** fast-forward `main` to `responsive-media` (no checkout in the user's working tree: `git fetch . responsive-media:main`), so their dev servers pick it up; remind them to restart `npm run dev`.
- [ ] **Step 3: With their go-ahead,** push `main` (Netlify deploys the site and the Studio), then run `npx sanity migrations run responsive-media --no-dry-run` straight after, so the live site reads the new shape as soon as possible. Until the migration runs, unmigrated media render nothing (Review Focus 2) rather than breaking.
- [ ] **Step 4: Check** the live home page and Studio: images show, a media field offers Image / Video only, no Shape setting, share image shows only desktop image and alt. Remove the worktree.
