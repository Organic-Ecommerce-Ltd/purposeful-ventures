/** The documents `npm run seed` imports, so tests can run the site's queries against real-looking content. */
export function buildDocuments(): Array<{_id: string; _type: string; [field: string]: unknown}>
