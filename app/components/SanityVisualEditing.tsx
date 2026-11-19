import {useLiveMode} from '@sanity/react-loader'
import {VisualEditing, type SuspiciousStegaReport} from '@sanity/visual-editing/react-router'
import {draftClient} from '~/lib/sanity/client'
import {ExitDraftMode} from './ExitDraftMode'

/**
 * Inline scripts that carry the page's data (React Router's hydration state) legitimately contain
 * stega in draft mode: it is the same data the page was rendered from. Anything else in a script,
 * such as JSON-LD, is a real problem, so only the hydration state is ignored.
 */
const isHydrationState = (report: SuspiciousStegaReport) =>
  report.kind === 'script' && report.element?.getAttribute('type') !== 'application/ld+json'

function warnAboutStega(reports: SuspiciousStegaReport[]) {
  for (const report of reports) {
    if (isHydrationState(report)) continue
    console.warn(`[stega] found in ${report.kind}: clean it with stegaClean()`, report)
  }
}

/**
 * The draft-mode overlay (see live.tsx, which only editors' browsers load). `useLiveMode` streams edits
 * from Studio into every `useContent` on the page; `<VisualEditing />` adds the click-to-edit overlays.
 */
export function SanityVisualEditing() {
  // The client Presentation drives. It never needs a token: queries run through Studio.
  useLiveMode({client: draftClient})

  return (
    <>
      <VisualEditing
        // Development only (it audits the whole DOM): warns when stega lands somewhere it
        // shouldn't, such as an attribute or <head>. Fix by wrapping the value in `stegaClean`.
        onSuspiciousStega={import.meta.env.DEV ? warnAboutStega : undefined}
      />
      <ExitDraftMode />
    </>
  )
}
