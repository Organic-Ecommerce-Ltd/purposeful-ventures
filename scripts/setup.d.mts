/** `.env` text with missing or empty keys filled in; values already set are kept. */
export function mergeEnv(text: string, values: Record<string, string | undefined>): string
