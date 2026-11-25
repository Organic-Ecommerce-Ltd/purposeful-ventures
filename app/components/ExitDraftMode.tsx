import {useEffect, useState} from 'react'
import {DRAFT_MODE_PATHS} from '../../sanity/siteConfig'

/**
 * A way out of draft mode for editors viewing the site directly. Hidden inside
 * Presentation (an iframe), which has its own toggle.
 */
export function ExitDraftMode() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    setShow(window === window.parent && !window.opener)
  }, [])

  if (!show) return null

  return (
    <a
      href={DRAFT_MODE_PATHS.disable}
      className="fixed bottom-4 right-4 z-50 rounded-full bg-foreground px-5 py-3 text-sm font-semibold text-background shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current"
    >
      Exit draft mode
    </a>
  )
}
