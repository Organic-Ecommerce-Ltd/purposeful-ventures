/**
 * Reusable GROQ fragments. Keep them as plain strings: TypeGen resolves them
 * when they are interpolated into `defineQuery` calls (see queries.ts).
 */

import {DOCUMENT_HREF_GROQ} from '../../../sanity/pagePaths'

// Paths are computed on read (sanity/pagePaths.ts). Resolve a reference as
// `page->{ "href": ${PAGE_HREF_GROQ} }.href`, or DOCUMENT_HREF_GROQ for a page or post.

/**
 * A `link` for <SmartLink>: pages and posts resolved to their current path, files to their URL, the rest as written.
 * `linkTarget` (links.ts) adds the section, `mailto:`, `tel:` and download.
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
 * An image's alt text: the block's own, if it has some, otherwise the alt text saved with the image in the Media
 * library (sanity-plugin-media keeps it on the asset, as `altText`).
 */
const ALT_GROQ = /* groq */ `coalesce(select(desktopImage.alt != "" => desktopImage.alt), desktopImage.asset->altText)`

/**
 * A `responsiveImage` as <SanityImage> reads it: dimensions (no layout shift), placeholder, alt, hotspot and crop,
 * plus the mobile image, caption, and the editor's Fit and Lazy load.
 */
export const responsiveImageFragment = /* groq */ `
  "asset": desktopImage.asset->{
    _id,
    metadata{
      lqip,
      dimensions{ width, height }
    }
  },
  "alt": ${ALT_GROQ},
  "hotspot": desktopImage.hotspot,
  "crop": desktopImage.crop,
  caption,
  "mobile": mobileImage{
    asset->{
      _id,
      metadata{
        lqip,
        dimensions{ width, height }
      }
    },
    hotspot,
    crop
  },
  fitImage,
  lazyLoad
`

/**
 * A share image (Open Graph, X, and a post's structured data): what `socialImage` and `structuredDataImages`
 * need, and no more. Unlike `responsiveImageFragment`, no blur-up placeholder or caption: it is never shown on the page.
 */
export const shareImageFragment = /* groq */ `
  "asset": desktopImage.asset->{
    _id,
    metadata{ dimensions{ width, height } }
  },
  "alt": ${ALT_GROQ},
  "hotspot": desktopImage.hotspot,
  "crop": desktopImage.crop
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
 * A text block's `markDefs` (links), with links resolved like any link: a page follows its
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
 * A `responsiveVideo`, for <ResponsiveVideo> (app/components/ResponsiveVideo.tsx): where each screen's video
 * plays from (an upload wins over a Vimeo file link), and the overlay image.
 */
export const responsiveVideoFragment = /* groq */ `
  "desktop": coalesce(desktopVideo.asset->url, desktopVimeo),
  "mobile": coalesce(mobileVideo.asset->url, mobileVimeo),
  overlayImage{ ${responsiveImageFragment} }
`

/**
 * A `media` (an image or a video), for <Media> (app/components/Media.tsx). Use it as `media{ ${mediaFragment} }`.
 */
export const mediaFragment = /* groq */ `
  kind,
  image{ ${responsiveImageFragment} },
  video{ ${responsiveVideoFragment} }
`

/**
 * What a card shows of a document it links to. Pages have no summary, so their first paragraphs (`intro`) and
 * hero media stand in. Use as `link.internal->{ ${documentCardFragment} }`.
 */
export const documentCardFragment = /* groq */ `
  _id,
  _type,
  title,
  "href": ${DOCUMENT_HREF_GROQ},
  "summary": coalesce(summary, excerpt, seo.description),
  "intro": pageBuilder[_type in ["hero", "textBlock"] && enabled != false][0].content[_type == "block" && style in ["normal", "lead"]][0...2]{
    _type, _key, style, listItem, "children": children[]{ _type, _key, text, marks }
  },
  "media": select(
    media.kind == "video" && defined(coalesce(media.video.desktopVideo.asset, media.video.desktopVimeo)) => media,
    media.kind != "video" && defined(media.image.desktopImage.asset) => media,
    pageBuilder[_type == "hero" && enabled != false][0].media
  ){ ${mediaFragment} },
  "image": mainImage{ ${responsiveImageFragment} }
