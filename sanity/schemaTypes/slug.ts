import {getPublishedId, type SlugIsUniqueValidator, type SlugValidationContext} from 'sanity'
import {defineField} from 'sanity'
import {PageSlugInput} from '../components/PageSlugInput'
import {MAX_SLUG_LENGTH, RESERVED_ROOT_SLUGS, SLUG_SEGMENT, slugifySegment} from '../pagePaths'
import {API_VERSION} from '../siteConfig'

type ParentRef = {_ref?: string} | undefined

/**
 * Slugs must be unique among SIBLINGS (pages with the same parent), not site-wide:
 * /portfolio/overview and /the-tech/overview can both exist.
 */
const isUniqueAmongSiblings: SlugIsUniqueValidator = async (slug, context: SlugValidationContext) => {
  const {document, getClient} = context
  const id = getPublishedId(document?._id ?? '')
  const parent = (document?.parent as ParentRef)?._ref ?? null

  const clash = await getClient({apiVersion: API_VERSION}).fetch<boolean>(
    `defined(*[
      _type == "page"
      && !(_id in [$id, "drafts." + $id])
      && slug.current == $slug
      && parent._ref == $parent
    ][0]._id)`,
    {id, slug, parent},
  )
  return !clash
}

/**
 * The page slug: the LAST part of the URL. Where the page sits is decided by its `parent`;
 * the Studio shows the resulting full URL under the field (PageSlugInput).
 */
export const pageSlugField = defineField({
  name: 'slug',
  type: 'slug',
  description:
    'The last part of this page’s URL, e.g. “case-studies”. To nest a page, choose a parent page above. Use “home” (with no parent) for the homepage.',
  options: {
    source: 'title',
    maxLength: MAX_SLUG_LENGTH,
    slugify: slugifySegment,
    isUnique: isUniqueAmongSiblings,
  },
  components: {input: PageSlugInput},
  validation: (rule) =>
    rule.required().custom((value, context) => {
      const current = value?.current
      if (!current) return true
      if (!SLUG_SEGMENT.test(current)) {
        return 'Use lowercase letters, numbers and single dashes. To nest a page, pick a parent instead of typing “/”.'
      }
      const isTopLevel = !(context.document?.parent as ParentRef)?._ref
      if (isTopLevel && RESERVED_ROOT_SLUGS.includes(current)) {
        return `“${current}” is used by the app. Choose a different slug, or nest this page under a parent.`
      }
      return true
    }),
})

/** A post's, case study's or announcement's slug: one URL segment, made by the same rule as page slugs. */
export const postSlugField = defineField({
  name: 'slug',
  type: 'slug',
  options: {source: 'title', maxLength: MAX_SLUG_LENGTH, slugify: slugifySegment},
  validation: (rule) =>
    rule
      .required()
      .custom((value) =>
        !value?.current || SLUG_SEGMENT.test(value.current)
          ? true
          : 'Use lowercase letters, numbers and single dashes.',
      ),
})
