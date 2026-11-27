import {defineQuery} from 'groq'
import {DOCUMENT_HREF_GROQ, PAGE_ANCESTORS_GROQ, PAGE_BY_PATH_FILTER, PAGE_HREF_GROQ} from '../../../sanity/pagePaths'
import {SITE_SETTINGS_ID, SITE_SETTINGS_TYPE} from '../../../sanity/siteConfig'
import {
  responsiveImageFragment,
  linkFragment,
  mediaFragment,
  linkWithLabelFragment,
  pageBuilderFragment,
  richTextFragment,
  seoFragment,
} from './fragments'

/** Header + footer: the Site settings singleton (see sanity/siteConfig.ts). */
export const SITE_SETTINGS_QUERY = defineQuery(/* groq */ `
  *[_type == "${SITE_SETTINGS_TYPE}" && _id == "${SITE_SETTINGS_ID}"][0]{
    title,
    headerNav[]{
      _key,
      label,
      link{ ${linkFragment} },
      children[]{
        _key,
        ${linkWithLabelFragment}
      }
    },
    headerCta{ ${linkWithLabelFragment} },
    footer{
      ctaHeading,
      ctaLink{ ${linkWithLabelFragment} },
      socialLinks[]{ _key, label, url },
      copyright,
      "privacyHref": privacyPage->{ "href": ${PAGE_HREF_GROQ} }.href
    }
  }
`)

/**
 * A page by its full path. Params come from `parsePagePath` (sanity/pagePaths.ts): the page's own
 * slug and the whole path, so /portfolio/case-studies only matches that page.
 */
export const PAGE_QUERY = defineQuery(/* groq */ `
  *[${PAGE_BY_PATH_FILTER}][0]{
    _id,
    title,
    ${pageBuilderFragment},
    ${seoFragment},
    "ancestors": ${PAGE_ANCESTORS_GROQ}
  }
`)

/**
 * A case study or an announcement by its slug (`$type` is the document type): its fixed fields, then its page
 * builder, for app/routes/item.tsx.
 */
export const ITEM_QUERY = defineQuery(/* groq */ `
  *[_type == $type && _type in ["caseStudy", "announcement"] && slug.current == $slug][0]{
    _id,
    _type,
    title,
    date,
    summary,
    media{ ${mediaFragment} },
    "tags": tags[]->{ _id, title, group },
    ${pageBuilderFragment},
    ${seoFragment}
  }
`)

/**
 * One page of the blog, newest first, and how many posts there are in all (for the page links).
 * `$start` and `$end` come from `sliceFor` in app/lib/pagination.ts.
 */
export const POSTS_QUERY = defineQuery(/* groq */ `{
  "total": count(*[_type == "post" && defined(slug.current)]),
  "posts": *[_type == "post" && defined(slug.current)] | order(publishedAt desc) [$start...$end]{
    _id,
    title,
    "slug": slug.current,
    publishedAt,
    excerpt,
    mainImage{ ${responsiveImageFragment} }
  }
}`)

export const POST_QUERY = defineQuery(/* groq */ `
  *[_type == "post" && slug.current == $slug][0]{
    _id,
    title,
    publishedAt,
    _updatedAt,
    excerpt,
    mainImage{ ${responsiveImageFragment} },
    body[] ${richTextFragment},
    ${seoFragment}
  }
`)

/**
 * Every page and post for sitemap.xml: its URL, last change, and the images on it, including those in
 * the global blocks placed on a page (references in its page builder). One an editor has hidden from search
 * engines (`seo.noIndex`) is marked `hidden`, and `sitemapEntries` (app/lib/sitemap.ts) leaves it out.
 */
