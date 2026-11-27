import {readFileSync} from 'node:fs'
import {vercelStegaCombine} from '@vercel/stega'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {describe, expect, it} from 'vitest'
import {Media} from '../app/components/Media'
import {SanityImage} from '../app/components/SanityImage'
import {DraftModeProvider} from '../app/lib/sanity/draftMode'
import {STEGA_RUN} from '../scripts/stega.mjs'
import {
  frameMedia,
  imageDisplayProps,
  imageFrames,
  layoutMaxWidth,
  MOBILE_IMAGE_UNTIL,
  type ImageFrame,
  type SanityImageData,
} from '../app/lib/sanity/image'

/** A wide photo, and the editor's tall version of it for phones. */
const wide: SanityImageData = {
  asset: {_id: 'image-wide111-2400x1600-jpg', metadata: {lqip: 'data:wide', dimensions: {width: 2400, height: 1600}}},
  alt: 'Pupils in a science lab',
  hotspot: {x: 0.3, y: 0.4, width: 0.2, height: 0.2},
}
const withMobile: SanityImageData = {
  ...wide,
  mobile: {
    asset: {_id: 'image-tall222-1200x1800-jpg', metadata: {lqip: 'data:tall', dimensions: {width: 1200, height: 1800}}},
    hotspot: {x: 0.6, y: 0.5, width: 0.2, height: 0.2},
  },
}

const describeFrames = (frames: ImageFrame[]) =>
  frames.map((frame) => ({
    from: frame.from,
    image: frame.image === wide || frame.image === withMobile ? 'main' : 'mobile',
    ratio: Number(frame.ratio.toFixed(3)),
    forced: frame.forced,
  }))

describe('how an image is shown at each screen size', () => {
  it('is the same everywhere without a mobile version or crops', () => {
    expect(describeFrames(imageFrames(wide))).toEqual([{from: 'base', image: 'main', ratio: 1.5, forced: false}])
  })

  it('changes crop where the aspect ratio does', () => {
    expect(describeFrames(imageFrames(wide, {base: 1, md: 16 / 9}))).toEqual([
      {from: 'base', image: 'main', ratio: 1, forced: true},
      {from: 'md', image: 'main', ratio: 1.778, forced: true},
    ])
  })

  it('shows the mobile version on phones, each image in the shape the editor cropped it to', () => {
    expect(MOBILE_IMAGE_UNTIL).toBe('md')
    expect(describeFrames(imageFrames(withMobile))).toEqual([
      {from: 'base', image: 'mobile', ratio: 0.667, forced: false},
      {from: 'md', image: 'main', ratio: 1.5, forced: false},
    ])
  })

  it('crops the mobile version too when the layout asks for a shape, around its own hotspot', () => {
    expect(describeFrames(imageFrames(withMobile, {base: 4 / 5, lg: 16 / 9}))).toEqual([
      {from: 'base', image: 'mobile', ratio: 0.8, forced: true},
      {from: 'md', image: 'main', ratio: 0.8, forced: true},
      {from: 'lg', image: 'main', ratio: 1.778, forced: true},
    ])
  })

  it('ignores a mobile version with no image chosen', () => {
    expect(imageFrames({...wide, mobile: {hotspot: withMobile.mobile?.hotspot}})).toHaveLength(1)
  })

  it('is nothing at all without an image', () => {
    expect(imageFrames({alt: 'nothing'})).toEqual([])
  })

  it('says which screens each frame is for', () => {
    const frames = imageFrames(withMobile, {base: 4 / 5, lg: 16 / 9})
    expect(frames.map((_, index) => frameMedia(frames, index))).toEqual([
      '(max-width: 767.98px)',
      '(min-width: 768px) and (max-width: 1023.98px)',
      '(min-width: 1024px)',
    ])
    expect(frameMedia(imageFrames(wide), 0)).toBeUndefined()
  })
})

