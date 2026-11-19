/**
 * What stega looks like: the invisible characters Sanity adds to strings in draft mode so text can be
 * clicked to edit. Shared by `npm run check:stega` and the tests, so both mean the same thing by it.
 *
 * These are the characters @vercel/stega emits. Its own detector looks for runs of four or more, so single
 * characters (a legitimate zero-width joiner in an emoji, say) are not flagged.
 */
const CHARACTERS = '\\u200B-\\u200D\\u2060-\\u2063\\uFEFF\\u{1D173}-\\u{1D17A}'

/** Four or more stega characters in a row: stega is present. */
export const STEGA_RUN = new RegExp(`[${CHARACTERS}]{4,}`, 'u')

/** Every stega character (to remove them, so a snippet of text can be shown readably). */
export const STEGA_CHARACTERS = new RegExp(`[${CHARACTERS}]`, 'gu')
