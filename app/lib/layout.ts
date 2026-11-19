/**
 * The page's measurements, stated once. The container and the text column are set with Tailwind
 * classes, which are the truth; everything that needs to know how wide something is (an image's
 * `sizes`, so the browser downloads the right file) is DERIVED from those classes here, so the two
 * can't drift apart. They used to: inline images were told they were a 736px text column while
 * they filled the whole 1456px container, so desktop browsers fetched an image half the width needed.
 *
 *  - <Container> (app/components/Container.tsx) wraps page content in CONTAINER_CLASSES.
 *  - RichText gives an image PROSE_CLASSES when it is asked for the `prose` layout.
 *  - app/lib/sanity/image.ts builds `sizes` from the numbers below.
 *
 * The class strings must stay written out in full, here, for Tailwind to find them. The `max-width` of
 * running text in app.css (`.prose-editorial > :is(p, ul)`) is the one more place the prose width
 * appears; tests/layout.test.ts checks it matches.
 */

/** Tailwind's default breakpoints, which this site uses. */
export const BREAKPOINTS = {sm: 640, md: 768, lg: 1024, xl: 1280} as const
export type Breakpoint = keyof typeof BREAKPOINTS

/** The page container: centred, as wide as 96rem, with a gutter either side. */
export const CONTAINER_CLASSES = 'mx-auto w-full max-w-384 px-5 md:px-10'

/** A text column: the measure of running text. */
export const PROSE_CLASSES = 'max-w-184'

/** Tailwind's spacing scale: one step is 0.25rem, which is 4px. */
const STEP_PX = 4

function pixelsOf(classes: string, utility: string): number {
  const steps = new RegExp(`(?:^|\\s)${utility}-(\\d+)(?:\\s|$)`).exec(classes)?.[1]
  if (!steps) throw new Error(`layout.ts: expected "${utility}-<number>" in "${classes}"`)
  return Number(steps) * STEP_PX
}

/** The container's widest, in px: 1536. It reaches this at a viewport this wide. */
export const CONTAINER_WIDTH = pixelsOf(CONTAINER_CLASSES, 'max-w')

/** Space either side of the container's content, in px: below `md`, and from `md` up. */
export const GUTTER = {
  base: pixelsOf(CONTAINER_CLASSES, 'px'),
  md: pixelsOf(CONTAINER_CLASSES, 'md:px'),
} as const

/** The container's content at its widest, in px: 1456. */
export const CONTENT_WIDTH = CONTAINER_WIDTH - 2 * GUTTER.md

/** The text column's width, in px: 736 (46rem). */
export const PROSE_WIDTH = pixelsOf(PROSE_CLASSES, 'max-w')
