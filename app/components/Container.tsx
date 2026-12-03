import type {ComponentProps, ElementType} from 'react'
import {CONTAINER_CLASSES} from '~/lib/layout'

type ContainerProps = ComponentProps<'div'> & {
  /** The element to render. Defaults to a `div`. */
  as?: ElementType
}

/**
 * The page container every section lines up with. Its measurements live in app/lib/layout.ts, which image
 * `sizes` are derived from too.
 */
export function Container({as: Tag = 'div', className = '', ...props}: ContainerProps) {
  return <Tag {...props} className={`${CONTAINER_CLASSES} ${className}`.trim()} />
}
