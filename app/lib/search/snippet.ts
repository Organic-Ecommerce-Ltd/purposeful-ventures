import type {SnippetPart} from './types'
import {normalizeWord, singular} from './words'

/**
 * Words as the index splits them: on spaces, punctuation and symbols ("£5m" is 5m, "launch🚀" is launch).
 */
const TOKEN = /[^\s\p{Z}\p{P}\p{S}]+/gu
const SPACE = /\s/
const ASCII = /^[\x00-\x7f]*$/

/** Characters of context before the passage's first match: little, so a two-line passage still shows it. */
const LEAD = 40
/** Matches weighed when choosing the passage: plenty to find a good one, and it bounds the work on a long text. */
const MAX_MATCHES = 50

interface Match {
  start: number
  end: number
  /** The word searched for that this one matched. */
  source: string
}

/**
 * The passage of `text` that best shows why it matched, about `maxLength` characters long, cut at word
 * boundaries and marked "…" where it was cut.
 *
 * `terms` are the words the index matched (each with the word searched for that it came from; a plain list
 * means each came from itself). The passage opens a little before the place where the most of the words
 * searched for appear together, longer words counting more, and exactly the matched words are highlighted, a
 * plural for its singular included. With no match, it is the opening of the text.
 */
export function snippet(
  text: string,
  terms: readonly string[] | ReadonlyMap<string, string>,
  maxLength = 160,
): SnippetPart[] {
  const sources = new Map<string, string>()
  for (const [term, source] of Array.isArray(terms) ? terms.map((term) => [term, term] as const) : terms) {
    sources.set(normalizeWord(term), normalizeWord(source))
  }
  const sourceOf = (word: string) => {
    const normalized = ASCII.test(word) ? word.toLowerCase() : normalizeWord(word)
    return sources.get(normalized) ?? sources.get(singular(normalized))
  }

  const textStart = text.search(/\S/)
  if (textStart === -1) return []
  const textEnd = text.trimEnd().length

  // Scan only as far as needed: a passage holding every word searched for can't be bettered.
  const matches: Match[] = []
  const goal = [...new Set(sources.values())].reduce((sum, source) => sum + source.length, 0)
  let first: Match | undefined
  if (sources.size) {
    const token = new RegExp(TOKEN.source, 'gu')
    for (let found = token.exec(text); found; found = token.exec(text)) {
      const source = sourceOf(found[0])
      if (source === undefined) continue
      matches.push({start: found.index, end: found.index + found[0].length, source})
      const best = bestOpening(matches, maxLength - LEAD)
      first = best.match
      if (best.score === goal || matches.length === MAX_MATCHES) break
    }
  }

  let start = textStart
  if (first && first.start - LEAD > textStart) {
    start = first.start - LEAD
    // Open at the start of a word, and never after the match (a long link has no space before it).
    if (!SPACE.test(text[start - 1])) {
      const space = text.slice(start, first.start).search(SPACE)
      start = space === -1 ? first.start : start + space + 1
    }
    while (SPACE.test(text[start])) start++
  }
  let end = Math.min(textEnd, Math.max(start + maxLength, first?.end ?? 0))
  if (end < textEnd && !SPACE.test(text[end])) {
    let space = end
    while (space > start && !SPACE.test(text[space])) space--
    if (space > (first?.end ?? start)) end = space
    // An unbroken run is cut where it must be, but never through an emoji or other two-part character.
    else if (/[\uD800-\uDBFF]/.test(text[end - 1])) end -= 1
  }

  const parts: SnippetPart[] = []
  const push = (part: string, match: boolean) => {
    if (!part) return
    const last = parts.at(-1)
    if (last && !last.match && !match) last.text += part
    else parts.push({text: part, match})
  }
  const plain = (from: number, to: number) => push(text.slice(from, to).replace(/\s+/g, ' '), false)
  push(start > textStart ? '…' : '', false)
  let cursor = start
  // Highlight every matched word in the passage, not only those weighed above.
  if (sources.size) {
    const token = new RegExp(TOKEN.source, 'gu')
    token.lastIndex = start
    for (let found = token.exec(text); found && found.index < end; found = token.exec(text)) {
      const wordEnd = found.index + found[0].length
      if (wordEnd > end || sourceOf(found[0]) === undefined) continue
      plain(cursor, found.index)
      push(found[0], true)
      cursor = wordEnd
    }
  }
  plain(cursor, end)
  if (end < textEnd) {
    // No space before the ellipsis.
    const last = parts.at(-1)
    if (last && !last.match) last.text = last.text.trimEnd()
    push('…', false)
  }
  return parts
}

/**
 * The match to open the passage at: the earliest one from which a window of `span` characters holds the most of
 * the words searched for, each counted once and weighed by its length (so "the" can't outweigh "acceleration").
 */
function bestOpening(matches: Match[], span: number): {match: Match | undefined; score: number} {
  let best: Match | undefined
  let bestScore = 0
  const counts = new Map<string, number>()
  let score = 0
  let right = 0
  const add = (match: Match) => {
    const count = counts.get(match.source) ?? 0
    if (!count) score += match.source.length
    counts.set(match.source, count + 1)
  }
  const remove = (match: Match) => {
    const count = (counts.get(match.source) ?? 1) - 1
    if (!count) score -= match.source.length
    counts.set(match.source, count)
  }
  for (let left = 0; left < matches.length; left++) {
    if (right <= left) {
      add(matches[left])
      right = left + 1
    }
    while (right < matches.length && matches[right].end - matches[left].start <= span) add(matches[right++])
    if (score > bestScore) {
      bestScore = score
      best = matches[left]
    }
    remove(matches[left])
  }
  return {match: best, score: bestScore}
}

/**
 * Which word searched for each matched word came from: itself, the longest word searched for that it starts
 * with, or (a forgiven typo) the closest one. MiniSearch reports both lists, but not how they pair up.
 */
export function termSources(terms: string[], queryTerms: string[]): Map<string, string> {
  const sources = new Map<string, string>()
  for (const term of terms) {
    const exact = queryTerms.find((query) => query === term)
    const prefix = queryTerms.filter((query) => term.startsWith(query)).sort((a, b) => b.length - a.length)[0]
    const source = exact ?? prefix ?? closest(term, queryTerms)
    if (source) sources.set(term, source)
  }
  return sources
}

function closest(term: string, queryTerms: string[]) {
  let best: string | undefined
  let bestDistance = Infinity
  for (const query of queryTerms) {
    const distance = editDistance(term, query)
    if (distance < bestDistance) {
      bestDistance = distance
      best = query
    }
  }
  return best
}

function editDistance(a: string, b: string) {
  let previous = Array.from({length: b.length + 1}, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    previous = current
  }
  return previous[b.length]
}
