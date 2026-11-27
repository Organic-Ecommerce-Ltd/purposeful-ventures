import {vercelStegaCombine} from '@vercel/stega'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {describe, expect, it} from 'vitest'
import {Media} from '../app/components/Media'
import {ResponsiveVideo} from '../app/components/ResponsiveVideo'
import type {VideoValue} from '../app/lib/richtext'

const WIDE = 'https://cdn.sanity.io/files/p/d/wide.mp4'
const TALL = 'https://cdn.sanity.io/files/p/d/tall.mp4'
const VIMEO =
  'https://player.vimeo.com/progressive_redirect/playback/1063136860/rendition/720p/file.mp4?loc=external&signature=x'
const overlayImage = {
  alt: 'Pupils building a robot',
  asset: {_id: 'image-ov-1600x900-jpg', metadata: {dimensions: {width: 1600, height: 900}}},
}

const render = (video: VideoValue | null | undefined) => renderToStaticMarkup(createElement(ResponsiveVideo, {video}))
const sources = (html: string) => [...html.matchAll(/<source [^>]*>/g)].map(([tag]) => tag)

describe('<ResponsiveVideo>', () => {
  it('gives phones the mobile file and larger screens the desktop one', () => {
    const html = render({desktop: WIDE, mobile: TALL, overlayImage})
    expect(sources(html)).toEqual([
      expect.stringMatching(/media="\(max-width: 767px\)"/),
      expect.not.stringMatching(/media=/),
    ])
    expect(sources(html)[0]).toContain(`src="${TALL}"`)
    expect(sources(html)[1]).toContain(`src="${WIDE}"`)
    // The sources choose: nothing on the <video> itself would download as well.
    expect(html).not.toMatch(/<video [^>]*src=/)
  })

  it('plays the one file it has everywhere', () => {
    for (const video of [{desktop: WIDE}, {mobile: TALL}]) {
      const tags = sources(render(video))
      expect(tags).toHaveLength(1)
      expect(tags[0]).not.toContain('media=')
    }
  })

  it('is a looping video that plays inline, with a control, named by its overlay image', () => {
    const html = render({desktop: VIMEO, overlayImage})
    expect(html).toMatch(/<video [^>]*loop/)
    expect(html).toMatch(/<video [^>]*playsInline/i)
    expect(html).toMatch(/<video [^>]*aria-label="Pupils building a robot"/)
    expect(html).toMatch(/<button [^>]*>Play<span class="sr-only"> Pupils building a robot<\/span><\/button>/)
    expect(render({desktop: VIMEO})).toMatch(/<video [^>]*aria-label="Video"/)
  })

  it('shows the overlay image until it plays', () => {
    expect(render({desktop: VIMEO, overlayImage})).toMatch(/<img [^>]*alt="Pupils building a robot"/)
  })

  it('cleans the invisible editing marks from a Vimeo link', () => {
    const html = render({desktop: vercelStegaCombine(VIMEO, {origin: 'sanity.io', href: '/x'})})
    expect(sources(html)[0]).toContain(`src="${VIMEO.replaceAll('&', '&amp;')}"`)
  })

  it('takes the mobile overlay’s shape on phones when the block fixes none', () => {
    const tallOverlay = {
      ...overlayImage,
      mobile: {asset: {_id: 'image-ovm-900x1600-jpg', metadata: {dimensions: {width: 900, height: 1600}}}},
    }
    const html = render({desktop: WIDE, mobile: TALL, overlayImage: tallOverlay})
    expect(html).toContain('--ratio-phone:0.5625')
    expect(html).toMatch(/--ratio:1\.77/)
    expect(html).toContain('aspect-(--ratio-phone) md:aspect-(--ratio)')
  })

  it('renders nothing without a video to play', () => {
    expect(render({overlayImage})).toBe('')
    expect(render(null)).toBe('')
  })

  it('is what <Media> shows for a video', () => {
    const html = renderToStaticMarkup(
      createElement(Media, {media: {kind: 'video', video: {desktop: WIDE}}, layout: 'half'}),
    )
    expect(html).toContain('<video')
  })
})
