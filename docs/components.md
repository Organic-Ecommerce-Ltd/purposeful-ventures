# The text and image components, links and buttons, and the header

`RichText` and `SanityImage` are the two building blocks every block should compose. They render only their own
content (no layout), inherit the text colour, and pass extra props through, so they drop into a hero, a card, a
split layout or anything else.

## `<SanityImage>`

[app/components/SanityImage.tsx](../app/components/SanityImage.tsx), for any `imageWithAlt` (query it with
`imageFragment`):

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
| `fit` | `cover` (the default) fills the shape, cropped around the hotspot. `contain` shows the whole image inside the shape, uncropped: logos, products, diagrams. |
| `priority` | The one LCP image: eager, high priority, preloaded in `<head>`. |
| `caption` | Defaults to the image's `caption` field and renders a `<figure>`. `false` hides it. |
| `decorative`, `alt` | `alt=""` for decorative images; override the alt from Sanity. |
| `filename` | The descriptive filename in the image URL, which search engines read. Defaults to the alt text (`pupils-in-a-science-lab.jpg`); pass your own, or `false` to keep the plain Sanity URL (stable if alt text is edited). |
| `maxWidth`, `quality`, `placeholder` | Largest file to offer, compression, blurred preview. |
| `mobileVersion` | `false` shows the main image on phones too, ignoring the editor's mobile version (below). For small thumbnails in a fixed shape, such as the blog's cards. |

Always on: responsive `srcset` that never upscales, AVIF/WebP (`auto=format`: Sanity serves AVIF to browsers that
accept it, though the first few requests for a new image may get WebP while it encodes), `width`/`height` +
`aspect-ratio` from the asset metadata so nothing shifts, lazy loading, a blurred LQIP, a descriptive filename, and alt
text cleaned of stega for visitors (editors' keeps it, which makes images click-to-edit in Presentation). Alt text is
required in the Studio (and a missing one warns in development).

**Mobile versions.** Every image in the Studio (except share images) has an optional **Mobile version**, with its own
crop and hotspot: the same picture cropped for a tall screen, or a different shot of the same subject. `SanityImage`
shows it below `md` (768px, `MOBILE_IMAGE_UNTIL` in [app/lib/sanity/image.ts](../app/lib/sanity/image.ts)), through
`<picture>`, so a phone downloads only the mobile file and a desktop only the main one. Nothing changes in the code
that uses an image:

- **No `aspectRatio`:** each version keeps the shape the editor cropped it to (say, 4:5 on phones and 3:2 on
  desktop), with the right `width` and `height` on each, so nothing shifts.
- **With `aspectRatio`:** the layout's shape wins, and the mobile version is cropped to it around its own hotspot.
- **`fill`:** the focal point and the blurred placeholder switch with the version.
- **`priority`:** each version is preloaded only for the screens that show it.
- The alt text and caption are the main image's: both versions show the same thing.

**Letting editors choose the shape.** A block that wants editors to pick an image's shape (and whether it is
cropped to fill it or fitted inside) adds an **Image display** field (`imageDisplay`) next to the image: a shape
(as cropped, 16:9, 3:2, 4:3, square, 4:5, 2:3), an optional different shape on phones, and **Cover** or
**Contain**. It is separate from the image, so blocks that know the shape they need don't offer it. Query it with
`imageDisplay{ ${imageDisplayFragment} }` and pass it on:
`<SanityImage image={block.image} layout="half" {...imageDisplayProps(block.imageDisplay)} />`.

## `<RichText>`

[app/components/RichText.tsx](../app/components/RichText.tsx), for any `richText` array (query it with
`content[] ${richTextFragment}`):

```tsx
<RichText value={block.content} headingLevel={1} lead />                    // a page's title text
<RichText value={card.body} size="compact" headingLevel={3} />              // text in a card
<RichText value={body} components={{types: {callout: Callout}}} anchors anchorPrefix="body" />
```

