/**
 * Moves rich text to the wireframes' vocabulary (sanity/richTextOptions.ts), keeping every word:
 *
 *  - an image between paragraphs (`imageWithAlt`) becomes `media` (kind image), its caption moving to the media
 *  - a video becomes `media` (kind embed), keeping its link, title and caption
 *  - a pull quote becomes a `quote` (attribution -> name)
 *  - a callout becomes its paragraphs, its title as a bold first line
 *  - a divider goes
 *  - the Quote style becomes normal text, and a checklist a bullet list
 *  - marks that are gone (strikethrough, code, superscript, subscript, highlight, serif italic, caps) and colours
 *    are taken off the words; links lose their underline-or-bold style
 *  - an outline button becomes a secondary button
 *
 * Pure, so it is tested on its own (tests/migrations.test.ts), and running it twice changes nothing.
 */

// Content Lake data: loosely shaped, so it is read defensively.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type JsonObject = {[key: string]: any}
type Json = unknown

const isObject = (value: Json): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const KEPT_DECORATORS = new Set(['strong', 'em', 'underline'])

function migrateBlock(block: JsonObject): JsonObject {
  const markDefs = (Array.isArray(block.markDefs) ? block.markDefs : []).filter(isObject)
  const keptDefs = markDefs
    .filter((def) => def._type === 'link')
    .map((def) => {
      const {style: _style, ...rest} = def
      return rest
    })
  const keptKeys = new Set(keptDefs.map((def) => def._key))
  const children = (Array.isArray(block.children) ? block.children : []).map((child) => {
    if (!isObject(child) || !Array.isArray(child.marks)) return child
    return {
      ...child,
      marks: child.marks.filter(
        (mark) => typeof mark === 'string' && (KEPT_DECORATORS.has(mark) || keptKeys.has(mark)),
      ),
    }
  })
  return {
    ...block,
    ...(block.style === 'blockquote' ? {style: 'normal'} : {}),
    ...(block.listItem === 'check' ? {listItem: 'bullet'} : {}),
    markDefs: keptDefs,
    children,
  }
}

/** One rich text member, as the members it becomes (none, one or several). */
function migrateMember(member: JsonObject): JsonObject[] {
  const key = typeof member._key === 'string' ? member._key : undefined
  const withKey = key ? {_key: key} : {}
  switch (member._type) {
    case 'block':
      return [migrateBlock(member)]
    case 'imageWithAlt': {
      const {_type, _key, caption, ...image} = member
      return [
        {
          ...withKey,
          _type: 'media',
          kind: 'image',
          image: {_type: 'imageWithAlt', ...image},
          ...(caption ? {caption} : {}),
        },
      ]
    }
    case 'video':
      return [
        {
          ...withKey,
          _type: 'media',
          kind: 'embed',
          ...(member.url ? {url: member.url} : {}),
          ...(member.title ? {title: member.title} : {}),
          ...(member.caption ? {caption: member.caption} : {}),
        },
      ]
    case 'pullQuote':
      return [
        {
          ...withKey,
          _type: 'quote',
          ...(member.quote ? {quote: member.quote} : {}),
          ...(member.attribution ? {name: member.attribution} : {}),
          ...(member.role ? {role: member.role} : {}),
        },
      ]
    case 'callout': {
      const body = (Array.isArray(member.body) ? member.body : []).filter(isObject).map(migrateBlock)
      const title =
        typeof member.title === 'string' && member.title
          ? [
              {
                _type: 'block',
                _key: `${key ?? 'callout'}-title`,
                style: 'normal',
                markDefs: [],
                children: [
                  {_type: 'span', _key: `${key ?? 'callout'}-title-text`, text: member.title, marks: ['strong']},
                ],
              },
            ]
          : []
      return [...title, ...body]
    }
    case 'divider':
      return []
    default:
      return [migrate(member) as JsonObject]
  }
}

const isRichText = (array: unknown[]) =>
  array.some(
    (item) =>
      isObject(item) &&
      ['block', 'imageWithAlt', 'video', 'pullQuote', 'callout', 'divider'].includes(item._type as string),
  )

/** Anything in a document: rich text arrays anywhere in it are moved to the new vocabulary. */
export function migrate(value: Json): Json {
  if (Array.isArray(value)) {
    if (isRichText(value)) return value.flatMap((item) => (isObject(item) ? migrateMember(item) : [item]))
    return value.map(migrate)
  }
  if (!isObject(value)) return value
  const out: JsonObject = {}
  for (const [field, child] of Object.entries(value)) out[field] = migrate(child)
  if (out._type === 'button' && out.style === 'outline') out.style = 'secondary'
  return out
}

/** A document, migrated. */
export const migrateDocument = <T extends JsonObject>(doc: T): T => migrate(doc) as T
