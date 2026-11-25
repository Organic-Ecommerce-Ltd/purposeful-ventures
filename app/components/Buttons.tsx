import type {ComponentProps} from 'react'
import {BUTTON_STYLES, pickOption, type ButtonStyle} from '../../sanity/richTextOptions'
import type {ButtonValue} from '~/lib/sanity/links'
import {SmartLink} from './SmartLink'

/**
 * How each button style looks, light or dark (inside a section with `data-tone="dark"`). Typed by the vocabulary
 * (BUTTON_STYLES), so none can be missed. Use it for anything that should look like a button.
 */
const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 border px-5 py-2.5 text-sm font-semibold no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current'
export const BUTTON_CLASSES: Record<ButtonStyle, string> = {
  primary: `${BASE} border-foreground bg-foreground text-background hover:border-muted hover:bg-muted in-data-[tone=dark]:border-background in-data-[tone=dark]:bg-background in-data-[tone=dark]:text-foreground in-data-[tone=dark]:hover:bg-surface-strong`,
  secondary: `${BASE} border-foreground text-foreground hover:bg-surface-strong in-data-[tone=dark]:border-background in-data-[tone=dark]:text-background in-data-[tone=dark]:hover:bg-background/15`,
}

/**
 * One button: a link (anything a link can point to) with a label, in one of the button styles
 * (BUTTON_STYLES in sanity/richTextOptions.ts). Query it with `buttonFragment`.
 */
export function Button({button, className = ''}: {button: ButtonValue; className?: string}) {
  const style = pickOption(BUTTON_STYLES, button.style, 'primary')
  return (
    <SmartLink link={button.link} data-button={style} className={`${BUTTON_CLASSES[style]} ${className}`.trim()}>
      {button.label}
    </SmartLink>
  )
}

type ButtonsProps = Omit<ComponentProps<'div'>, 'children'> & {
  /** As `buttons[]{ ${buttonFragment} }` returns them. */
  buttons: ReadonlyArray<ButtonValue> | null | undefined
}

/**
 * Buttons side by side, stacked full width on phones (the wireframes' heroes and banners). Renders nothing
 * without any. Extra props go to the row (`className` for spacing or `justify-center`, `data-sanity`).
 */
export function Buttons({buttons, className = '', ...props}: ButtonsProps) {
  if (!buttons?.length) return null
  return (
    <div
      {...props}
      className={`flex flex-wrap items-center gap-3 max-sm:flex-col max-sm:items-stretch ${className}`.trim()}
    >
      {buttons.map((button, index) => (
        <Button key={button._key ?? index} button={button} />
      ))}
    </div>
  )
}
