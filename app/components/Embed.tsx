import {stegaClean} from '@sanity/client/stega'
import {EMBED_PROVIDERS, pickOption} from '../../sanity/richTextOptions'
import {embedFrameUrl} from '../../sanity/video'
import type {EmbedValue} from '~/lib/richtext'
import {BUTTON_CLASSES} from './Buttons'
import {SmartLink} from './SmartLink'
import {VideoEmbed} from './VideoEmbed'

/**
 * A third-party embed: a YouTube or Vimeo video, a Teamtailor jobs list, or another page in a frame. Only the
 * origins in EMBED_ORIGINS (sanity/video.ts) are framed; anything else shows its fallback link instead.
 *
 * Embeds will wait for cookie consent once there is a cookie banner; until then they load straight away.
 */
export function Embed({embed, className = ''}: {embed: EmbedValue | null | undefined; className?: string}) {
  if (!embed?.url) return null
  const provider = pickOption(EMBED_PROVIDERS, embed.provider ? stegaClean(embed.provider) : embed.provider, 'video')
  const title = embed.title ? stegaClean(embed.title) : 'Embedded content'

  if (provider === 'video') return <VideoEmbed url={embed.url} title={embed.title} className={className} />

  const src = embedFrameUrl(stegaClean(embed.url))
  if (!src) {
    const fallback = embed.fallbackLink
    return fallback?.link ? (
      <p className={className}>
        <SmartLink link={fallback.link} className={BUTTON_CLASSES.secondary}>
          {fallback.label || title}
        </SmartLink>
      </p>
    ) : null
  }

  return (
    <div className={className}>
      <iframe
        src={src}
        title={title}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
        className="h-180 max-h-svh w-full border border-line bg-surface"
      />
    </div>
  )
}
