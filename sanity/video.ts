/**
 * Video links: which are allowed, and how they embed. Shared by the Studio (validation) and the app
 * (rendering), so a URL the Studio accepts is always one the site can embed. Only YouTube and Vimeo are
 * allowed, and only ever through their privacy-friendly embed addresses, so an editor can't put an
 * arbitrary page inside an iframe. No imports: it must work in Node, the browser and the Studio.
 */

export interface ParsedVideo {
  provider: 'youtube' | 'vimeo'
  id: string
  /** The iframe `src`: youtube-nocookie.com and Vimeo's do-not-track player. */
  embedUrl: string
  /** The same player, starting at once: for when the visitor has just pressed play. */
  autoplayUrl: string
  /** The normal page for the video, for a "watch on" link and structured data. */
  watchUrl: string
}

/** Where the players are served from (the embeds below): what the content security policy allows to frame. */
export const PLAYER_ORIGINS = ['https://www.youtube-nocookie.com', 'https://player.vimeo.com'] as const

const YOUTUBE_ID = /^[\w-]{11}$/

export function parseVideo(input: string | null | undefined): ParsedVideo | null {
  if (!input) return null

  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null

  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, '')

  let youtubeId: string | null | undefined
  if (host === 'youtu.be') {
    youtubeId = url.pathname.slice(1).split('/')[0]
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    youtubeId =
      url.pathname === '/watch'
        ? url.searchParams.get('v')
        : url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})/)?.[1]
  }
  if (youtubeId && YOUTUBE_ID.test(youtubeId)) {
    return {
      provider: 'youtube',
      id: youtubeId,
      embedUrl: `https://www.youtube-nocookie.com/embed/${youtubeId}`,
      autoplayUrl: `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1`,
      watchUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
    }
  }

  let vimeoId: string | undefined
  if (host === 'vimeo.com')
    vimeoId = url.pathname.match(/^\/(?:channels\/[^/]+\/|groups\/[^/]+\/videos\/)?(\d{5,})/)?.[1]
  else if (host === 'player.vimeo.com') vimeoId = url.pathname.match(/^\/video\/(\d{5,})/)?.[1]
  if (vimeoId) {
    return {
      provider: 'vimeo',
      id: vimeoId,
      embedUrl: `https://player.vimeo.com/video/${vimeoId}?dnt=1`,
      autoplayUrl: `https://player.vimeo.com/video/${vimeoId}?dnt=1&autoplay=1`,
      watchUrl: `https://vimeo.com/${vimeoId}`,
    }
  }

  return null
}

/**
 * Pages the embed block may show in a frame, besides YouTube and Vimeo players: Teamtailor jobs lists. The
 * content security policy allows exactly these (app/lib/security.server.ts). To embed another service, add its
 * origin here.
 */
export const EMBED_ORIGINS = ['https://*.teamtailor.com'] as const

/** The address to frame for an embed, or null when it isn't one of EMBED_ORIGINS (then its fallback link shows). */
export function embedFrameUrl(input: string | null | undefined): string | null {
  if (!input) return null
  let url: URL
  try {
    url = new URL(input.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:') return null
  const allowed = EMBED_ORIGINS.some((origin) => {
    const host = origin.replace('https://', '')
    return host.startsWith('*.') ? url.hostname.endsWith(host.slice(1)) : url.hostname === host
  })
  return allowed ? url.toString() : null
}
