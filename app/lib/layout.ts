/**
 * Page widths, stated once as Tailwind classes; widths (image `sizes`) are derived from them so the two can't drift.
 * Keep the class strings written out in full, so Tailwind finds them.
 */

/** Tailwind's default breakpoints, which this site uses. */
export const BREAKPOINTS = {sm: 640, md: 768, lg: 1024, xl: 1280} as const
export type Breakpoint = keyof typeof BREAKPOINTS

/** The page container: centred, Tailwind's `max-w-7xl` (1280px) at most, with a gutter either side. */
export const CONTAINER_CLASSES = 'mx-auto w-full max-w-7xl px-5 md:px-10'

/** A text column: Tailwind's `max-w-3xl` (768px). */
export const PROSE_CLASSES = 'max-w-3xl'

/** Tailwind's spacing scale: one step is 0.25rem, which is 4px. */
const STEP_PX = 4

/** Tailwind's named container sizes (`max-w-3xl` and so on), in px. */
const CONTAINER_SIZES: Record<string, number> = {
  '3xs': 256,
  '2xs': 288,
  xs: 320,
  sm: 384,
  md: 448,
  lg: 512,
  xl: 576,
  '2xl': 672,
  '3xl': 768,
  '4xl': 896,
  '5xl': 1024,
  '6xl': 1152,
  '7xl': 1280,
}

/** The px a class sets: a spacing step (`px-5`) or a named container size (`max-w-7xl`). */
function pixelsOf(classes: string, utility: string): number {
  const value = new RegExp(`(?:^|\\s)${utility}-([\\w.]+)(?:\\s|$)`).exec(classes)?.[1]
  if (value && /^\d+$/.test(value)) return Number(value) * STEP_PX
  if (value && value in CONTAINER_SIZES) return CONTAINER_SIZES[value]
  throw new Error(`layout.ts: expected "${utility}-<step or size>" in "${classes}"`)
}

/** The container's widest, in px: 1280. It reaches this at a viewport this wide. */
export const CONTAINER_WIDTH = pixelsOf(CONTAINER_CLASSES, 'max-w')

/** Space either side of the container's content, in px: below `md`, and from `md` up. */
export const GUTTER = {
  base: pixelsOf(CONTAINER_CLASSES, 'px'),
  md: pixelsOf(CONTAINER_CLASSES, 'md:px'),
} as const

/** The container's content at its widest, in px: 1200. */
export const CONTENT_WIDTH = CONTAINER_WIDTH - 2 * GUTTER.md

/** The text column's width, in px: 768. */
export const PROSE_WIDTH = pixelsOf(PROSE_CLASSES, 'max-w')
