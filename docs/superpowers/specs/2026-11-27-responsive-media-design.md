# Responsive media: one image type, one video type

2026-11-27. Status: approved 2026-11-27. Builder-checked.

## Why

Media today asks editors too much: three kinds (image, looping video upload, YouTube/Vimeo embed), each with its
own fields, plus a Shape setting with seven ratios and a separate shape for phones. The owner wants a simpler,
familiar model, the one they use on other sites: a responsive image (desktop and mobile) and a responsive video
(desktop and mobile), and nothing about shapes.

## Goals

- `media` is a choice of **Image** or **Video**, nothing else.
- **`responsiveImage`**: a desktop image (hotspot, alt text), an optional mobile image (hotspot), a caption, and
  two switches: **Fit image** and **Lazy load**.
- **`responsiveVideo`**: for desktop, a Vimeo file link or an MP4/M4V upload; the same for mobile; and an
  **overlay image** (a `responsiveImage`).
- No editor-facing aspect ratio anywhere: the `imageDisplay` type, `IMAGE_RATIOS`, the media `display` field and
  everything that reads them go.
- No YouTube/Vimeo player embed, and no looping-video upload, inside `media`.
- **Every image on the site uses `responsiveImage`**: media, post images, people's photos, organisation logos
  and share images. `imageWithAlt` goes. The mobile image is always optional.
- Existing content moves to the new shape by a migration, without anyone re-entering it.

## Non-goals

- **The Embed block** (`embed`, `embedSource`) keeps its YouTube/Vimeo option. It is a separate block, and
  `VideoEmbed`, `parseVideo`/`embedFrameUrl` and the `frame-src` player origins stay for it.
- **Shapes set in code stay.** Blocks keep the shapes they fix for their layout (cards 3:2, people square, hero
  4:3, featured story 16:10 and square thumbnails, item page 16:9, post cover 16:9), so rows of cards still line
  up. Only the editor's choice of shape goes. `SanityImage`'s `aspectRatio` prop stays, for code.
- No sound, controls or player chrome for video. No captions on video.

## Anti-goals

- Editors meeting a setting that does nothing where they are. A switch the block ignores should be hidden or
  say plainly where it matters.
- A video that plays with no way to stop it (WCAG 2.2.2), or that plays for someone who asked for less motion.
- A phone downloading the desktop video, or the desktop downloading both.
- Content lost silently in the migration: anything dropped is reported in the dry run.

## Decided

**Approach A** (chosen over a one-item list of either type, or per-slot types): `media` keeps its name and stays
one object, with `kind` (`image` | `video`, radio) and two fields, `image: responsiveImage` and
`video: responsiveVideo`, only the chosen one shown. Every block, rich text and document that has a `media` field
keeps it; the site keeps one `<Media>`; `mediaFragment` changes in one place; the migration rewrites values in
place. The alternatives: a one-item array (Sanity's usual "one of several types") makes switching kind a
delete-and-add, and every query and component reads a list; per-slot types mean more schema changes and a
decision for every slot.

**`responsiveImage`** (`sanity/schemaTypes/objects/responsiveImage.ts`), from the owner's own schema:

| Field | Type | Notes |
| --- | --- | --- |
| `desktopImage` | `image`, hotspot, not collapsible | with `alt` (string). Alt required when an image is set, the same rule `imageWithAlt` has today. The alt text describes both images. |
| `mobileImage` | `image`, hotspot | "Add a separate mobile image if needed." Shown below `md` (768px), as `mobile` is today. |
| `caption` | string | Optional, shown under the image. |
| `fitImage` | boolean, default `true` | On: the image fills the shape its block gives it, cropped around the hotspot (`cover`). Off: the whole image sits inside the shape (`contain`). |
| `lazyLoad` | boolean, default `true` | Off: the image loads straight away (`loading="eager"`), for an image the editor knows is near the top. A block's `priority` (the hero) still wins: eager, high priority, preloaded. |

**`responsiveVideo`** (`sanity/schemaTypes/objects/responsiveVideo.ts`), from the owner's own schema:

| Field | Type | Notes |
| --- | --- | --- |
| `desktopVimeo` | `url` | **Vimeo's direct file link** (the `.mp4` link from a video's file links), not a vimeo.com page. Played in the same `<video>` as an upload. |
| `desktopVideo` | `file` | MP4 or M4V only (validated by extension). |
| `mobileVimeo` | `url` | As desktop. |
| `mobileVideo` | `file` | As desktop. |
| `overlayImage` | `responsiveImage` | Shown until the video plays, and instead of it for anyone who prefers less motion. |

Behaviour: muted, looping, autoplaying, `playsInline`, with a visible pause control, as the looping video does
today. The desktop source plays from `md` up and the mobile one below it; with no mobile source, the desktop one
plays everywhere.

**Media's `kind`** becomes `image` | `video` (`MEDIA_KINDS` in `sanity/richTextOptions.ts`). The `url`, `title`,
`caption` (now inside `responsiveImage`) and `display` fields of `media` go.

**One image type everywhere** (the owner: "all images should use the same comp, mobile is optional"):
`post.mainImage`, `person.photo`, `organisation.logo` and `seo.image` all become `responsiveImage`, and
`imageWithAlt` is deleted. Where a field of `responsiveImage` can do nothing, it is hidden in that slot, as
`imageWithAlt` hides `mobile` for share images today: a share image is never shown on the page, so it hides the
mobile image, caption, Fit image and Lazy load. The query that serves both `mainImage` and `logo`
(`coalesce(mainImage, logo){ imageFragment }` in `fragments.ts`) keeps working once both are the same type.

