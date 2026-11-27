import {readFileSync, readdirSync, statSync} from 'node:fs'
import {join} from 'node:path'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {describe, expect, it} from 'vitest'
import {Container} from '../app/components/Container'
import {RichText} from '../app/components/RichText'
import {SanityImage} from '../app/components/SanityImage'
import {CONTAINER_CLASSES, CONTAINER_WIDTH, CONTENT_WIDTH, GUTTER, PROSE_CLASSES, PROSE_WIDTH} from '../app/lib/layout'
import {IMAGE_LAYOUTS, resolveSizes, type SanityImageData} from '../app/lib/sanity/image'

const image: SanityImageData = {
  asset: {_id: 'image-abc123-2400x1600-jpg', metadata: {lqip: null, dimensions: {width: 2400, height: 1600}}},
  alt: 'Pupils in a science lab',
}

describe('the page’s measurements', () => {
  it('are read from the classes that set them', () => {
    expect(CONTAINER_WIDTH).toBe(1280) // max-w-7xl: Tailwind's named container size
    expect(GUTTER).toEqual({base: 20, md: 40}) // px-5, md:px-10
    expect(CONTENT_WIDTH).toBe(1200)
    expect(PROSE_WIDTH).toBe(768) // max-w-3xl
  })

  it('are written out once: no other file spells the container classes', () => {
    const offenders: string[] = []
    const walk = (directory: string) => {
      for (const entry of readdirSync(directory)) {
        const path = join(directory, entry)
        if (statSync(path).isDirectory()) walk(path)
        else if (
          /\.(tsx?|css)$/.test(path) &&
          path !== 'app/lib/layout.ts' &&
          /max-w-308/.test(readFileSync(path, 'utf8'))
        ) {
          offenders.push(path)
        }
      }
    }
    walk('app')
    expect(offenders).toEqual([])
  })
})

describe('image layouts', () => {
  it('describe the container exactly: 1200px of content from 1280px, less the gutters below', () => {
    expect(IMAGE_LAYOUTS.container).toBe(
      '(min-width: 1280px) 1200px, (min-width: 768px) calc(100vw - 80px), calc(100vw - 40px)',
    )
  })

  it('describe the text column: 768px, once there is room for it', () => {
    expect(IMAGE_LAYOUTS.prose).toBe(
      '(min-width: 848px) 768px, (min-width: 768px) calc(100vw - 80px), calc(100vw - 40px)',
    )
  })

  it('divide the container for columns', () => {
    expect(IMAGE_LAYOUTS.half).toContain('(min-width: 1280px) 600px')
    expect(IMAGE_LAYOUTS.half).toContain('calc((100vw - 80px) / 2)')
    expect(IMAGE_LAYOUTS.third).toContain('(min-width: 1280px) 400px')
    expect(IMAGE_LAYOUTS.quarter).toContain('(min-width: 1280px) 300px')
    // Stacked below md, so a column is the whole width there.
    expect(IMAGE_LAYOUTS.half.endsWith('calc(100vw - 40px)')).toBe(true)
  })

  it('give a fixed-size image its own width', () => {
    expect(resolveSizes({width: 96})).toBe('96px')
    expect(resolveSizes('full')).toBe('100vw')
  })
})

describe('<Container>', () => {
  it('wraps content in the container classes, and passes the rest through', () => {
    const html = renderToStaticMarkup(
      createElement(Container, {as: 'section', className: 'py-8', 'aria-label': 'x'}, 'hi'),
    )
    expect(html).toBe(`<section aria-label="x" class="${CONTAINER_CLASSES} py-8">hi</section>`)
  })
})

describe('inline images in rich text', () => {
  const withImage = [{_type: 'media' as const, _key: 'i1', kind: 'image', image}]
  const sizesOf = (html: string) => /sizes="([^"]*)"/.exec(html)?.[1]
  const sizesAttribute = (layout: keyof typeof IMAGE_LAYOUTS) => resolveSizes(layout).replaceAll('&', '&amp;')

  it('are told the width they are displayed at: the container, not a 768px column', () => {
    // An old bug: they filled the container but were told the column's width, so a wide screen
    // downloaded an image half as wide as it needed.
    const html = renderToStaticMarkup(createElement(RichText, {value: withImage}))
    expect(sizesOf(html)).toBe(sizesAttribute('container'))
    expect(html).toContain('1200px')
    // 768px is also the md breakpoint, so look for it as the width an image is told it is shown at.
    expect(html).not.toContain(') 768px')
  })

  it('are told the column’s width when the text is a column', () => {
    const html = renderToStaticMarkup(createElement(RichText, {value: withImage, imageLayout: 'prose'}))
    expect(sizesOf(html)).toBe(sizesAttribute('prose'))
  })
})

describe('<SanityImage>', () => {
  it('takes a layout, so `sizes` is right without hand-writing media queries', () => {
    const html = renderToStaticMarkup(createElement(SanityImage, {image, layout: 'container'}))
    expect(html).toContain(`sizes="${resolveSizes('container')}"`)
    expect(html).toContain('srcSet=')
  })
})
