import type {ExistingRedirect, RedirectDocument} from '../sanity/redirects'

/** The rows of a CSV (comma, tab or semicolon separated), each a list of trimmed cells. */
export function parseCsv(text: string): string[][]

export interface ImportRecord {
  /** The row's number in the spreadsheet. */
  row: number
  from: string
  to: string
  permanent: string
}
/** The redirects in a CSV's rows. Throws if the first row is a header without "from" and "to". */
export function readRecords(rows: string[][]): ImportRecord[]

export interface ImportPlan {
  rows: number
  create: RedirectDocument[]
  replace: RedirectDocument[]
  /** Rows that already exist exactly like this. */
  same: number[]
  /** Rows whose address already redirects somewhere else, or has an unpublished draft. */
  blocked: Array<{row: number; from: string; draft: boolean; goesTo: string}>
  invalid: Array<{row: number; from: string; problems: string[]}>
  warnings: Array<{row: number; text: string}>
}
export function planImport(options: {
  records: ImportRecord[]
  /** Published pages and posts, with their addresses. */
  pages: Array<{_id: string; href: string}>
  existing: ExistingRedirect[]
  update?: boolean
  /** An origin whose addresses are read as this site's own paths. */
  site?: string
}): ImportPlan
/** The report an import prints, as lines. */
export function describeImport(plan: ImportPlan, options: {apply: boolean; update?: boolean}): string[]
