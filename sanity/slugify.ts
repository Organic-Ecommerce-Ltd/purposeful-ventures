/**
 * The one slug rule, for page slugs, heading anchors and image filenames: "Café & Co" -> "cafe-and-co".
 * Free of imports so it loads in Node, the browser and the Studio.
 */
/** Letters that have no accent to strip, spelled out the way people expect: "Straße" -> "strasse". */
const LETTERS: Record<string, string> = {ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ð: 'd', þ: 'th', ł: 'l', đ: 'd', ı: 'i'}

export function slugify(text: string, maxLength = 80): string {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[ßæœøðþłđı]/g, (letter) => LETTERS[letter])
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '')
}
