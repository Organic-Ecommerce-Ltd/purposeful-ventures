/**
 * Reusable GROQ fragments. Keep them as plain strings: TypeGen resolves them
 * when they are interpolated into `defineQuery` calls (see queries.ts).
 */

import {DOCUMENT_HREF_GROQ} from '../../../sanity/pagePaths'

// A page's or post's path (`/`, `/portfolio/case-studies`, `/blog/my-post`) is computed on read, by
// the rule in sanity/pagePaths.ts: PAGE_HREF_GROQ for a page, DOCUMENT_HREF_GROQ for either. Use
// them as `page->{ "href": ${PAGE_HREF_GROQ} }.href` to resolve a reference.

/**
 * A `link` (sanity/schemaTypes/objects/link.ts), ready for <SmartLink link={...}>: a page or post resolved
 * to its current path, a file to its URL, everything else as the editor wrote it. `linkTarget`
 * (app/lib/sanity/links.ts) finishes it off: the section, `mailto:`, `tel:`, the download.
 */
export const linkFragment = /* groq */ `
  linkType,
  "href": select(
    linkType == "internal" => internal->{ "href": ${DOCUMENT_HREF_GROQ} }.href,
    linkType == "url" => url,
    linkType == "file" => file.asset->url
  ),
  anchor,
  email,
  subject,
  phone,
  newTab
`

export const linkWithLabelFragment = /* groq */ `
  label,
  link{ ${linkFragment} }
`

/**
 * An `imageWithAlt`, with what <SanityImage> needs: the intrinsic dimensions (so the browser
 * can reserve space and there is no layout shift) and the blur-up placeholder.
 */
export const imageFragment = /* groq */ `
  asset->{
    _id,
    metadata{
      lqip,
      dimensions{ width, height }
    }
  },
  alt,
  caption,
  hotspot,
  crop,
  mobile{
    asset->{
      _id,
      metadata{
        lqip,
        dimensions{ width, height }
      }
    },
    hotspot,
    crop
  }
`

/**
 * An `imageDisplay`: how a block shows its image (shape, and cover or contain). Use it as
 * `imageDisplay{ ${imageDisplayFragment} }`, then `imageDisplayProps` (app/lib/sanity/image.ts).
 */
export const imageDisplayFragment = /* groq */ `
  aspectRatio,
  mobileAspectRatio,
  fit
`

/**
 * A share image (Open Graph, X, and a post's structured data): what `socialImage` and `structuredDataImages`
 * need, and no more. Unlike `imageFragment`, no blur-up placeholder or caption: it is never shown on the page.
 */
export const shareImageFragment = /* groq */ `
  asset->{
    _id,
    metadata{ dimensions{ width, height } }
  },
  alt,
  hotspot,
  crop
`

export const seoFragment = /* groq */ `
  seo{
    title,
    description,
    image{ ${shareImageFragment} },
    noIndex
  }
`

/**
 * A text block's `markDefs` (links and colours), with links resolved like any link: a page follows its
 * parent chain, a post goes to /blog/<slug>, and a deleted target simply yields no href.
 */
export const markDefsFragment = /* groq */ `markDefs[]{
  ...,
  _type == "link" => { ${linkFragment} }
}`

/** A button: its label, how it looks, and where it goes. For <Buttons> (app/components/Buttons.tsx). */
export const buttonFragment = /* groq */ `
  _key,
  label,
  style,
  link{ ${linkFragment} }
`

/**
 * Projection for a Portable Text array: everything as stored, with what the frontend needs resolved:
 * links, images (their dimensions, for <SanityImage>), buttons, and the links inside callouts. Use it as `content[] ${richTextFragment}`.
 */
export const richTextFragment = /* groq */ `{
  ...,
  _type == "block" => { ${markDefsFragment} },
  _type == "imageWithAlt" => { ${imageFragment} },
  _type == "buttonGroup" => { _key, _type, buttons[]{ ${buttonFragment} } },
  _type == "callout" => { ..., body[]{ ..., ${markDefsFragment} } }
}`

/**
 * Page builder blocks. ONE PROJECTION PER BLOCK TYPE: to add a block, add its projection here and list it
 * in `blockFragment` (comma-separated), then register a component in app/components/blocks/index.ts.
 * docs/pages.md ("Adding a block") says which fragment to use for each kind of field.
 */
export const textBlockFragment = /* groq */ `
  _type == "textBlock" => {
    content[] ${richTextFragment}
  }
`

/**
 * A block, whichever type it is: on a page, or inside a global block. Use it inside a block's projection:
 * `pageBuilder[]{ ${blockFragment} }`.
 */
export const blockFragment = /* groq */ `
  _key,
  _type,
  ${textBlockFragment}
`

/**
 * A global block placed on a page: the page stores a reference (`_type == "reference"`, the only reference
 * the page builder offers), and gets the global block's own block, read exactly like a block on the page.
 * `globalBlock` is null when there is nothing to show: none chosen yet (`chosen` is false), or one that
 * isn't published (for visitors) or no longer exists. Its name is left out: visitors never see it.
 */
export const globalBlockReferenceFragment = /* groq */ `
  _type == "reference" => {
    "chosen": defined(_ref),
    "globalBlock": @->{
      _id,
      "block": block[0]{ ${blockFragment} }
    }
  }
`

export const pageBuilderFragment = /* groq */ `
  pageBuilder[]{
    ${blockFragment},
    ${globalBlockReferenceFragment}
  }
`
