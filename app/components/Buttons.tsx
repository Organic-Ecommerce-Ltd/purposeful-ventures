import type {ComponentProps} from 'react'
import {BUTTON_STYLES, pickOption} from '../../sanity/richTextOptions'
import type {ButtonValue} from '~/lib/sanity/links'
import {SmartLink} from './SmartLink'

/**
 * One button: a link (anything a link can point to) with a label, in one of the button styles
 * (BUTTON_STYLES in sanity/richTextOptions.ts). Query it with `buttonFragment`.
 */
export function Button({button, className = ''}: {button: ButtonValue; className?: string}) {
  const style = pickOption(BUTTON_STYLES, button.style, 'primary')
  return (
    <SmartLink link={button.link} className={`rt-button rt-button-${style} ${className}`.trim()}>
      {button.label}
    </SmartLink>
  )
}

type ButtonsProps = Omit<ComponentProps<'div'>, 'children'> & {
  /** As `buttons[]{ ${buttonFragment} }` returns them. */
  buttons: ReadonlyArray<ButtonValue> | null | undefined
}

/**
 * Buttons side by side, wrapping onto more lines when there isn't room. Renders nothing without any.
 * Extra props go to the row (`className` for spacing, `data-sanity` for click-to-edit).
 */
export function Buttons({buttons, className = '', ...props}: ButtonsProps) {
  if (!buttons?.length) return null
  return (
    <div {...props} className={`flex flex-wrap items-center gap-3 ${className}`.trim()}>
      {buttons.map((button, index) => (
        <Button key={button._key ?? index} button={button} />
      ))}
    </div>
  )
}