**Migration** (`migrations/responsive-media/`, `transform.ts` + `index.ts`, tested in `tests/migrations.test.ts`,
like `wireframe-vocabulary`). Run as a dry run first, then for real; never `npm run seed` on production:

- `media` image: `image.{asset,hotspot,crop,alt}` -> `image.desktopImage`; `image.mobile` -> `image.mobileImage`;
  `media.caption ?? image.caption` -> `image.caption`; `fitImage` = `display.fit !== 'contain'`; `lazyLoad: true`;
  `display` dropped.
- `media` looping video: `video` (file) -> `video.desktopVideo`; its image -> `video.overlayImage` (as above);
  `kind: 'video'`. Its caption and title are dropped, and reported.
- `media` YouTube/Vimeo embed (my call): **in rich text**, it becomes an `embedSource` with the video provider
  (rich text already allows embeds, and they use the same `parseVideo`), so nothing is lost. **In a block's or
  document's `media` field**, there is nowhere for it to go: the field is unset and reported. An image left on an
  embed is never promoted: the Studio hides `image` for embeds, so it is a leftover the editor can't see.
- `post.mainImage`, `person.photo`, `organisation.logo`, `seo.image`: `imageWithAlt` -> `responsiveImage` as
  above (`alt` into `desktopImage`, `mobile` into `mobileImage`, caption kept).
- Covers every document type with a `media`, `mainImage`, `photo`, `logo` or `seo`: `page`, `post`,
  `globalBlock`, `caseStudy`, `announcement`, `person`, `organisation`. Drafts as well as published documents.

**Seed scripts** (`scripts/seed.mjs`, `scripts/seed-blocks.mjs`) write the new shape, so tests and local datasets
match.

## What changes, by area

- **Schema**: add `responsiveImage`, `responsiveVideo`; rewrite `media`; delete `imageDisplay` and its
  registration; drop `IMAGE_RATIOS` (and `IMAGE_FITS` from the Studio, keeping a code-side `ImageFit` type);
  `MEDIA_KINDS` to image/video; `post`, `person` image fields; Studio previews that select `media.image` or
  `mainImage`/`photo` read the new paths. `@sanity/asset-utils` for `getExtension` (check it's already a dependency
  of `sanity`; add it if not).
- **Queries**: `mediaFragment` and a `responsiveImageFragment` that returns what `<SanityImage>` reads today
  (`asset`, `alt`, `hotspot`, `crop`, `caption`, `mobile`) plus `fitImage` and `lazyLoad`, so `SanityImage`
  changes little. Drop `imageDisplayFragment`. Video: each source's URL (file asset URL or Vimeo link) and the
  overlay image.
- **Site**: `<Media>` renders an image or a video; the video component replaces `LoopingVideo`; `<Media>`'s
  `aspectRatio` and `fit` props stay for blocks to fix a shape or a fit; the editor's `fitImage` applies where the
  block doesn't fix one. `imageDisplayProps` and the `display` handling go. `SanityImage` gains a way to load
  eagerly without `priority`.
- **Security**: `media-src` allows `https://player.vimeo.com` and `https://*.vimeocdn.com` as well as Sanity's
  CDN. Checked with a real file link on 2026-11-27: `https://player.vimeo.com/progressive_redirect/playback/<id>/rendition/720p/file.mp4?loc=external&signature=…`
  answers `302` (no-store) to `https://download-video-ak.vimeocdn.com/…`, which serves `video/mp4` with range
  requests and `access-control-allow-origin: *`. The stored link is stable; only the redirect target changes.
- **Docs**: `docs/components.md` and `docs/pages.md` sections on media and images; the testing table if it names
  media.
- **Tests**: schema (fields, validation of file types, alt required), `<Media>` rendering (image, fit off, lazy
  off, video with and without a mobile source, reduced motion), the migration, CSP.

## Left to the builder

- Where **Fit image** does nothing (an image shown at its own shape, such as in rich text, the timeline, stats,
  quotes) or the block fixes the fit (the hero: always cover): hide the switch there if the Studio can tell from
  the path or document, otherwise say in its description that it only matters where the layout gives the image
  a fixed shape.
- How the mobile/desktop video switch is built (`<source media>` on `<video>`, or choosing the source in code
  from a media query without downloading both), as long as only one file downloads.
- How the overlay image is drawn (a `poster` attribute, or `SanityImage` layered under the video).
- Validating that a Vimeo link is a file link: https on `player.vimeo.com` with a `progressive_redirect` or
  `/external/` path, rejecting a vimeo.com page link with a message that says where to find the file link.
- Which source wins when an editor sets both a Vimeo link and an upload for the same screen (suggest: the upload,
  with a validation warning), whether the overlay image is required, and the video's accessible name now that
  `title` goes (suggest: the overlay image's alt text).
- Clearing the hidden `image` or `video` value when an editor switches kind, or leaving it and ignoring it.
- Which `responsiveImage` fields to hide for logos (likely none but Lazy load).
- Naming and field order inside the new types, beyond the field names above (which match the owner's schemas).