describe('<SanityImage> with a mobile version', () => {
  const html = renderToStaticMarkup(createElement(SanityImage, {image: withMobile, layout: 'container'}))
  const img = /<img [^>]*>/.exec(html)?.[0] ?? ''
  const source = /<source [^>]*>/.exec(html)?.[0] ?? ''

  it('gives phones the mobile file, at its own size, so nothing shifts', () => {
    expect(img).toContain('tall222')
    expect(img).not.toContain('wide111')
    expect(img).toContain('width="1200"')
    expect(img).toContain('height="1800"')
  })

  it('gives larger screens the main image', () => {
    expect(source).toContain('media="(min-width: 768px)"')
    expect(source).toContain('wide111')
    expect(source).not.toContain('tall222')
    // At its largest for the container layout (layoutMaxWidth), in its own shape.
    expect(source).toContain('width="2304"')
    expect(source).toContain('height="1536"')
  })

  it('switches the focal point and the blurred placeholder with it', () => {
    expect(img).toContain('--focus-mobile:60% 50%')
    expect(img).toContain('--focus:30% 40%')
    expect(img).toContain('--lqip-mobile:url(&quot;data:tall&quot;)')
    expect(img).toContain('md:object-(--focus)')
  })

  it('switches where the mobile version stops (the classes are literal, for Tailwind)', () => {
    const component = readFileSync('app/components/SanityImage.tsx', 'utf8')
    expect(component).toContain(`${MOBILE_IMAGE_UNTIL}:object-(--focus)`)
    expect(component).toContain(`${MOBILE_IMAGE_UNTIL}:bg-(image:--lqip)`)
  })

  it('keeps the one alt text, which describes both', () => {
    expect(img).toContain('alt="Pupils in a science lab"')
  })

  it('preloads each file only for the screens that show it, when it is the hero', () => {
    const hero = renderToStaticMarkup(
      createElement(
        'html',
        null,
        createElement('head'),
        createElement('body', null, createElement(SanityImage, {image: withMobile, layout: 'full', priority: true})),
      ),
    )
    const preloads = [...hero.matchAll(/<link rel="preload"[^>]*>/g)].map((match) => match[0])
    expect(preloads).toHaveLength(2)
    expect(preloads.find((link) => link.includes('tall222'))).toContain('media="(max-width: 767.98px)"')
    expect(preloads.find((link) => link.includes('wide111'))).toContain('media="(min-width: 768px)"')
  })
})

describe('<SanityImage mobileVersion={false}>', () => {
  it('shows the main image everywhere, for thumbnails in a fixed shape', () => {
    const html = renderToStaticMarkup(
      createElement(SanityImage, {image: withMobile, layout: 'third', fill: true, mobileVersion: false}),
    )
    expect(html).not.toContain('<picture')
    expect(html).not.toContain('tall222')
    expect(html).not.toContain('--focus-mobile')
    expect(html).toContain('object-position:30% 40%')
  })
})

describe('<SanityImage> without a mobile version', () => {
  it('is a plain <img>, as before', () => {
    const html = renderToStaticMarkup(createElement(SanityImage, {image: wide, layout: 'container'}))
    expect(html).not.toContain('<picture')
    expect(html).toContain('object-position:30% 40%')
    expect(html).not.toContain('--focus')
  })
})

describe('an editor’s display choices (imageDisplay)', () => {
  it('become <SanityImage> props', () => {
    expect(imageDisplayProps(null)).toEqual({aspectRatio: undefined, fit: 'cover'})
    expect(imageDisplayProps({aspectRatio: '16:9', fit: 'contain'})).toEqual({aspectRatio: 16 / 9, fit: 'contain'})
    expect(imageDisplayProps({aspectRatio: '16:9', mobileAspectRatio: '4:5'})).toEqual({
      aspectRatio: {base: 4 / 5, md: 16 / 9},
      fit: 'cover',
    })
    // Anything not on the list is ignored, so a stray value can't break the page.
    expect(imageDisplayProps({aspectRatio: 'huge', fit: 'stretch'})).toEqual({aspectRatio: undefined, fit: 'cover'})
  })

  it('can give phones a shape and leave larger screens as cropped', () => {
    expect(describeFrames(imageFrames(wide, imageDisplayProps({mobileAspectRatio: '1:1'}).aspectRatio))).toEqual([
      {from: 'base', image: 'main', ratio: 1, forced: true},
      {from: 'md', image: 'main', ratio: 1.5, forced: false},
    ])
  })
})

describe('<SanityImage fit="contain">', () => {
  const contained = renderToStaticMarkup(
    createElement(SanityImage, {image: wide, layout: 'half', aspectRatio: 1, fit: 'contain'}),
  )

  it('shows the whole image, uncropped, inside the shape', () => {
    expect(contained).toContain('object-contain')
    expect(contained).toContain('aspect-ratio:1')
    // The file is the image as the editor cropped it: no square crop asked of the CDN.
    expect(contained).not.toMatch(/(\?|&amp;)h=\d+/)
    expect(contained).not.toContain('object-position')
  })

  it('fills its parent the same way', () => {
    const filled = renderToStaticMarkup(
      createElement(SanityImage, {image: wide, layout: 'half', fill: true, fit: 'contain'}),
    )
    expect(filled).toContain('absolute inset-0 size-full object-contain')
  })

  it('is not the default: images fill their shape, cropped around the focal point', () => {
    const covered = renderToStaticMarkup(createElement(SanityImage, {image: wide, layout: 'half', aspectRatio: 1}))
    expect(covered).toMatch(/(\?|&amp;)h=\d+/)
    expect(covered).toContain('object-position:30% 40%')
  })
})

