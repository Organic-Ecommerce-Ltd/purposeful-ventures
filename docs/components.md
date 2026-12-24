# The text and media components, links and buttons, and the header

`RichText` (the one text editor's output) and `Media` (the one image and video component, built on `SanityImage`) are
what every block composes. They render only their own content (no layout), follow their section's colours, and pass
extra props through, so they drop into a hero, a card, a split layout or anything else. Blocks wrap them in
`<Section>` ([app/components/blocks/Section.tsx](../app/components/blocks/Section.tsx)) for background, spacing and
anchor.

## `<SanityImage>`

[app/components/SanityImage.tsx](../app/components/SanityImage.tsx), for any `responsiveImage` (query it with
`responsiveImageFragment`, which returns it in the shape `SanityImage` reads):

```tsx
<SanityImage image={post.mainImage} layout="half" />                       // 2 across from md up
<SanityImage image={hero} layout="container" priority aspectRatio={{base: 4 / 5, md: 16 / 9}} />
<div className="relative aspect-[4/3]"><SanityImage image={card} layout="third" fill /></div>
```

| Prop | What it does |
| --- | --- |
| `layout` or `sizes` | **Required.** `layout` (`full`, `container`, `prose`, `half`, `third`, `quarter`, `{width: 96}`) fills in `sizes` for you; or pass `sizes` yourself. Wrong `sizes` is the most common image performance mistake. The layouts are calculated from the container and text-column widths in [app/lib/layout.ts](../app/lib/layout.ts), so they stay right if those change. Wrap page content in `<Container>` and an image knows how wide it is. |
| `aspectRatio` | A number, or one per breakpoint (`{base, sm, md, lg, xl}`) for different crops on different screens, via `<picture>`, with no layout shift. Crops around the editor's hotspot. Leave it off to show the image in the shape the editor cropped it to. |
| `fill` | Fill a `relative` parent (cards, covers). Cropped with CSS, and kept on the subject using the hotspot. |
| `fit` | `cover` fills the shape, cropped around the hotspot. `contain` shows the whole image inside the shape, uncropped: logos, products, diagrams. Pass it only where the block fixes one; otherwise the editor's **Fit Image** decides (on: cover). |
| `priority` | The one LCP image: eager, high priority, preloaded in `<head>`. An image whose editor turned **Lazy Load Image** off loads eagerly too, without the preload. |
| `caption` | Defaults to the image's `caption` field and renders a `<figure>`. `false` hides it. |
| `decorative`, `alt` | `alt=""` for decorative images; override the alt from Sanity. |
| `filename` | The descriptive filename in the image URL, which search engines read. Defaults to the alt text (`pupils-in-a-science-lab.jpg`); pass your own, or `false` to keep the plain Sanity URL (stable if alt text is edited). |
| `maxWidth`, `quality`, `placeholder` | Largest file to offer, compression, blurred preview. |
| `mobileVersion` | `false` shows the desktop image on phones too, ignoring the editor's mobile image (below). For small thumbnails in a fixed shape, such as the blog's cards. |

Always on: responsive `srcset` that never upscales, AVIF/WebP (`auto=format`: Sanity serves AVIF to browsers that
accept it, though the first few requests for a new image may get WebP while it encodes), `width`/`height` +
`aspect-ratio` from the asset metadata so nothing shifts, lazy loading, a blurred LQIP, a descriptive filename, and alt
text cleaned of stega for visitors (editors' keeps it, which makes images click-to-edit in Presentation). Alt text is
required in the Studio (and a missing one warns in development).

**The responsive image.** Every image in the Studio is a `responsiveImage`
([sanity/schemaTypes/objects/responsiveImage.ts](../sanity/schemaTypes/objects/responsiveImage.ts)): a **Desktop
Image** with its alt text, an optional **Mobile Image**, a **Caption**, and two switches, both on by
default. **Fit Image** off shows the whole image inside the shape its block gives it (`contain`); it only matters where
a block fixes a shape. **Lazy Load Image** off loads the image straight away, for one near the top of a page. A share
image shows only the desktop image and its alt text.

**Alt text** can live in two places. The **Media** tab ([sanity-plugin-media](https://github.com/sanity-io/sanity-plugin-media))
saves alt text with the image itself, so it follows the image wherever it is used. Alt text written in a block
overrides it for that one use. `responsiveImageFragment` and `shareImageFragment` return the block's alt text if it
has some, otherwise the library's; the Studio asks for alt text in the block only when the library has none. Editors never choose a shape: blocks fix the shapes they need
(`aspectRatio`), and an image without one keeps the shape the editor cropped it to.

**Mobile images.** The optional **Mobile Image** has its own crop and hotspot: the same picture cropped for a tall
screen, or a different shot of the same subject. `SanityImage` shows it below `md` (768px, `MOBILE_IMAGE_UNTIL` in [app/lib/sanity/image.ts](../app/lib/sanity/image.ts)), through
`<picture>`, so a phone downloads only the mobile file and a desktop only the desktop one. Nothing changes in the code
that uses an image:

- **No `aspectRatio`:** each version keeps the shape the editor cropped it to (say, 4:5 on phones and 3:2 on
  desktop), with the right `width` and `height` on each, so nothing shifts.
- **With `aspectRatio`:** the layout's shape wins, and the mobile image is cropped to it around its own hotspot.
- **`fill`:** the focal point and the blurred placeholder switch with the version.
- **`priority`:** each version is preloaded only for the screens that show it.
- The alt text and caption are the desktop image's: both show the same thing.

## `<RichText>`

[app/components/RichText.tsx](../app/components/RichText.tsx), for any `richText` array (query it with
`content[] ${richTextFragment}`):

```tsx
<RichText value={block.content} headingLevel={1} size="lg" />           // a hero's text
<RichText value={item.content} headingLevel={3} size="sm" />            // text in a card or accordion
<RichText value={body} components={{types: {buttonGroup: Centred}}} anchors anchorPrefix="body" />
```

It renders with Tailwind Typography as it comes (`prose prose-neutral`, `prose-invert` inside a dark section). Each
text style carries its type style (`type-h1` ... `type-eyebrow`, see [Theming](theming.md)), so an editor's "Heading 1"
looks the same whichever heading level it is.

| Prop | What it does |
| --- | --- |
| `headingLevel` | Where the text sits in the page outline (default `2`; a page title is `1`; inside a card with its own `h2`, `3`). Editors pick how a heading *looks*; this decides which element it *is*, so the outline stays valid anywhere. |
| `size` | `sm` (cards, accordion answers, timeline entries), `base` (default) or `lg` (heroes, call to action banners): `prose-sm`, `prose` or `prose-lg`. |
| `components` | Extend or override rendering (centre a banner's buttons, restyle a style) without forking the component. Pass a stable object, defined outside your component. |
| `anchors`, `anchorPrefix` | `id`s on h1 to h3 for deep links. Use a prefix when several texts share a page. |
| `imageLayout` | How wide media between paragraphs is shown, which sets images' `sizes`. Defaults to `container`; say `prose` for text kept to the narrow column. |
| `as`, `className`, ... | The wrapper element, and anything else, passed to the wrapper (`data-sanity` works). |

**What editors can use** (all of it is on the home page: `npm run seed:blocks`):

| | |
| --- | --- |
| Styles | normal, **lead paragraph**, **small print**, **eyebrow**, headings 1 to 4 |
| Lists | bullets, numbered |
| Marks | bold, italic, underline |
| Links | anything a link can point to (see [Links and buttons](#links-and-buttons)) |
| Components | **media** (a responsive image or a responsive video), **quote**, **stat**, **buttons** (up to two: primary, secondary), **embed**, **card grid** |

The components between paragraphs are the same components blocks use: `<Media>`, `<Quote>`, `<Stat>`, `<Buttons>`,
`<Embed>`, `<Cards>`. A card grid in rich text takes plain titles and text, so rich text never nests in rich text.

**Adding a choice** (a style, a component): add it to [sanity/richTextOptions.ts](../sanity/richTextOptions.ts). The
Studio offers it straight away. TypeScript then refuses to compile until the renderer in `RichText.tsx` handles it (its
tables are typed by the vocabulary). Existing content keeps working: values that aren't in the vocabulary render with
the default look. Removing a choice means moving existing content with a migration: see `migrations/responsive-media`
for one, tested in `tests/migrations.test.ts`.

## `<Media>`

[app/components/Media.tsx](../app/components/Media.tsx), for any `media` value (query it with
`media{ ${mediaFragment} }`). Editors choose **Image** (a `responsiveImage`, drawn by `<SanityImage>`) or **Video** (a
`responsiveVideo`, drawn by `<ResponsiveVideo>`). Media in any other shape renders nothing.

A new media field is saved with its kind and switches before anyone adds a file, so check for something to show with
`hasMedia(media)` ([app/lib/richtext.ts](../app/lib/richtext.ts)), never with `media ?`. In the schema such a field
counts as empty. Where a block needs media, say so on the field, as its rule replaces the type's:
`rule.custom((value) => validateMedia(value, {required: true}))`.

A **video** ([sanity/schemaTypes/objects/responsiveVideo.ts](../sanity/schemaTypes/objects/responsiveVideo.ts)) has a
desktop source and an optional one for phones, each a **Vimeo file link** (from the video's settings, under Video
file links; a vimeo.com page address is refused) or an **MP4/M4V upload** (an upload wins if both are set), and an
**Overlay Image**. It plays like a moving image: muted, looping and inline, starting unless the visitor prefers less
motion, with a Play/Pause control. Phones get the mobile file through `<source media>`, so only one file downloads.
The overlay image shows until the video plays (and stays for less motion); its alt text names the video. YouTube and
Vimeo players are the **embed**'s job, not media's.

```tsx
<Media media={block.media} layout="half" aspectRatio={4 / 3} />   // a shape the block fixes
<Media media={item.media} layout="third" />                       // the image's own shape, as cropped
<Media media={block.media} layout="full" fill priority />          // fills a positioned parent (the media hero)
```

Helpers in [app/lib/richtext.ts](../app/lib/richtext.ts): `richTextExcerpt()` (a clean summary of the first paragraph,
used as the meta description and a card's summary when an editor hasn't written one), `plainText()`,
`headingLevelFor()`.

## Links and buttons

**Where a link goes** and **how it looks** are separate, so the same link works in a menu, a button or a sentence.

The `link` type ([sanity/schemaTypes/objects/link.ts](../sanity/schemaTypes/objects/link.ts)) is only the
destination. Editors choose:

| Link to | They give | It becomes |
| --- | --- | --- |
| **Page or post** | a reference, and optionally a section (a heading's id: “Our team” is `our-team`) | its current path, `/portfolio#our-team`: it follows the page if it moves |
| **Web address or path** | `https://...`, `/a/path`, or `#a-section` of the same page | the address, checked by the [link rule](../sanity/linkRule.ts) |
| **Email** | an address, and optionally a subject | `mailto:`, with the subject encoded |
| **Phone** | a number as people write it: `+44 20 7946 0000` | `tel:+442079460000` |
| **File download** | an upload | the file on Sanity's CDN, downloaded with its original name |

Web addresses can open in a new tab; files always download, on report cards too. Menus, redirects and calls to action use the link as it is.
Things that show a link dress it up themselves:

- **Words in rich text** are underlined, as Tailwind Typography styles links.
- **A button** (`button`) adds a label and a style: **Primary** or **Secondary** (`BUTTON_STYLES`, styled by
  `BUTTON_CLASSES` in [app/components/Buttons.tsx](../app/components/Buttons.tsx)). A **Buttons** group (`buttonGroup`,
  up to two) puts them side by side, stacked full width on phones. Blocks get theirs through their rich text.
- **A menu item** adds a label, and the header styles it.

On the site, one component renders every link: **`<SmartLink>`** ([app/components/SmartLink.tsx](../app/components/SmartLink.tsx)).

```tsx
<SmartLink link={item.link} className="...">{item.label}</SmartLink>          // a link from Sanity
<SmartLink href="/blog?page=2">Older posts</SmartLink>                           // an address the code has
<SmartLink href={social.url} blank>Instagram</SmartLink>                         // a plain web address field
<Buttons buttons={block.buttons} className="mt-8" />                             // a row of buttons
```

It routes paths on this site client-side (prefetching on hover for visitors), opens other addresses as a plain `<a>`
(new tabs with `rel="noopener noreferrer"`), makes files download, and leaves the text unlinked when a link goes
nowhere usable (nothing chosen yet, a deleted page). It renders no styling of its own: pass a `className`. Query a
link with `link{ ${linkFragment} }` and buttons with `buttons[]{ ${buttonFragment} }`
([app/lib/sanity/fragments.ts](../app/lib/sanity/fragments.ts)).

**A new kind of link** (a new document type to link to is simpler: see
[Adding a document type](pages.md#adding-a-document-type-with-its-own-url)): add it to `LINK_TYPES` in
[sanity/linkRule.ts](../sanity/linkRule.ts), give the `link` type its field, resolve it in `linkFragment` and
`linkTarget` ([app/lib/sanity/links.ts](../app/lib/sanity/links.ts)), and test it in `tests/links.test.ts`.

## The header's menus

The dropdowns and the mobile menu in [app/components/SiteHeader.tsx](../app/components/SiteHeader.tsx) are native
`<details>` and `<summary>` elements, so they open and close as soon as the HTML arrives, before any JavaScript runs
(and if it never does). The dropdowns share a `name`, so opening one closes the others. Once the page hydrates, React
adds the rest: dropdowns open on hover or ArrowDown, and close with Escape, on a click outside, or when focus leaves
them; the mobile menu closes with Escape; and every menu closes when you move to another page.
