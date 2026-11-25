import type {ComponentProps, ElementType} from 'react'
import {CONTAINER_CLASSES} from '~/lib/layout'

type ContainerProps = ComponentProps<'div'> & {
  /** The element to render. Defaults to a `div`. */
  as?: ElementType
}

/**
 * The page container: content centred, 1152px wide at most, with a gutter either side. Everything on a
 * page lines up with it (the header, the footer, every section). Its measurements are stated once, in
 * app/lib/layout.ts, which is also where image `sizes` come from, so images know how wide they are.
 */
export function Container({as: Tag = 'div', className = '', ...props}: ContainerProps) {
  return <Tag {...props} className={`${CONTAINER_CLASSES} ${className}`.trim()} />
}