`

/** A card grid's fields (the block's, and the card grid component's in rich text). */
export const cardsFragment = /* groq */ `
  columns,
  items[]{
    _key,
    title,
    text,
    media{ ${mediaFragment} },
    link{ ${linkFragment} },
    "target": link.internal->{ ${documentCardFragment} }
  }
`

/** An embed's fields (the block's, and the embed component's in rich text). */
export const embedFragment = /* groq */ `
  provider,
  url,
  title,
  fallbackLink{ ${linkWithLabelFragment} },
  consentNote
`

/**
 * A Portable Text array as stored, with links, media, buttons, embeds' fallbacks and cards' documents resolved.
 * Use as `content[] ${richTextFragment}`.
 */
export const richTextFragment = /* groq */ `{
  ...,
  _type == "block" => { ${markDefsFragment} },
  _type == "media" => { _key, _type, ${mediaFragment} },
  _type == "buttonGroup" => { _key, _type, buttons[]{ ${buttonFragment} } },
  _type == "embedSource" => { _key, _type, ${embedFragment} },
  _type == "cards" => { _key, _type, ${cardsFragment} }
}`

/**
 * Page builder blocks, one projection each, listed in `blockFragment` (docs/pages.md, "Adding a block"). `content`
 * is projected once there, not per block, or the page query outgrows Sanity's 300 KB limit.
 */
/** Every block's `settings` (app/components/blocks/Section.tsx). */
export const sectionSettingsFragment = /* groq */ `settings{ background, spacing, anchorId }`

export const textBlockFragment = /* groq */ `
  _type == "textBlock" => {
    width,
    ${sectionSettingsFragment}
  }
`

/**
 * What a content feed, featured story or card shows of a case study, announcement, report, organisation or post.
 * `textLength` is how much it has to read, for its reading time; `tagRefs` what feeds filter on.
 */
export const feedItemFragment = /* groq */ `
  _id,
  _type,
  title,
  "href": ${DOCUMENT_HREF_GROQ},
  "summary": coalesce(summary, excerpt),
  "date": coalesce(date, publishedAt),
  media{ ${mediaFragment} },
  "image": coalesce(mainImage, logo){ ${responsiveImageFragment} },
  "tags": tags[]->{ _id, title, group },
  "tagRefs": tags[]._ref,
  "file": file.asset->{ url, size, extension },
  "textLength": length(pt::text(coalesce(body, pageBuilder[enabled != false].content[]))),
  quote,
  outcome,
  website,
  externalUrl,
  visibility,
  organisationType
`

export const heroFragment = /* groq */ `
  _type == "hero" => {
    variant,
    media{ ${mediaFragment} },
    ${sectionSettingsFragment}
  }
`

export const textMediaFragment = /* groq */ `
  _type == "textMedia" => {
    media{ ${mediaFragment} },
    mediaPosition,
    ratio,
    verticalAlign,
    ${sectionSettingsFragment}
  }
`

export const cardGridFragment = /* groq */ `
  _type == "cardGrid" => {
    ${cardsFragment},
    ${sectionSettingsFragment}
  }
`

/**
 * A content feed: chosen items, or the newest of its type plus `pageTags` (`^` is the page or its global block).
 * app/lib/feeds.ts filters, sorts and limits, as GROQ can't take a slice's length from a field.
 */
export const contentFeedFragment = /* groq */ `
  _type == "contentFeed" => {
    docType,
    layout,
    source,
    sort,
    limit,
    "filters": filters[]._ref,
    "pageTags": ^.tags[]._ref,
    "chosen": items[]->{ ${feedItemFragment} },
    "candidates": *[_type == ^.docType && _type in ["caseStudy", "announcement", "report", "organisation", "post"]]
      | order(coalesce(date, publishedAt, _createdAt) desc) [0...48]{ ${feedItemFragment} },
    viewAll{ ${linkWithLabelFragment} },
    ${sectionSettingsFragment}
  }
