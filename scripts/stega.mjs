/**
 * The invisible characters @vercel/stega emits. Like its own detector, only runs of four or more count, so a
 * lone one (a zero-width joiner in an emoji, say) is not flagged.
 */
const CHARACTERS = '\\u200B-\\u200D\\u2060-\\u2063\\uFEFF\\u{1D173}-\\u{1D17A}'

/** Four or more stega characters in a row: stega is present. */
export const STEGA_RUN = new RegExp(`[${CHARACTERS}]{4,}`, 'u')

/** Every stega character (to remove them, so a snippet of text can be shown readably). */
export const STEGA_CHARACTERS = new RegExp(`[${CHARACTERS}]`, 'gu')
