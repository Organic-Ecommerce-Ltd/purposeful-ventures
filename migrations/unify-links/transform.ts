/**
 * Moves content from the old link shapes to the one `link` type (sanity/schemaTypes/objects/link.ts):
 *
 *  - a link to a page (`linkType: 'page'`, `page`) becomes a link to a page or post (`'internal'`, `internal`)
 *  - rich text's two annotations become one `link` annotation: "Link" (`href`, `blank`) becomes an address,
 *    "Link to a page or post" (`internalLink`, `reference`) an internal link; their old styles map to the
 *    new ones (text: underline; arrow and button: bold)
 *  - a button's own "open in a new tab" moves into its link
 *  - single Button blocks in rich text become Buttons groups, neighbours sharing one, side by side
 *
 * Pure, so it is tested on its own (tests/migrations.test.ts), and running it twice changes nothing.
 */

type Json = null | boolean | number | string | Json[] | {[key: string]: Json}
type JsonObject = {[key: string]: Json}

const isObject = (value: Json | undefined): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const NEW_STYLES: Record<string, string> = {text: 'underline', arrow: 'bold', button: 'bold'}
const withStyle = (style: Json | undefined): JsonObject =>
  typeof style === 'string' && NEW_STYLES[style] ? {style: NEW_STYLES[style]} : {}

function migrateObject(object: JsonObject): JsonObject {
  const {_type} = object

  if (_type === 'internalLink') {
    return {
      ...(object._key ? {_key: object._key} : ({} as JsonObject)),
      _type: 'link',
      linkType: 'internal',
      internal: object.reference ?? null,
      ...withStyle(object.style),
    }
  }

  if (_type === 'link' && 'href' in object) {
    return {
      ...(object._key ? {_key: object._key} : ({} as JsonObject)),
      _type: 'link',
      linkType: 'url',
      url: object.href,
      ...(object.blank === true ? {newTab: true} : {}),
      ...withStyle(object.style),
    }
  }

  if (_type === 'link' && (object.linkType === 'page' || (!object.linkType && 'page' in object))) {
    const {page, ...rest} = object
    return {...rest, linkType: 'internal', ...(page ? {internal: page} : {})}
  }

  if (_type === 'button' && 'newTab' in object) {
    const {newTab, ...rest} = object
    return newTab === true && isObject(rest.link) ? {...rest, link: {...rest.link, newTab: true}} : rest
  }

  return object
}

/** Neighbouring Button blocks in a rich text array become one Buttons group. */
function groupButtons(items: Json[]): Json[] {
  const out: Json[] = []
  for (const item of items) {
    if (isObject(item) && item._type === 'button') {
      const previous = out.at(-1)
      if (isObject(previous) && previous._type === 'buttonGroup' && previous._migrated === true) {
        ;(previous.buttons as Json[]).push(item)
      } else {
        out.push({_type: 'buttonGroup', _key: `${item._key ?? 'buttons'}-group`, buttons: [item], _migrated: true})
      }
    } else out.push(item)
  }
  return out.map((item) => {
    if (!isObject(item) || item._migrated !== true) return item
    const {_migrated, ...group} = item
    return group
  })
}

function migrateValue(value: Json, inButtonGroup: boolean): Json {
  if (Array.isArray(value)) {
    const items = value.map((item) => migrateValue(item, false))
    return inButtonGroup ? items : groupButtons(items)
  }
  if (!isObject(value)) return value
  const children = Object.fromEntries(
    Object.entries(value).map(([key, child]) => [
      key,
      migrateValue(child, value._type === 'buttonGroup' && key === 'buttons'),
    ]),
  )
  return migrateObject(children)
}

/** A document, or any value in one, in the new shapes. */
export function migrateLinks<T>(value: T): T {
  return migrateValue(value as Json, false) as T
}
