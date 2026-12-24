/** Types for clean-demo.mjs (plain JavaScript, so Node can run it directly). */
export interface DemoDocument {
  _id: string
  _type: string
  /** Every document that refers to it, drafts included. */
  usedBy: Array<{_id: string; _type: string; title?: string | null}>
  [field: string]: unknown
}

export interface CleanUpPlan {
  remove: DemoDocument[]
  keep: Array<{document: DemoDocument; reason: string}>
}
export function planCleanUp(options: {
  /** Every `demo-` document in the dataset, drafts included. */
  documents: DemoDocument[]
  /** What `npm run seed:blocks` makes. */
  seed: Array<{_id: string; [field: string]: unknown}>
}): CleanUpPlan
/** The list the command prints, as lines. */
export function describeCleanUp(plan: CleanUpPlan, options: {apply: boolean}): string[]
