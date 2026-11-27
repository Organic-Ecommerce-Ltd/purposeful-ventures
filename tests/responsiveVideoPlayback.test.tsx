// @vitest-environment jsdom
import {act, createElement} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {ResponsiveVideo} from '../app/components/ResponsiveVideo'

// React's act() needs to be told it is in a test environment.
;(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true

const video = {desktop: 'https://cdn.sanity.io/files/p/d/wide.mp4'}
let container: HTMLDivElement
let root: Root
let play: ReturnType<typeof vi.fn<() => Promise<void>>>

/** A browser that prefers less motion, or doesn't. */
const prefersLessMotion = (reduce: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({matches: reduce && query.includes('reduce'), media: query}))

beforeEach(() => {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  play = vi.fn<() => Promise<void>>(() => Promise.resolve())
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play)
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('<ResponsiveVideo> in a browser', () => {
  it('starts by itself', async () => {
    prefersLessMotion(false)
    await act(async () => root.render(createElement(ResponsiveVideo, {video})))
    expect(play).toHaveBeenCalledTimes(1)
    expect(container.querySelector('button')?.textContent).toMatch(/^Pause/)
  })

  it('never starts by itself for someone who prefers less motion, but plays when they press Play', async () => {
    prefersLessMotion(true)
    await act(async () => root.render(createElement(ResponsiveVideo, {video})))
    expect(play).not.toHaveBeenCalled()
    const button = container.querySelector('button')!
    expect(button.textContent).toMatch(/^Play/)
    await act(async () => button.click())
    expect(play).toHaveBeenCalledTimes(1)
    expect(button.textContent).toMatch(/^Pause/)
  })
})