export const SITEMAP_QUERY = defineQuery(/* groq */ `
  *[_type in ["page", "post", "caseStudy", "announcement"] && defined(slug.current)]{
    _type,
    _updatedAt,
    "hidden": seo.noIndex == true,
    "path": ${DOCUMENT_HREF_GROQ},
    "images": array::compact([mainImage.desktopImage.asset->url, seo.image.desktopImage.asset->url])
      + coalesce(body[_type == "media"].image.desktopImage.asset->url, [])
      + coalesce(pageBuilder[enabled != false].media.image.desktopImage.asset->url, [])
      + coalesce(pageBuilder[enabled != false].content[_type == "media"].image.desktopImage.asset->url, [])
      + coalesce(pageBuilder[_type == "reference"]->block[enabled != false].media.image.desktopImage.asset->url, [])
      + coalesce(pageBuilder[_type == "reference"]->block[enabled != false].content[_type == "media"].image.desktopImage.asset->url, [])
  }
`)

/** The redirect from an old address, if there is one (see sanity/schemaTypes/documents/redirect.ts). */
export const REDIRECT_QUERY = defineQuery(/* groq */ `
  *[_type == "redirect" && from == $path][0]{
    permanent,
    to{ ${linkFragment} }
  }
`)

/**
 * Rich text as search reads it: each item's type, and only its fields that hold visible text. Alt text is left out:
 * visitors don't see it. app/lib/search/records.ts turns these into plain text, and a type check there fails when
 * a rich text object is added without saying what its text is.
 */
const searchRichTextFragment = /* groq */ `{
  _type,
  _type == "block" => { style, "children": children[]{ text } },
  _type == "media" => { "caption": image.caption },
  _type == "quote" => { quote, name, role, organisation },
  _type == "stat" => { number, label, source },
  _type == "buttonGroup" => { "buttons": buttons[]{ label } },
  _type == "embedSource" => { title },
  _type == "cards" => { "items": items[]{ title, text } }
}`

/** A page builder block as search reads it (see `BLOCK_TEXT` in app/lib/search/records.ts). */
const searchBlockFragment = /* groq */ `{
  _type,
  "content": content[] ${searchRichTextFragment},
  _type == "cardGrid" => { "items": items[]{ title, text } },
  _type == "quotes" => { "items": items[]{ _type == "reference" => @->{ quote, name, role, organisation }, _type == "quoteItem" => { quote, name, role, organisation } } },
  _type == "stats" => { "items": items[]{ number, label, source } },
  _type == "accordion" => { "items": items[]{ title, "content": content[] ${searchRichTextFragment} } },
  _type == "timeline" => { "items": items[]{ year, title, "content": content[] ${searchRichTextFragment} } },
  _type == "notice" => { label },
  _type == "embed" => { title }
}`

/**
 * Everything site search can find: every published page and post, as text only (about half the bytes of the
 * raw content). A page's blocks come in page order, with each global block resolved where it is placed and
 * marked `global`. app/lib/search/records.ts turns them into plain text. Search leaves out anything filtered
 * here: a page or post an editor has hidden from search engines and site search (`seo.noIndex`), such as a
 * proposal landing page.
 */
export const SEARCH_QUERY = defineQuery(/* groq */ `
  *[_type in ["page", "post", "caseStudy", "announcement"] && defined(slug.current) && seo.noIndex != true]{
    _id,
    _type,
    title,
    "href": ${DOCUMENT_HREF_GROQ},
    "excerpt": coalesce(excerpt, summary),
    "seoDescription": seo.description,
    "mainImageCaption": mainImage.caption,
    "body": body[] ${searchRichTextFragment},
    "blocks": pageBuilder[enabled != false]{
      _type == "reference" => { "global": true, ...@->block[enabled != false][0] ${searchBlockFragment} },
      _type != "reference" => ${searchBlockFragment}
    }
  }
`)

/**
 * Whether anything search can find has changed: how many pages, posts and global blocks there are, and when the
 * newest change was. A few bytes, so search can check it every minute and reload everything only when it
 * differs. Covers deletions (the count drops) as well as edits. Keep its types in step with SEARCH_QUERY's, plus
 * global blocks (a test checks).
 */
export const SEARCH_STAMP_QUERY = defineQuery(/* groq */ `{
  "count": count(*[_type in ["page", "post", "caseStudy", "announcement", "globalBlock"]]),
  "updatedAt": *[_type in ["page", "post", "caseStudy", "announcement", "globalBlock"]] | order(_updatedAt desc)[0]._updatedAt
}`)