| Prop | What it does |
| --- | --- |
| `headingLevel` | Where the text sits in the page outline (default `2`; a page title is `1`; inside a card with its own `h2`, `3`). Editors pick how a heading *looks*; this decides which element it *is*, so the outline stays valid anywhere. |
| `size` | `default` is the editorial page scale; `compact` suits cards. |
| `components` | Extend or override rendering (add a type such as a callout, restyle a style) without forking the component. |
| `anchors`, `anchorPrefix` | `id`s on h1 to h3 for deep links. Use a prefix when several texts share a page. |
| `imageLayout` | How wide inline images are shown, which sets their `sizes`. Defaults to `container`, because an image between paragraphs fills the text's width. Say `prose` for text kept to a column (the image is capped to it too). |
| `lead`, `as`, `className`, ... | Intro-paragraph size, the wrapper element, and anything else, passed to the wrapper (`data-sanity` works). |

**What editors can use** (all of it is on the seeded `/style-guide` page, which doubles as a visual reference):

| | |
| --- | --- |
| Styles | normal, **lead paragraph**, **small print**, headings 1 to 4, quote |
| Lists | bullets, numbered (rendered as steps), **checklist** |
| Marks | bold, italic, **underline, strikethrough, code, superscript, subscript, highlight, serif italic, caps** |
| Colour | **text colour and marker-pen background** for words mid-line (accent, blue, coral, muted / ink). Each has a light-background and a dark-background look, so it stays legible; sections set `data-tone` |
| Links | anything a link can point to (see [Links and buttons](#links-and-buttons)), **underlined or bold** |
| Blocks | image (with caption), **callout** (info, tip, warning, note), **buttons** (side by side: primary, secondary, outline), **video** (YouTube or Vimeo: a poster until someone presses play, so no player code or third-party request before then), **pull quote** with attribution, **divider** |

**Adding a choice** (a colour, a style, a callout tone): add it to
[sanity/richTextOptions.ts](../sanity/richTextOptions.ts). The Studio offers it straight away. TypeScript then refuses
to compile until the renderer in `RichText.tsx` handles it (its tables are typed by the vocabulary), and the tests fail
until `app.css` styles it. Existing content keeps working: values that aren't in the vocabulary render with the default
look.

Images are rendered by `SanityImage`, and callouts nest `RichText` for their own body. Helpers in
[app/lib/richtext.ts](../app/lib/richtext.ts): `richTextExcerpt()` (a clean summary of the first paragraph, used as the
meta description when an editor hasn't written one), `plainText()`, `headingLevelFor()`.

## Composing them

For example, the body of a future "feature card" block:

```tsx
<article>
  <div className="relative aspect-[4/3]">
    <SanityImage image={card.image} layout="third" fill />
  </div>
  <RichText value={card.text} size="compact" headingLevel={3} />
</article>
```

`seo.image` (and a post's main image) feed `og:image` and `twitter:image` through `socialImage()` and `buildMeta()`.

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

Web addresses and files can open in a new tab. Menus, redirects and calls to action use the link as it is.
Things that show a link dress it up themselves:

- **Words in rich text** add a **Look**: **Underline** (the default) or **Bold** (`LINK_STYLES` in
  [sanity/richTextOptions.ts](../sanity/richTextOptions.ts), styled by `.rt-link` and `.rt-link-bold` in `app.css`).
- **A button** (`button`) adds a label and a style: **Primary**, **Secondary** or **Outline** (`BUTTON_STYLES`, styled
  by `.rt-button-*`). A **Buttons** group (`buttonGroup`) puts several side by side, wrapping on small screens. Rich
  text offers it between paragraphs; a block gives itself a field of buttons.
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

**Content from before links worked this way** (two kinds of link in rich text, single buttons) converts with a
migration: `npx sanity migrations run unify-links` shows the changes, `--no-dry-run` makes them
([migrations/unify-links](../migrations/unify-links/transform.ts)).

## The header's menus

The dropdowns and the mobile menu in [app/components/SiteHeader.tsx](../app/components/SiteHeader.tsx) are native
`<details>` and `<summary>` elements, so they open and close as soon as the HTML arrives, before any JavaScript runs
(and if it never does). The dropdowns share a `name`, so opening one closes the others. Once the page hydrates, React
adds the rest: dropdowns open on hover or ArrowDown, and close with Escape, on a click outside, or when focus leaves
them; the mobile menu closes with Escape; and every menu closes when you move to another page.