`

export const featuredStoriesFragment = /* groq */ `
  _type == "featuredStories" => {
    source,
    "featured": featured->{ ${feedItemFragment} },
    "more": more[]->{ ${feedItemFragment} },
    "candidates": *[_type == "caseStudy"] | order(coalesce(date, _createdAt) desc) [0...48]{ ${feedItemFragment} },
    viewAll{ ${linkWithLabelFragment} },
    ${sectionSettingsFragment}
  }
`

export const logoWallFragment = /* groq */ `
  _type == "logoWall" => {
    source,
    organisationType,
    "filters": filters[]._ref,
    "pageTags": ^.tags[]._ref,
    "chosen": items[]->{ ${feedItemFragment} },
    "candidates": *[_type == "organisation"] | order(title asc) [0...200]{ ${feedItemFragment} },
    showFilters,
    limit,
    link{ ${linkWithLabelFragment} },
    ${sectionSettingsFragment}
  }
`

export const quotesFragment = /* groq */ `
  _type == "quotes" => {
    items[]{
      _key,
      _type == "reference" => @->{ quote, name, role, organisation },
      _type == "quoteItem" => { quote, name, role, organisation }
    },
    media{ ${mediaFragment} },
    ${sectionSettingsFragment}
  }
`

export const statsFragment = /* groq */ `
  _type == "stats" => {
    items[]{ _key, number, label, source },
    media{ ${mediaFragment} },
    ${sectionSettingsFragment}
  }
`

export const ctaBannerFragment = /* groq */ `
  _type == "ctaBanner" => {
    ${sectionSettingsFragment}
  }
`

export const accordionFragment = /* groq */ `
  _type == "accordion" => {
    items[]{ _key, title, content[] ${richTextFragment} },
    ${sectionSettingsFragment}
  }
`

export const timelineFragment = /* groq */ `
  _type == "timeline" => {
    items[]{ _key, year, title, content[] ${richTextFragment}, media{ ${mediaFragment} } },
    ${sectionSettingsFragment}
  }
`

export const peopleGridFragment = /* groq */ `
  _type == "peopleGrid" => {
    groups,
    showFilter,
    "portfolio": portfolio._ref,
    "people": *[_type == "person" && optIn == true] | order(order asc, title asc) [0...200]{
      _id, title, role, groups, photo{ ${responsiveImageFragment} }, "tagRefs": tags[]._ref
    },
    ${sectionSettingsFragment}
  }
`

export const embedBlockFragment = /* groq */ `
  _type == "embed" => {
    ${embedFragment},
    ${sectionSettingsFragment}
  }
`

export const noticeFragment = /* groq */ `
  _type == "notice" => {
    label,
    tone,
    ${sectionSettingsFragment}
  }
`

/**
 * A block, whichever type it is: on a page, or inside a global block. Use it inside a block's projection:
 * `pageBuilder[]{ ${blockFragment} }`.
 */
export const blockFragment = /* groq */ `
  _key,
  _type,
  content[] ${richTextFragment},
  ${heroFragment},
  ${textMediaFragment},
  ${textBlockFragment},
  ${cardGridFragment},
  ${contentFeedFragment},
  ${featuredStoriesFragment},
  ${logoWallFragment},
  ${quotesFragment},
  ${statsFragment},
  ${ctaBannerFragment},
  ${accordionFragment},
  ${timelineFragment},
  ${peopleGridFragment},
  ${embedBlockFragment},
  ${noticeFragment}
`

/**
 * A global block on a page (the page builder's only `reference`), read exactly like an on-page block. `globalBlock`
 * is null when there's nothing to show (`chosen` says why); `block` is null when it's switched off.
 */
export const globalBlockReferenceFragment = /* groq */ `
  _type == "reference" => {
    "chosen": defined(_ref),
    "globalBlock": @->{
      _id,
      "block": block[enabled != false][0]{ ${blockFragment} }
    }
  }
`

/** A page's blocks, without those switched off in the Studio (`enabled` is false; blocks from before it count as on). */
export const pageBuilderFragment = /* groq */ `
  pageBuilder[enabled != false]{
    ${blockFragment},
    ${globalBlockReferenceFragment}
  }
`
