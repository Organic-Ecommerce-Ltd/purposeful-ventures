import type {LayoutProps} from 'sanity'

/**
 * Centres a collapsible field's arrow, which Sanity pins below its title (still so in 6.25; remove once fixed).
 * Matched by Sanity's component names; the "-sc-<hash>" suffix changes between releases.
 */
const STUDIO_FIXES = `
  .studioLayout fieldset legend [class*='ToggleButton-sc-'] {
    align-items: center;
  }
  .studioLayout fieldset legend [class*='ToggleIconBox-sc-'] {
    display: flex;
    width: auto;
    height: auto;
    margin: 0 0.0625rem 0 -0.375rem;
  }
  .studioLayout fieldset legend [class*='ToggleIconBox-sc-'] > * {
    flex: none;
  }
`

export function StudioLayout(props: LayoutProps) {
  return (
    <div className="studioLayout" style={{display: 'contents'}}>
      <style>{STUDIO_FIXES}</style>
      {props.renderDefault(props)}
    </div>
  )
}