describe('an editor’s Fit and Lazy load choices', () => {
  const render = (props: Record<string, unknown>) =>
    renderToStaticMarkup(createElement(SanityImage, {layout: 'half', ...props} as Parameters<typeof SanityImage>[0]))

  it('fits the whole image inside its shape when the editor turns Fit off', () => {
    expect(render({image: {...wide, fitImage: false}, aspectRatio: 1})).toContain('object-contain')
  })

  it('lets a block’s own fit win over the editor’s', () => {
    expect(render({image: {...wide, fitImage: false}, aspectRatio: 1, fit: 'cover'})).not.toContain('object-contain')
  })

  it('loads straight away when the editor turns Lazy load off, and lazily otherwise', () => {
    const eager = render({image: {...wide, lazyLoad: false}})
    expect(eager).toContain('loading="eager"')
    // Straight away, but not the page's main image: no preload, no high priority.
    expect(eager).not.toContain('fetchPriority="high"')
    expect(render({image: wide})).toContain('loading="lazy"')
  })
})

describe('click-to-edit images in Presentation', () => {
  // As the drafts perspective returns it: the alt text carries where it came from, invisibly.
  const withStega = {...wide, alt: vercelStegaCombine('Pupils in a science lab', {origin: 'sanity.io', href: '/x'})}
  const render = (draftMode: boolean) =>
    renderToStaticMarkup(
      createElement(
        DraftModeProvider,
        {value: draftMode},
        createElement(SanityImage, {image: withStega, layout: 'half'}),
      ),
    )
  const altOf = (html: string) => /alt="([^"]*)"/.exec(html)?.[1] ?? ''

  it('keeps the stega in an editor’s alt text: it is how Presentation finds the image', () => {
    expect(altOf(render(true))).toMatch(STEGA_RUN)
  })

  it('never gives a visitor any, and keeps it out of the file name either way', () => {
    expect(altOf(render(false))).toBe('Pupils in a science lab')
    expect(render(true)).toContain('/pupils-in-a-science-lab.jpg')
  })
})

describe('where an image’s srcset stops', () => {
  /** The widths a rendered image offers, largest last. */
  const widthsOffered = (html: string) =>
    [...(/srcSet="([^"]*)"/i.exec(html)?.[1] ?? '').matchAll(/ (\d+)w/g)].map(([, width]) => Number(width))
  const big: SanityImageData = {
    ...wide,
    asset: {_id: 'image-big333-4000x3000-jpg', metadata: {dimensions: {width: 4000, height: 3000}}},
  }
  const render = (props: Record<string, unknown>) =>
    renderToStaticMarkup(createElement(SanityImage, {image: big, layout: 'container', ...props}))

  it('is twice the widest the layout ever shows it, for sharp screens, and no wider', () => {
    expect(layoutMaxWidth({width: 128})).toBe(256)
    // Stacked below md, a column image is as wide as the screen less the gutters: 727px at most.
    expect(layoutMaxWidth('half')).toBe(1454)
    expect(layoutMaxWidth('quarter')).toBe(1454)
    expect(layoutMaxWidth('prose')).toBe(1520)
    expect(layoutMaxWidth('container')).toBe(2304)
    expect(layoutMaxWidth('full')).toBe(2560)
  })

  it('follows the layout unless the block says otherwise', () => {
    expect(widthsOffered(render({layout: {width: 128}})).at(-1)).toBe(256)
    expect(widthsOffered(render({layout: 'half'})).at(-1)).toBe(1454)
    expect(widthsOffered(render({layout: 'half', maxWidth: 800})).at(-1)).toBe(800)
  })

  it('never goes past the image itself', () => {
    expect(widthsOffered(render({image: wide, layout: 'full'})).at(-1)).toBe(2400)
  })

  it('can be set by a block through <Media>', () => {
    const html = renderToStaticMarkup(
      createElement(Media, {media: {kind: 'image', image: big}, layout: 'full', maxWidth: 900}),
    )
    expect(widthsOffered(html).at(-1)).toBe(900)
  })
})

describe('a block that always fills its shape (the hero)', () => {
  const media = {kind: 'image', image: wide, display: {aspectRatio: '1:1', fit: 'contain'}}

  it('overrides the editor’s choice of contain with cover', () => {
    const chosen = renderToStaticMarkup(createElement(Media, {media, layout: 'full', fill: true}))
    const forced = renderToStaticMarkup(createElement(Media, {media, layout: 'full', fill: true, fit: 'cover'}))
    expect(chosen).toContain('object-contain')
    expect(forced).toContain('object-cover')
    expect(forced).not.toContain('object-contain')
  })
})
