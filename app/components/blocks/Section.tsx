import {stegaClean} from '@sanity/client/stega'
import type {ComponentProps} from 'react'
import {BACKGROUNDS, pickOption, SPACINGS, type Background, type Spacing} from '../../../sanity/richTextOptions'

/** A block's `settings`, as `sectionSettingsFragment` returns them. */
export interface SectionSettingsValue {
  background?: string | null
  spacing?: string | null
  anchorId?: string | null
}

/** Written out in full so Tailwind sees them. */
const BACKGROUND_CLASSES: Record<Background, string> = {
  white: 'bg-background text-foreground',
  light: 'bg-surface text-foreground',
  dark: 'bg-foreground text-background',
}

const SPACING_CLASSES: Record<Spacing, string> = {
  default: 'py-16 md:py-24',
  compact: 'py-10 md:py-14',
  none: '',
}

type SectionProps = Omit<ComponentProps<'section'>, 'id'> & {
  settings: SectionSettingsValue | null | undefined
  /** The background when the editor hasn't chosen one (a CTA banner is dark). */
  defaultBackground?: Background
}

/**
 * A block's outer box: its background, the space above and below, and its anchor. Every block renders inside one,
 * with `dataSanity()` on it (pass it as `data-sanity`). A dark background sets `data-tone="dark"`, which rich
 * text and buttons follow.
 */
export function Section({settings, defaultBackground = 'white', className = '', children, ...props}: SectionProps) {
  const background = pickOption(BACKGROUNDS, clean(settings?.background), defaultBackground)
  const spacing = pickOption(SPACINGS, clean(settings?.spacing), 'default')
  const anchor = clean(settings?.anchorId)
  return (
    <section
      {...props}
      id={anchor || undefined}
      data-tone={background === 'dark' ? 'dark' : 'light'}
      className={`${BACKGROUND_CLASSES[background]} ${SPACING_CLASSES[spacing]} ${anchor ? 'scroll-mt-24' : ''} ${className}`.trim()}
    >
      {children}
    </section>
  )
}

const clean = (value: string | null | undefined) => (value ? stegaClean(value) : value)

/** The heading level a block's text starts at: the first block on a page holds the page's `<h1>`. */
export const headingLevelAt = (index: number) => (index === 0 ? 1 : 2)
