import {stegaClean} from '@sanity/client/stega'
import {useEffect, useRef, useState, type ReactNode} from 'react'
import {pickOption, VIDEO_ASPECTS, type VideoAspect} from '../../sanity/richTextOptions'
import {parseVideo} from '../../sanity/video'

/** Tailwind classes for each shape the Studio offers (typed by the vocabulary, so none can be missed). Written out in full so Tailwind sees them. */
const ASPECT_CLASSES: Record<VideoAspect, string> = {
  '16:9': 'aspect-video',
  '4:3': 'aspect-4/3',
  '1:1': 'aspect-square',
  '9:16': 'aspect-9/16',
}

interface VideoEmbedProps {
  /** A YouTube or Vimeo link. Anything else renders nothing. */
  url: string | null | undefined
  /** Names the video for screen readers, and shows on the poster. Always give one. */
  title: string | null | undefined
  /** `16:9` (default), `4:3`, `1:1` or `9:16`. */
  aspect?: string | null
  caption?: ReactNode
  className?: string
}

/**
 * A video that costs nothing until someone presses play. It starts as a poster: a link to the video on
 * YouTube or Vimeo, so it works before the page is interactive and without JavaScript. Pressing it swaps in
 * the privacy-friendly player (youtube-nocookie.com, Vimeo with do-not-track), already playing, and moves
 * focus into it. Until then the page makes no request to YouTube or Vimeo: no player code (about half a
 * megabyte for YouTube), no third-party cookies.
 *
 * Only YouTube and Vimeo links are accepted (see sanity/video.ts), so it can't be turned into an arbitrary
 * iframe. Renders just the figure, in a box that reserves its space, so it composes like <SanityImage>.
 */
export function VideoEmbed({url, title, aspect, caption, className = ''}: VideoEmbedProps) {
  const [playing, setPlaying] = useState(false)
  const player = useRef<HTMLIFrameElement>(null)

  // Keyboard users land in the player they just started.
  useEffect(() => {
    if (playing) player.current?.focus()
  }, [playing])

  const video = parseVideo(url ? stegaClean(url) : url)
  if (!video) return null

  // Attributes get clean text; the visible title keeps its stega, so it stays click-to-edit in draft mode.
  const name = title ? stegaClean(title) : `Video from ${video.provider === 'youtube' ? 'YouTube' : 'Vimeo'}`

  return (
    <figure className={className}>
      <div
        className={`relative overflow-hidden bg-foreground ${ASPECT_CLASSES[pickOption(VIDEO_ASPECTS, stegaClean(aspect), '16:9')]}`}
      >
        {playing ? (
          <iframe
            ref={player}
            src={video.autoplayUrl}
            title={name}
            allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="absolute inset-0 size-full border-0"
          />
        ) : (
          <a
            href={video.watchUrl}
            aria-label={`Play video: ${name}`}
            onClick={(event) => {
              event.preventDefault()
              setPlaying(true)
            }}
            className="group absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center text-background focus-visible:outline-2 focus-visible:-outline-offset-8 focus-visible:outline-current"
          >
            <span
              aria-hidden="true"
              className="flex size-16 items-center justify-center rounded-full bg-surface-strong text-foreground transition-transform group-hover:scale-110 md:size-20"
            >
              <svg viewBox="0 0 24 24" className="ml-1 size-7 md:size-8" fill="currentColor">
                <path d="M8 5.5v13l11-6.5z" />
              </svg>
            </span>
            {title ? (
              <span className="max-w-[40ch] text-balance text-sm font-semibold md:text-base">{title}</span>
            ) : null}
          </a>
        )}
      </div>
      {caption ? <figcaption className="mt-3 text-sm opacity-70">{caption}</figcaption> : null}
    </figure>
  )
}
