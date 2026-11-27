/**
 * Where a field sits, for Studio rules that depend on it: whether it is inside the half of a `media` its kind hides,
 * or inside a block of some type. Studio passes `hidden` callbacks and validation rules the field's `path` and the
 * whole `document`; these read the document along the path.
 */

type Segment = string | number | {_key: string} | [number, number]

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** The value at a path in a document: names, array positions, and `{_key}` for array items. */
function valueAt(document: unknown, path: readonly unknown[]): unknown {
  let value = document
  for (const segment of path as readonly Segment[]) {
    if (typeof segment === 'string') value = isObject(value) ? value[segment] : undefined
    else if (typeof segment === 'number') value = Array.isArray(value) ? value[segment] : undefined
    else if (isObject(segment) && '_key' in segment) {
      value = Array.isArray(value) ? value.find((item) => isObject(item) && item._key === segment._key) : undefined
    } else value = undefined
    if (value === undefined) return undefined
  }
  return value
}

/**
 * True when the path runs through the half of a `media` that its kind hides: its image while it is a video, or its
 * video while it is an image. The editor can't see what's there, so it mustn't stop them publishing.
 */
export function isInHiddenMediaPart(path: readonly unknown[] = [], document: unknown): boolean {
  return path.some((segment, index) => {
    if (segment !== 'image' && segment !== 'video') return false
    const parent = valueAt(document, path.slice(0, index))
    return isObject(parent) && parent._type === 'media' && (parent.kind ?? 'image') !== segment
  })
}

/** True when the path runs through a block (or any object) of this type, such as the hero. */
export function isInsideType(path: readonly unknown[] = [], document: unknown, type: string): boolean {
  return path.some((_, index) => {
    const value = valueAt(document, path.slice(0, index))
    return isObject(value) && value._type === type
  })
}
