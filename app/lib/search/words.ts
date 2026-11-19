/**
 * How search reads words: shared by the index (index.server.ts) and the passages it shows (snippet.ts), so what
 * is highlighted is what matched. Browser-safe and dependency-free.
 */

/** A word as search compares it: lower case, without accents or invisible format characters ("Café" is "cafe"). */
export const normalizeWord = (word: string) =>
  word
    .normalize('NFKD')
    .replace(/[\p{M}\p{Cf}]/gu, '')
    .toLowerCase()

/** Words that don't have to match when a search has other words: "what is beacon" finds Beacon. */
export const STOP_WORDS = new Set(
  'a an and are as at be but by can do does for from had has have how i if in into is it its me my of on or our so than that the their them then there these they this to us was we were what when where which who why will with you your'.split(
    ' ',
  ),
)

const PLURAL_EXCEPTIONS = new Set(['news', 'series', 'species'])

/**
 * A plural as its singular, by Harman's light "S-stemmer", for words of four letters or more: "charities" is
 * "charity", "classes" is "class", "days" is "day". It only removes plural endings, so it never merges words
 * that merely look alike, and applying it twice changes nothing.
 */
export function singular(word: string) {
  if (word.length < 4 || PLURAL_EXCEPTIONS.has(word) || !/\p{L}$/u.test(word)) return word
  if (word.endsWith('ies') && !word.endsWith('eies') && !word.endsWith('aies')) return `${word.slice(0, -3)}y`
  if (/(?:ch|sh|x|ss)es$/.test(word)) return word.slice(0, -2)
  if (word.endsWith('es') && !/[aeo]es$/.test(word)) return word.slice(0, -1)
  if (word.endsWith('s') && !word.endsWith('us') && !word.endsWith('ss')) return word.slice(0, -1)
  return word
}

/** A word in the form the index holds it: normalised, plurals folded. Null for anything without a letter or digit. */
export function searchForm(word: string): string | null {
  const normalized = normalizeWord(word)
  return /[\p{L}\p{N}]/u.test(normalized) ? singular(normalized) : null
}

/**
 * The words of `text`, as people write them:
 * - a possessive is the word ("St Mary's" is St Mary);
 * - short "X&Y" names are one word ("R&D" is rd, "Q&A" is qa);
 * - punctuation and symbols separate words ("£5m" is 5m, "and/or" is two words).
 * At index time (`forIndex`), a document's words also include its hyphenated compounds whole ("multi-year" as
 * "multiyear"), thousands without commas ("150,000" as "150000") and the parts of CamelCase names ("EdTech" as
 * "ed" and "tech"), so a search finds them however they are typed.
 */
export function tokenize(text: string, forIndex = false): string[] {
  const prepared = text
    .replace(/(\p{L})['’ʼ]s(?![\p{L}\p{N}])/gu, '$1')
    .replace(/(?<![\p{L}\p{N}])(\p{L}{1,3})&(\p{L}{1,3})(?![\p{L}\p{N}])/gu, '$1$2')
  const words: string[] = []
  for (const chunk of prepared.split(/[\s\p{Z}]+/u)) {
    const parts = chunk.split(/[\p{P}\p{S}]+/u).filter(Boolean)
    words.push(...parts)
    if (!forIndex) continue
    const core = chunk.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, '')
    if (parts.length > 1 && /^[\p{L}\p{N}]+(?:[-‐‑–/][\p{L}\p{N}]+)+$/u.test(core)) words.push(parts.join(''))
    if (/^\d{1,3}(?:,\d{3})+$/.test(core)) words.push(core.replace(/,/g, ''))
    for (const part of parts) {
      const camel = part.split(/(?<=\p{Ll})(?=\p{Lu})/u)
      if (camel.length > 1) words.push(...camel)
    }
  }
  return words
}
